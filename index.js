/**
 * dsh-context-panel — choose what goes into an agent's context.
 *
 * Step 1 manages skills: skills are grouped into skillsets, and each session
 * lists only the skillsets that are on. Hidden skills stay loadable through
 * the `skillset` tool and by the user's `/name`. Tools and the system prompt
 * are planned as further sections of the same panel.
 *
 * Host half: Config, the per-session projection, and the skills module.
 * Browser half: `client.js` (right-sidebar tab and the Context Panel page).
 *
 * @module dsh-context-panel
 */

import { registerRoutes } from './lib/core/api.js'
import { loadScope } from './lib/core/scope.js'
import { projectionDefinition } from './lib/core/state.js'
import { installSkills } from './lib/skills/index.js'

export const name = 'dsh-context-panel'
export const inject = ['skills', 'sessionProjections', 'tools', 'commands']

let Schema
try {
  Schema = (await import('@deepseek-ai/schemastery')).default
} catch {
  Schema = undefined
}

/**
 * `skillsets` is volatile: saving it from the page updates the running plugin
 * in place instead of restarting it.
 */
export const Config = Schema === undefined ? undefined : Schema.object({
  skillsets: Schema.array(Schema.object({
    id: Schema.string().required().description('Lowercase id, e.g. "bytedance". Used by /skills on <id>.'),
    title: Schema.string().default('').description('Short human title.'),
    enabled: Schema.boolean().default(true).description('Whether new sessions start with this skillset on.'),
    rest: Schema.boolean().default(false).description('Also hold every skill that no other skillset includes (at most one skillset).'),
    include: Schema.array(Schema.string()).default([]).description('Skill names or globs ("bytedance-*").'),
  })).default([]).description('Skill groups. A skill in no skillset is always listed. "all" and "none" are reserved preset names.').volatile(),
})

/** Read a config field that may be a volatile reference or a plain value. */
function readField(value) {
  return value !== null && typeof value === 'object' && typeof value.get === 'function' ? value.get() : value
}

export async function apply(ctx, config = {}) {
  const handle = await ctx.sessionProjections.register(projectionDefinition())
  const maskingAvailable = await loadScope(ctx.logger)

  const listeners = new Set()
  const notify = () => { for (const listener of listeners) listener() }
  ctx.on('loader/volatile-update', notify)

  const configAccess = {
    writable: () => ctx.fiber?.entry !== undefined && ctx.get('configEditor') !== undefined,
    async save(skillsets) {
      const entry = ctx.fiber?.entry
      const editor = ctx.get('configEditor')
      if (entry === undefined || editor === undefined) {
        throw new Error('This profile cannot save plugin configuration; edit the context-panel row in cordis.patch.yml instead.')
      }
      await editor.edit(entry, current => ({ ...current, skillsets }))
      notify()
    },
  }

  const { routes } = installSkills(ctx, {
    readSkillsets: () => readField(config?.skillsets),
    stateOf: session => handle.stateOf(session),
    maskingAvailable,
    onConfigChange: listener => { listeners.add(listener) },
    config: configAccess,
  })

  registerRoutes(ctx, routes)
}
