/**
 * dsh-context-panel — choose what goes into an agent's context.
 *
 * Skills: skills are grouped into skillsets, and each session lists only the
 * skillsets that are on. Hidden skills stay loadable through the `skillset`
 * tool and by the user's `/name`.
 * Tools and MCP: read-only views of every tool an agent sees, where it comes
 * from and its size, and the MCP servers behind them. The system prompt is
 * planned as a further section.
 *
 * Host half: Config, the per-session projections, and the skills module.
 * Browser half: `client.js` (the Context Panel page, the composer button and
 * the Context side card).
 *
 * @module dsh-context-panel
 */

import { registerRoutes } from './lib/core/api.js'
import { installConnectors } from './lib/connectors/index.js'
import { loadScope } from './lib/core/scope.js'
import { projectionDefinition } from './lib/core/state.js'
import { installSkills } from './lib/skills/index.js'
import { SourceResolver } from './lib/skills/sources.js'
import { installTools } from './lib/tools/index.js'
import { installUsage } from './lib/usage/index.js'
import { usageProjectionDefinition } from './lib/usage/state.js'

export const name = 'dsh-context-panel'
export const inject = ['skills', 'sessionProjections', 'tools']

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
    id: Schema.string().required().description('Lowercase id, e.g. "bytedance". Used by the skillset tool and the page.'),
    title: Schema.string().default('').description('Short human title.'),
    include: Schema.array(Schema.string()).default([]).description('Skill names or globs ("bytedance-*").'),
    enabled: Schema.boolean().description('Whether new sessions start with this group on. When omitted, the legacy "default" group rule applies.'),
  })).default([]).description('Skill groups. Each group can choose whether new sessions start with it on; Ungrouped always starts on. "all" and "none" are reserved preset names.').volatile(),
})

/** Read a config field that may be a volatile reference or a plain value. */
function readField(value) {
  return value !== null && typeof value === 'object' && typeof value.get === 'function' ? value.get() : value
}

export async function apply(ctx, config = {}) {
  const handle = await ctx.sessionProjections.register(projectionDefinition())
  const usageHandle = await ctx.sessionProjections.register(usageProjectionDefinition())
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

  const sources = new SourceResolver({
    profileDir: () => {
      try { return ctx.get('profileContext')?.dir } catch { return undefined }
    },
  })

  const { routes } = installSkills(ctx, {
    sources,
    readSkillsets: () => readField(config?.skillsets),
    stateOf: session => handle.stateOf(session),
    maskingAvailable,
    onConfigChange: listener => { listeners.add(listener) },
    config: configAccess,
  })

  const tools = installTools(ctx, { sources })
  const connectors = installConnectors(ctx)
  const usage = installUsage(ctx, {
    handle: usageHandle,
    toolsState: tools.routes['tools/state'],
    skillsState: routes['skills/state'],
  })

  registerRoutes(ctx, { ...routes, ...tools.routes, ...connectors.routes, ...usage.routes })
}
