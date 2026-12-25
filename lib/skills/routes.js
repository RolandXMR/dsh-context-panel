/**
 * Routes behind the Skills section of the panel.
 *
 * - `skills/state`   { sessionId?, brief?, sources? } → catalog description (brief: no skill list;
 *                                                     sources: paths, layers, folders DSH reads)
 * - `skills/detail`  { sessionId?, name }            → one skill's instructions (bounded)
 * - `skills/switch`  { sessionId, skillset, on }     → logs `on|off <id>`
 * - `skills/reset`   { sessionId }                   → logs `reset`
 * - `skills/preset`  { sessionId, preset }           → logs `all|none|reset`
 * - `skills/save`    { skillsets }                   → writes the plugin config row
 *
 * A switch is recorded in the session log as one `command/run` +
 * `command/done` pair, the vocabulary the projection already folds, so the
 * choice survives replay, resume and fork without the plugin writing files.
 * There is no `/skills` command to type: the composer button and this page are
 * the only entry points.
 *
 * @module dsh-context-panel/skills/routes
 */

import { randomUUID } from 'node:crypto'
import { resolveAgent, viewingAgent } from '../core/agents.js'
import { SKILLSET_ID, UNGROUPED, parseSkillsets } from '../core/skillsets.js'
import { COMMAND_NAME, parseSkillsCommand } from '../core/state.js'
import { estimateTokens } from '../core/tokens.js'

const DETAIL_LIMIT = 40_000
/**
 * A skill name, as the registry may spell it: the name matching in
 * core/skillsets.js allows `_` too, so the panel must not refuse a name the
 * catalog can list. It is only a hygiene check: the name reaches
 * `skills.get()`, never a path.
 */
export const SKILL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u

/**
 * Record one switch in the session log and return the agent that owns it.
 *
 * The pair below is the vocabulary `core/state.js` folds: the change applies at
 * the paired `command/done`, so replay, resume and fork rebuild the same
 * selection, and the plugin writes no files. skills/index.js invalidates the
 * cached catalog through `sessionProjections.onEventChanged` once the pair is
 * folded. The pair is one batch append, so the log never holds a run without
 * its done. Never call this from inside an event handler: `session.append()`
 * rejects while another append is being published.
 * @param {any} ctx
 * @param {string} sessionId
 * @param {string} args - the change, in the `on <id>` / `off <id>` / `all` / `none` / `reset` grammar.
 * @param {import('./runtime.js').SkillsRuntime} runtime
 */
async function recordSwitch(ctx, sessionId, args, runtime) {
  const parsed = parseSkillsCommand(args)
  if (parsed.op === 'invalid') throw new Error(parsed.text)
  if (parsed.op === 'on' || parsed.op === 'off') {
    const known = new Set(runtime.skillsets().map(set => set.id))
    const unknown = parsed.ids.filter(id => !known.has(id))
    if (unknown.length > 0) throw new Error(`Unknown skillset "${unknown[0]}".`)
  }
  const agent = await resolveAgent(ctx, sessionId)
  if (agent === undefined) throw new Error('This session is not open.')
  const commandId = randomUUID()
  agent.session.append([
    ['command/run', { commandId, name: COMMAND_NAME, args, source: { kind: 'user' } }],
    ['command/done', { commandId, kind: 'success', text: outcomeOf(parsed) }],
  ])
  return agent
}

/** What `skills/preset` logs for each preset the page offers. */
const PRESET_ARGS = new Map([['all', 'all'], ['none', 'none'], ['default', 'reset']])

/** What the conversation row says the switch did, without reading the catalog. */
function outcomeOf(parsed) {
  if (parsed.op === 'reset') return 'Back to the new-session selection.'
  if (parsed.op === 'all') return 'Every group is on for this session.'
  if (parsed.op === 'none') return 'Every group is off for this session.'
  return parsed.ids.map(id => `\`${id}\` ${parsed.op === 'on' ? 'on' : 'off'}.`).join(' ')
}

/**
 * @param {any} ctx
 * @param {import('./runtime.js').SkillsRuntime} runtime
 * @param {{ save: (skillsets: any[]) => Promise<void>, writable: () => boolean }} config
 */
export function skillRoutes(ctx, runtime, config) {
  const state = async (agent, profileOnly, brief = false, sources = false) => {
    const what = {
      ...(profileOnly ? { overrides: {} } : {}),
      ...(sources ? { sources: true } : {}),
      ...(brief ? { brief: true } : {}),
    }
    const view = await runtime.describe(agent, AbortSignal.timeout(30_000), what)
    return { ...view, configWritable: config.writable() }
  }
  return {
    'skills/state': async body => {
      const agent = await viewingAgent(ctx, body.sessionId)
      // The fallback agent only supplies the catalog: a session that cannot be
      // opened shows the profile defaults, never another session's selection.
      const own = typeof body.sessionId === 'string' && body.sessionId !== '' && agent?.id === body.sessionId
      return state(agent, body.profile === true || !own, body.brief === true, body.sources === true)
    },
    'skills/detail': async body => {
      const name = String(body.name ?? '')
      if (!SKILL_NAME.test(name)) throw new Error('Invalid skill name.')
      const agent = await viewingAgent(ctx, body.sessionId)
      if (agent === undefined) throw new Error('Open a session to read skills.')
      const definition = await runtime.loadSkill(agent, name, AbortSignal.timeout(15_000))
      if (definition === undefined) throw new Error(`Skill "${name}" was not found.`)
      const content = String(definition.content ?? '')
      return {
        name,
        chars: content.length,
        tokens: estimateTokens(content),
        content: content.slice(0, DETAIL_LIMIT),
        truncated: content.length > DETAIL_LIMIT,
        ...(definition.resourceBase?.kind === 'directory' ? { resources: runtime.sources.display(definition.resourceBase.path) } : {}),
      }
    },
    'skills/switch': async body => {
      const id = String(body.skillset ?? '')
      if (id !== UNGROUPED.id && !SKILLSET_ID.test(id)) throw new Error('Invalid skillset id.')
      const agent = await recordSwitch(ctx, body.sessionId, `${body.on === true ? 'on' : 'off'} ${id}`, runtime)
      return state(agent, false, body.brief === true)
    },
    'skills/reset': async body => {
      const agent = await recordSwitch(ctx, body.sessionId, 'reset', runtime)
      return state(agent, false, body.brief === true)
    },
    'skills/preset': async body => {
      const preset = PRESET_ARGS.get(String(body.preset ?? ''))
      if (preset === undefined) throw new Error('preset must be all, none, or default.')
      const agent = await recordSwitch(ctx, body.sessionId, preset, runtime)
      return state(agent, false, body.brief === true)
    },
    'skills/save': async body => {
      // A missing list must not save as "no groups" and wipe the definitions.
      if (!Array.isArray(body.skillsets)) throw new Error('skillsets must be a list.')
      const { skillsets, problems } = parseSkillsets(body.skillsets)
      if (problems.length > 0) throw new Error(problems.join('; '))
      // Saving notifies the config listener, which re-registers the tool and invalidates the catalog.
      await config.save(skillsets.map(set => ({ id: set.id, title: set.title, include: [...set.include], enabled: set.enabled })))
      const agent = await viewingAgent(ctx, body.sessionId)
      return state(agent, true, false, body.sources === true)
    },
  }
}
