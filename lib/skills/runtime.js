/**
 * The skills runtime: one object that answers "what does this session's skill
 * catalog contain, and why", shared by the mask provider, the `skillset` tool,
 * and the HTTP routes for the panel.
 *
 * @module dsh-context-panel/skills/runtime
 */

import { UNGROUPED, hiddenPredicate, isActive, parseSkillsets, presetOf, skillsetsOf } from '../core/skillsets.js'
import { EMPTY_VIEW } from '../core/state.js'
import { catalogEntryTokens } from '../core/tokens.js'
import { liveAgent, skillLookupOf } from '../core/agents.js'
import { parentScopeOf } from '../core/scope.js'
import { SourceResolver } from './sources.js'

const MAX_INHERIT_DEPTH = 6

export class SkillsRuntime {
  /**
   * @param {any} ctx - plugin context.
   * @param {{ readSkillsets: () => unknown, stateOf: (session: any) => any, maskingAvailable: boolean,
   *   sources?: import('./sources.js').SourceResolver }} options
   */
  constructor(ctx, options) {
    this.ctx = ctx
    this.readSkillsets = options.readSkillsets
    this.stateOf = options.stateOf
    this.maskingAvailable = options.maskingAvailable
    /** Origin labels for skills (built-in, plugin, folders…); the plugin passes the shared, profile-aware one. */
    this.sources = options.sources ?? new SourceResolver()
    /** Mask controls by agent. */
    this.masks = new Map()
    this.lastRaw = undefined
    this.parsed = { skillsets: Object.freeze([UNGROUPED]), problems: [] }
  }

  /** Current validated definitions; re-parsed only when the config value changes. */
  definitions() {
    const raw = this.readSkillsets()
    if (raw !== this.lastRaw) {
      this.lastRaw = raw
      const { skillsets, problems } = parseSkillsets(raw)
      this.parsed = { skillsets: Object.freeze([...skillsets, UNGROUPED]), problems }
      for (const problem of this.parsed.problems) this.ctx.logger.warn(`context-panel: ${problem}`)
    }
    return this.parsed
  }

  /** Skillset definitions only. */
  skillsets() {
    return this.definitions().skillsets
  }

  /** The logged view `{ overrides, touched }` of one session. */
  viewOf(session) {
    if (session === undefined || session === null) return EMPTY_VIEW
    try {
      return this.stateOf(session)?.v ?? EMPTY_VIEW
    } catch {
      return EMPTY_VIEW
    }
  }

  /**
   * Effective overrides of an agent. A session that never changed its own
   * skillsets follows its parent session (subagents, and forks that changed
   * nothing yet), as long as that parent is live.
   */
  overridesFor(agent) {
    let current = agent
    for (let depth = 0; current !== undefined && depth < MAX_INHERIT_DEPTH; depth++) {
      const view = this.viewOf(current.session)
      if (view.touched) return view.overrides
      const parentId = current.session?.header?.parentSession
      if (typeof parentId !== 'string') return view.overrides
      current = liveAgent(this.ctx, parentId)
    }
    return EMPTY_VIEW.overrides
  }

  /** Predicate returning true for hidden skill names, or null when nothing is hidden. */
  hiddenFor(agent) {
    return hiddenPredicate(this.skillsets(), this.overridesFor(agent))
  }

  /** Clear the registry's catalog cache once; every agent recomputes at its next step. */
  invalidate() {
    for (const mask of this.masks.values()) {
      try {
        mask.invalidate()
        return
      } catch { /* try the next one */ }
    }
  }

  /** Where an agent's catalog is read: its execution host and directory, or the validated local cwd. */
  async lookupFor(agent, signal) {
    return skillLookupOf(this.ctx, agent, signal)
  }

  /** Unmasked catalog of an agent: the registry view of its preset layer. */
  async baseSkills(agent, signal, lookup) {
    const where = lookup ?? await this.lookupFor(agent, signal)
    return this.ctx.skills.snapshot({ ...where, signal, scope: parentScopeOf(agent) })
  }

  /**
   * Skills of the global layer alone (host rows and plugins, no agent preset),
   * by name; used to tell preset skills apart and to spot shadowed ones.
   * Undefined when the preset layer cannot be told apart or the read fails.
   */
  async globalSkills(agent, signal, lookup) {
    if (parentScopeOf(agent) === undefined) return undefined
    try {
      const where = lookup ?? await this.lookupFor(agent, signal)
      const view = await this.ctx.skills.snapshot({ ...where, signal })
      return new Map(view.skills.map(skill => [skill.name, skill]))
    } catch (error) {
      if (signal?.aborted === true) throw error
      return undefined
    }
  }

