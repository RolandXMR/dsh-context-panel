/**
 * Usage route behind the Context side card.
 *
 * - `usage/state` { sessionId, force? } → this session's used tools and skills,
 *   each annotated with what the Context Panel knows about it right now
 *   (origin kind and raw origin for the client's locale-aware label, layer,
 *   groups, token cost, and whether it is still in this session's context or
 *   catalog), plus the compact
 *   Context Panel summary the card shows in its header.
 *
 * Usage comes from the `contextPanelUsage` session projection; the context
 * annotations and summary call the same `tools/state` and `skills/state`
 * handlers the page uses, cached briefly so a visible card's poll is light.
 *
 * @module dsh-context-panel/usage
 */

import { resolveAgent } from '../core/agents.js'
import { UNGROUPED } from '../core/skillsets.js'
import { usageLists } from './state.js'

const CONTEXT_TTL_MS = 4000
const MAX_CACHED_SESSIONS = 32

/**
 * @param {any} ctx - plugin context.
 * @param {{ handle: { stateOf: (session: any) => any }, toolsState: (body: any) => Promise<any>,
 *   skillsState: (body: any) => Promise<any> }} options
 * @returns {{ routes: Record<string, Function> }}
 */
export function installUsage(ctx, options) {
  /** sessionId → { at, value }; value holds the summary and maps used to annotate rows. */
  const cache = new Map()

  const loadContext = async sessionId => {
    const now = Date.now()
    const hit = cache.get(sessionId)
    if (hit !== undefined && now - hit.at < CONTEXT_TTL_MS) return hit.value
    const value = { tools: null, skills: null, toolInfo: new Map(), skillInfo: new Map() }
    try {
      const view = await options.toolsState({ sessionId })
      value.tools = { available: view.total?.count ?? 0, tokens: view.total?.tokens ?? 0 }
      const recordTool = (tool, restricted) => {
        const info = { kind: tool.origin?.kind, tokens: tool.tokens, description: tool.description, restricted, origin: tool.origin }
        if (typeof tool.layer === 'string' && tool.layer !== '') info.layer = tool.layer
        value.toolInfo.set(tool.name, info)
      }
      for (const tool of view.tools ?? []) recordTool(tool, false)
      for (const tool of view.hidden ?? []) recordTool(tool, true)
    } catch { /* the context summary is best effort; usage still answers */ }
    try {
      const view = await options.skillsState({ sessionId })
      const setTitles = new Map((view.skillsets ?? []).map(set => [set.id, set.title || set.id]))
      value.skills = {
        listed: view.listed?.count ?? 0,
        hidden: view.hidden?.count ?? 0,
        total: view.total?.count ?? 0,
        tokens: view.listed?.tokens ?? 0,
        preset: view.preset,
        groups: (view.skillsets ?? []).filter(set => set.active && set.id !== UNGROUPED.id).map(set => set.title || set.id),
      }
      const groupsOf = sets => (Array.isArray(sets) ? sets : [])
        .filter(id => id !== UNGROUPED.id)
        .map(id => setTitles.get(id) ?? id)
      for (const skill of view.skills ?? []) {
        const info = { hidden: skill.hidden === true, tokens: skill.tokens, groups: groupsOf(skill.sets), description: skill.description, origin: skill.origin }
        if (typeof skill.origin?.kind === 'string' && skill.origin.kind !== '') info.kind = skill.origin.kind
        value.skillInfo.set(skill.name, info)
      }
    } catch { /* the context summary is best effort; usage still answers */ }
    cache.set(sessionId, { at: now, value })
    while (cache.size > MAX_CACHED_SESSIONS) cache.delete(cache.keys().next().value)
    return value
  }

  const routes = {
    'usage/state': async body => {
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
      if (sessionId === '') throw new Error('Open a session to see its context.')
      const agent = await resolveAgent(ctx, sessionId)
      if (agent === undefined) throw new Error('This session is not open.')
      if (body.force === true) cache.delete(sessionId)
      const usage = usageLists(options.handle.stateOf(agent.session))
      const context = await loadContext(sessionId)
      // A catalog that failed to load cannot say whether a used item is gone.
      const toolsKnown = context.tools !== null
      const skillsKnown = context.skills !== null
      const usedTools = usage.tools.used.map(item => {
        const info = context.toolInfo.get(item.name)
        if (info !== undefined) return { ...item, ...info }
        return toolsKnown ? { ...item, gone: true } : { ...item, unknown: true }
      })
      const usedSkills = usage.skills.used.map(item => {
        const info = context.skillInfo.get(item.name)
        if (info !== undefined) return { ...item, ...info }
        return skillsKnown ? { ...item, gone: true } : { ...item, unknown: true }
      })
      return {
        sessionId,
        tools: { ...usage.tools, used: usedTools },
        skills: { ...usage.skills, used: usedSkills },
        context: { tools: context.tools, skills: context.skills },
      }
    },
  }
  return { routes }
}
