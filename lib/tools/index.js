/**
 * Tools module: views of the tools an agent sees, and the MCP servers behind
 * them with their on/off and connect controls.
 *
 * - `tools/state`  { sessionId? }        → every tool with layer, origin and size
 * - `tools/detail` { sessionId?, name }  → one tool's description and parameters
 * - `mcp/state`    { sessionId? }        → MCP servers: connection, status, tools, controls
 * - `mcp/tools`    { name }              → complete remote tool-name catalog from a read-only probe
 * - `mcp/set`      { name, action }      → turn a server on or off, or restart it
 * - `mcp/login`    { name }              → start an OAuth login; returns the authorization URL
 *
 * @module dsh-context-panel/tools
 */

import { viewingAgent } from '../core/agents.js'
import { McpControl } from './mcp-control.js'
import { McpLogin } from './mcp-login.js'
import { ToolsRuntime } from './runtime.js'

const TOOL_NAME = /^[A-Za-z0-9_.:-]{1,128}$/u
const SERVER_NAME = /^[A-Za-z0-9_-]{1,64}$/u

let statusLoader
/** `connectionStatusOf` from the installation's mcp-client, when it resolves. */
async function loadMcpStatus(logger) {
  if (statusLoader !== undefined) return statusLoader
  try {
    const module = await import('@deepseek-ai/dsh-mcp-client')
    statusLoader = typeof module.connectionStatusOf === 'function' ? module.connectionStatusOf : null
  } catch (error) {
    statusLoader = null
    logger?.debug?.(`context-panel: MCP status is unavailable (${error?.message ?? error})`)
  }
  return statusLoader
}

/**
 * @param {any} ctx - plugin context with `tools`.
 * @param {{ sources: import('../skills/sources.js').SourceResolver }} options
 * @returns {{ routes: Record<string, Function> }}
 */
export function installTools(ctx, options) {
  let connectionStatusOf
  const statusReady = loadMcpStatus(ctx.logger).then(value => { connectionStatusOf = value ?? undefined })
  const runtime = new ToolsRuntime(ctx, { sources: options.sources, mcpStatus: () => connectionStatusOf })
  const control = new McpControl(ctx, runtime)
  const login = new McpLogin(ctx, control)

  const routes = {
    'tools/state': async body => {
      const agent = await viewingAgent(ctx, body.sessionId)
      return runtime.describe(agent)
    },
    'tools/detail': async body => {
      const name = String(body.name ?? '')
      if (!TOOL_NAME.test(name)) throw new Error('Invalid tool name.')
      const agent = await viewingAgent(ctx, body.sessionId)
      const detail = runtime.detail(agent, name)
      if (detail === undefined) throw new Error(`Tool "${name}" was not found.`)
      return detail
    },
    'mcp/state': async body => {
      await statusReady
      const agent = await viewingAgent(ctx, body.sessionId)
      const state = await runtime.servers(agent)
      await control.annotate(state.servers)
      await login.annotate(state.servers)
      return state
    },
    'mcp/tools': async body => {
      const name = String(body.name ?? '')
      if (!SERVER_NAME.test(name)) throw new Error('Invalid server name.')
      const manager = ctx.get?.('mcpManager')
      if (manager === undefined || typeof manager.probe !== 'function') throw new Error('MCP tool discovery is unavailable in this profile.')
      const result = await manager.probe(name, { timeoutMs: 15_000, maxPages: 20, maxToolNames: 200 })
      if (result?.ok !== true) throw new Error(result?.message ?? 'The MCP server tool catalog could not be read.')
      if (result.closeConfirmed === false) throw new Error('MCP tool discovery could not close its probe connection cleanly.')
      return {
        names: Array.isArray(result.toolNames) ? [...new Set(result.toolNames.filter(item => typeof item === 'string'))].slice(0, 200) : [],
        truncated: result.truncated === true || result.toolNames?.length > 200,
      }
    },
    // Login grants authority and remains user-only (no agent tool).
    'mcp/login': async body => {
      const name = String(body.name ?? '')
      if (!SERVER_NAME.test(name)) throw new Error('Invalid server name.')
      return login.start(name)
    },
    'mcp/set': async body => {
      const name = String(body.name ?? '')
      const action = String(body.action ?? '')
      if (!SERVER_NAME.test(name)) throw new Error('Invalid server name.')
      return control.run(name, action)
    },
  }
  return { routes }
}