  /** Load the unmasked definition of one skill. */
  async loadSkill(agent, name, signal) {
    const where = await this.lookupFor(agent, signal)
    return this.ctx.skills.get(name, { ...where, signal, scope: parentScopeOf(agent) })
  }

  /**
   * Describe an agent's skill catalog: every skill, its skillsets, whether it
   * is hidden, and estimated token cost per skillset.
   * @param {any} agent - the session's agent, or undefined for the defaults.
   * @param {AbortSignal} [signal]
   * @param {{ overrides?: Record<string, boolean>, sources?: boolean, brief?: boolean }} [what] -
   *   hypothetical state for previews; `sources` adds file paths, layers and shadowed skills;
   *   `brief` counts the catalog without building its skill entries (the light views).
   */
  async describe(agent, signal, what = {}) {
    const brief = what.brief === true
    const detailed = what.sources === true && !brief
    const skillsets = this.skillsets()
    const overrides = what.overrides ?? (agent === undefined ? EMPTY_VIEW.overrides : this.overridesFor(agent))
    let base = { skills: [] }
    let cwd
    let global
    if (agent !== undefined) {
      const lookup = await this.lookupFor(agent, signal)
      cwd = lookup.cwd
      base = await this.baseSkills(agent, signal, lookup)
      if (detailed) global = await this.globalSkills(agent, signal, lookup)
    }
    const resolver = this.sources
    const hidden = hiddenPredicate(skillsets, overrides) ?? (() => false)
    const sets = skillsets.map(set => {
      const active = isActive(set, overrides)
      return {
        id: set.id,
        title: set.title,
        enabled: set.enabled,
        include: [...set.include],
        active,
        count: 0,
        tokens: 0,
      }
    })
    const byId = new Map(sets.map(set => [set.id, set]))
    const totals = {
      total: { count: 0, tokens: 0 },
      listed: { count: 0, tokens: 0 },
      hidden: { count: 0, tokens: 0 },
    }
    const skills = []
    for (const skill of base.skills) {
      const model = skill.invocation?.modelInvocable !== false
      const tokens = catalogEntryTokens(skill)
      const memberOf = skillsetsOf(skill.name, skillsets)
      const isHidden = model && hidden(skill.name)
      if (model) {
        totals.total.count += 1
        totals.total.tokens += tokens
        const bucket = isHidden ? totals.hidden : totals.listed
        bucket.count += 1
        bucket.tokens += tokens
        for (const id of memberOf) {
          const set = byId.get(id)
          set.count += 1
          set.tokens += tokens
        }
      }
      if (brief) continue
      const entry = {
        name: skill.name,
        description: String(skill.description ?? '').replaceAll(/\s+/gu, ' ').trim().slice(0, detailed ? 1200 : 300),
        tokens,
        sets: memberOf,
        hidden: isHidden,
        model,
        user: skill.invocation?.userInvocable !== false,
        source: skill.source,
        origin: resolver.originOf(skill, { cwd }),
      }
      if (detailed) {
        entry.provider = skill.provider
        const path = resolver.display(skill.path)
        if (path !== undefined) entry.path = path
        if (typeof skill.whenToUse === 'string' && skill.whenToUse.trim() !== '') entry.whenToUse = skill.whenToUse.trim().slice(0, 600)
        if (global !== undefined) {
          const outer = global.get(skill.name)
          const same = outer !== undefined && outer.provider === skill.provider && (outer.path ?? '') === (skill.path ?? '')
          entry.layer = same ? 'profile' : 'preset'
          if (outer !== undefined && !same) {
            entry.shadows = { provider: outer.provider, source: outer.source, origin: resolver.originOf(outer, { cwd }), ...(outer.path ? { path: resolver.display(outer.path) } : {}) }
          }
        }
      }
      skills.push(entry)
    }
    const { count, tokens } = byId.get(UNGROUPED.id)
    return {
      masking: this.maskingAvailable,
      preset: presetOf(skillsets, overrides),
      skillsets: sets,
      ...totals,
      ungrouped: { count, tokens },
      skills,
      ...(detailed ? {
        cwd: resolver.display(cwd) ?? null,
        agentPreset: typeof agent?.session?.header?.agentPreset === 'string' ? agent.session.header.agentPreset : null,
        layers: global !== undefined,
        roots: agent === undefined ? [] : resolver.folderRoots(cwd),
      } : {}),
    }
  }
}
