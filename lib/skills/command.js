/**
 * `/skills` — show or switch this session's skillsets.
 *
 * The handler validates and reports; the change itself is the logged
 * `command/run` + successful `command/done` pair, which the session projection
 * folds (core/state.js). The UI's switches run this same command.
 *
 * @module dsh-context-panel/skills/command
 */

import { COMMAND_NAME, applyCommand, parseSkillsCommand } from '../core/state.js'
import { formatTokens, statusText, summaryLine } from './format.js'

/**
 * Register `/skills` globally.
 * @param {any} ctx - plugin context with `commands`.
 * @param {import('./runtime.js').SkillsRuntime} runtime
 */
export function registerCommand(ctx, runtime) {
  return ctx.commands.register({
    name: COMMAND_NAME,
    description: 'Show or switch the skillsets listed in this session\'s skill catalog',
    input: { hint: '[on <skillset> | off <skillset> | all | none | reset]' },
    async handler({ agent, rawInput, signal }) {
      const parsed = parseSkillsCommand(rawInput)
      if (parsed.op === 'invalid') return { kind: 'error', text: parsed.text }
      if (parsed.op === 'status') {
        return { kind: 'success', text: statusText(await runtime.describe(agent, signal)) }
      }
      const known = new Set(runtime.skillsets().map(set => set.id))
      if (parsed.op === 'on' || parsed.op === 'off') {
        const unknown = parsed.ids.filter(id => !known.has(id))
        if (unknown.length > 0) {
          const list = [...known].map(id => `\`${id}\``).join(', ') || 'none defined'
          return { kind: 'error', text: `Unknown skillset ${unknown.map(id => `"${id}"`).join(', ')}. Skillsets: ${list}.` }
        }
      }
      // Describe the state the fold will reach once this command is logged as done.
      // A session's first own change starts from the profile defaults, so a
      // subagent that followed its parent stops following it here.
      const next = applyCommand(runtime.viewOf(agent.session), parsed)
      const view = await runtime.describe(agent, signal, { overrides: next.overrides })
      const changed = parsed.op === 'reset'
        ? 'Skillsets reset to the profile defaults for this session.'
        : parsed.op === 'all'
          ? 'Every skillset is on for this session (preset All).'
          : parsed.op === 'none'
            ? 'Every skillset is off for this session (preset None).'
            : view.skillsets
          .filter(set => parsed.ids.includes(set.id))
          .map(set => `\`${set.id}\` is ${set.active ? 'on' : 'off'} (${set.count} skills, ~${formatTokens(set.tokens)} tokens).`)
          .join(' ')
      return {
        kind: 'success',
        text: `${changed}\n${summaryLine(view)} The skill catalog updates at the next model step.`,
      }
    },
  })
}
