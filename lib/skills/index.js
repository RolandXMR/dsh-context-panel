/**
 * Skills module: masks, `/skills`, the `skillset` tool, and panel routes.
 * @module dsh-context-panel/skills
 */

import { perAgent } from '../core/agents.js'
import { registerCommand } from './command.js'
import { installMask } from './mask.js'
import { skillRoutes } from './routes.js'
import { SkillsRuntime } from './runtime.js'
import { TOOL_NAME, createTool } from './tool.js'

/**
 * @param {any} ctx - plugin context with `skills`.
 * @param {{ readSkillsets: () => unknown, stateOf: (session: any) => any, maskingAvailable: boolean,
 *   onConfigChange: (listener: () => void) => void, config: any }} options
 * @returns {{ runtime: SkillsRuntime, routes: Record<string, Function> }}
 */
export function installSkills(ctx, options) {
  const runtime = new SkillsRuntime(ctx, options)
  runtime.definitions()

  if (options.maskingAvailable) {
    perAgent(ctx, 'context-panel: skill mask', agent => installMask(ctx, runtime, agent))
  }

  // Invalidate the catalog when a logged change alters a session's overrides.
  const seen = new WeakMap()
  ctx.on('session/event', (session, event) => {
    const type = event?.type
    if (type !== 'command/done' && type !== 'tool/result' && type !== 'tool/ptc-dispatch') return
    const view = runtime.viewOf(session)
    const before = seen.get(session)
    seen.set(session, view)
    if (before === view || (before === undefined && !view.touched)) return
    runtime.invalidate()
  })

  ctx.effect(() => registerCommand(ctx, runtime), 'context-panel: /skills')

  // The tool's description names the skillsets, so it is re-registered when
  // the definitions change; it is offered only while skillsets exist.
  let releaseTool
  const registerTool = () => {
    releaseTool?.()
    releaseTool = undefined
    if (runtime.skillsets().length === 0) return
    releaseTool = ctx.effect(() => ctx.tools.register(createTool(ctx, runtime)), `context-panel: ${TOOL_NAME} tool`)
  }
  registerTool()
  options.onConfigChange(() => {
    runtime.definitions()
    registerTool()
    runtime.invalidate()
  })

  return { runtime, routes: skillRoutes(ctx, runtime, options.config) }
}
