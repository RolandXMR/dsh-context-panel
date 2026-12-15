/**
 * Skills module: masks, the `skillset` tool, and panel routes.
 * @module dsh-context-panel/skills
 */

import { perAgent } from '../core/agents.js'
import { PROJECTION_KEY } from '../core/state.js'
import { installMask } from './mask.js'
import { skillRoutes } from './routes.js'
import { SkillsRuntime } from './runtime.js'
import { TOOL_NAME, createTool } from './tool.js'

/**
 * @param {any} ctx - plugin context with `skills`.
 * @param {{ readSkillsets: () => unknown, stateOf: (session: any) => any, maskingAvailable: boolean,
 *   sources: import('./sources.js').SourceResolver, onConfigChange: (listener: () => void) => void,
 *   config: any }} options
 * @returns {{ routes: Record<string, Function> }}
 */
export function installSkills(ctx, options) {
  const runtime = new SkillsRuntime(ctx, options)
  runtime.definitions()

  if (options.maskingAvailable) {
    perAgent(ctx, 'context-panel: skill mask', agent => installMask(ctx, runtime, agent))
  }

  // A logged change to a session's overrides makes the cached catalog stale.
  // This hook runs once per committed event, after every projection unit has
  // been driven, so `contextPanel` already shows the new selection here.
  const projections = ctx.sessionProjections
  if (typeof projections?.onEventChanged === 'function') {
    ctx.effect(() => projections.onEventChanged((_session, changes) => {
      if (changes.some(change => change.key === PROJECTION_KEY)) runtime.invalidate()
    }), 'context-panel: mask invalidation')
  }

  // The tool's description names the skillsets, so it is re-registered when
  // the definitions change; it is offered only while skillsets exist.
  let releaseTool
  const registerTool = () => {
    releaseTool?.()
    releaseTool = undefined
    if (runtime.skillsets().length === 0) return
    releaseTool = ctx.effect(() => ctx.tools.register(createTool(runtime)), `context-panel: ${TOOL_NAME} tool`)
  }
  registerTool()
  options.onConfigChange(() => {
    runtime.definitions()
    registerTool()
    runtime.invalidate()
  })

  return { routes: skillRoutes(ctx, runtime, options.config) }
}
