/**
 * Routes behind the Skills section of the panel.
 *
 * - `skills/state`   { sessionId?, brief? }          → catalog description (brief: no skill list)
 * - `skills/switch`  { sessionId, skillset, on }     → runs `/skills on|off <id>`
 * - `skills/reset`   { sessionId }                   → runs `/skills reset`
 * - `skills/preset`  { sessionId, preset }           → runs `/skills all|none|reset`
 * - `skills/save`    { skillsets }                   → writes the plugin config row
 *
 * Session switches go through the command runtime, so they are logged as the
 * user's own `/skills` command exactly as if typed in the composer.
 *
 * @module dsh-context-panel/skills/routes
 */

import { isSubagent, liveAgent, resolveAgent } from '../core/agents.js'
import { SKILLSET_ID, parseSkillsets } from '../core/skillsets.js'

/** Pick an agent for a profile-level view: the given session, else any live top-level session. */
async function viewingAgent(ctx, sessionId) {
  if (typeof sessionId === 'string' && sessionId !== '') {
    const agent = await resolveAgent(ctx, sessionId)
    if (agent !== undefined) return agent
  }
  const agents = ctx.get('agents')?.list?.() ?? []
  return agents.find(agent => !isSubagent(agent)) ?? agents[0]
}

async function runCommand(ctx, sessionId, line) {
  const agent = liveAgent(ctx, sessionId) ?? await resolveAgent(ctx, sessionId)
  if (agent === undefined) throw new Error('This session is not open.')
  const execution = await ctx.commands.execute(agent, line, [], AbortSignal.timeout(60_000))
  if (execution === undefined) throw new Error('/skills is not available in this session.')
  if (execution.result.kind !== 'success') throw new Error(execution.result.text ?? 'The command failed.')
  return { agent, text: execution.result.text ?? '' }
}

/**
 * @param {any} ctx
 * @param {import('./runtime.js').SkillsRuntime} runtime
 * @param {{ save: (skillsets: any[]) => Promise<void>, writable: () => boolean }} config
 */
export function skillRoutes(ctx, runtime, config) {
  const state = async (agent, profileOnly, brief = false) => {
    const view = await runtime.describe(agent, AbortSignal.timeout(30_000), profileOnly ? { overrides: {} } : {})
    return {
      ...view,
      ...(brief ? { skills: undefined } : {}),
      ...(profileOnly ? { sessionId: null, inherited: false } : {}),
      configWritable: config.writable(),
    }
  }
  return {
    'skills/state': async body => {
      const profile = body.profile === true
      const agent = await viewingAgent(ctx, body.sessionId)
      return state(agent, profile || typeof body.sessionId !== 'string' || body.sessionId === '', body.brief === true)
    },
    'skills/switch': async body => {
      const id = String(body.skillset ?? '')
      if (!SKILLSET_ID.test(id)) throw new Error('Invalid skillset id.')
      const { agent, text } = await runCommand(ctx, body.sessionId, `/skills ${body.on === true ? 'on' : 'off'} ${id}`)
      return { message: text, ...(await state(agent, false, body.brief === true)) }
    },
    'skills/reset': async body => {
      const { agent, text } = await runCommand(ctx, body.sessionId, '/skills reset')
      return { message: text, ...(await state(agent, false, body.brief === true)) }
    },
    'skills/preset': async body => {
      const preset = { all: 'all', none: 'none', default: 'reset' }[String(body.preset ?? '')]
      if (preset === undefined) throw new Error('preset must be all, none, or default.')
      const { agent, text } = await runCommand(ctx, body.sessionId, `/skills ${preset}`)
      return { message: text, ...(await state(agent, false, body.brief === true)) }
    },
    'skills/save': async body => {
      const { skillsets, problems } = parseSkillsets(body.skillsets)
      if (problems.length > 0) throw new Error(problems.join('; '))
      await config.save(skillsets.map(set => ({ id: set.id, title: set.title, enabled: set.enabled, ...(set.rest ? { rest: true } : {}), include: [...set.include] })))
      runtime.invalidate()
      const agent = await viewingAgent(ctx, body.sessionId)
      return state(agent, true)
    },
  }
}
