/**
 * The tools runtime: what tools an agent sees, where each comes from, how much
 * of every request it takes, and which MCP servers stand behind them.
 * Nothing here registers, restricts or calls a tool; MCP on/off and connect live in mcp-control.js.
 *
 * Layers follow the tool registry: a tool registered by a Host plugin is in
 * the global (`profile`) layer, one registered by a plugin of the agent preset
 * is in the `preset` layer, and one registered on the agent itself is in the
 * `agent` layer. A nearer layer shadows a farther tool of the same name, and a
 * restriction can hide a farther tool from one agent.
 *
 * @module dsh-context-panel/tools/runtime
 */

import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parentScopeOf } from '../core/scope.js'
import { cjkCount, estimateTokens } from '../core/tokens.js'
import { ToolOrigins, mcpParts } from './origins.js'

const LIST_DESCRIPTION = 320
const DETAIL_DESCRIPTION = 40_000
const DETAIL_SCHEMA = 40_000
const MCP_CLIENT = /(?:^|\/)dsh-mcp-client$/u

/** Estimated tokens of a JSON payload (denser than prose: about 3.4 characters per token). */
export function jsonTokens(value) {
  let text
  try { text = JSON.stringify(value) ?? '' } catch { text = '' }
  if (text.length === 0) return 0
  const cjk = cjkCount(text)
  return Math.ceil(cjk + (text.length - cjk) / 3.4)
}

/** The part of a definition the model receives. */
function modelSchema(definition) {
  return { name: definition.name, description: String(definition.description ?? ''), parameters: definition.parameters ?? {} }
}

function oneLine(text, max) {
  const value = String(text ?? '').replaceAll(/\s+/gu, ' ').trim()
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`
}

/** Readable type of a JSON-schema node: `string`, `"a" | "b"`, `object[]`, … */
function typeOf(node, depth = 0) {
  if (node === null || typeof node !== 'object' || depth > 4) return 'any'
  if (Array.isArray(node.enum)) {
    const values = node.enum.slice(0, 8).map(value => JSON.stringify(value))
    return node.enum.length > 8 ? `${values.join(' | ')} | …` : values.join(' | ')
  }
  if (node.const !== undefined) return JSON.stringify(node.const)
  for (const key of ['anyOf', 'oneOf']) {
    if (Array.isArray(node[key])) return node[key].slice(0, 6).map(item => typeOf(item, depth + 1)).join(' | ')
  }
  const type = Array.isArray(node.type) ? node.type.join(' | ') : node.type
  if (type === 'array') return `${typeOf(node.items, depth + 1)}[]`
  if (typeof type === 'string') return type
  if (node.properties !== undefined) return 'object'
  return 'any'
}

/** Top-level parameters of a tool for the detail view. */
export function parameterRows(parameters) {
  const properties = parameters?.properties
  if (properties === null || typeof properties !== 'object') return []
  const required = new Set(Array.isArray(parameters.required) ? parameters.required : [])
  return Object.entries(properties).slice(0, 80).map(([name, node]) => {
    const row = { name, type: typeOf(node), required: required.has(name) || node?.required === true }
    if (typeof node?.description === 'string' && node.description.trim() !== '') row.description = oneLine(node.description, 600)
    if (node?.default !== undefined) {
      try { row.default = JSON.stringify(node.default).slice(0, 120) } catch { /* not serializable */ }
    }
    if (node?.type === 'object' || node?.properties !== undefined || node?.items?.properties !== undefined) row.nested = true
    return row
  })
}

/** Hide secrets in a command-line argument. */
function redactArg(arg) {
  const value = String(arg)
  const eq = value.indexOf('=')
  if (eq > 0 && /token|key|secret|pass|auth|bearer|cred/iu.test(value.slice(0, eq))) return `${value.slice(0, eq + 1)}•••`
  if (/^[A-Za-z0-9_\-.:+/=]{28,}$/u.test(value) && !value.includes('/') && !value.startsWith('-')) return '•••'
  return value.length > 120 ? `${value.slice(0, 117)}…` : value
}

/** Endpoint of an MCP URL without credentials, query or fragment. */
function safeUrl(url) {
  try {
    const parsed = new URL(String(url))
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`
  } catch {
    return String(url ?? '').split(/[?#]/u)[0].replace(/\/\/[^@/]*@/u, '//')
  }
}

function redactText(text) {
  return oneLine(String(text ?? '')
    .replace(/(bearer\s+)[A-Za-z0-9._~+/=:-]{8,}/giu, '$1•••')
    .replace(/([?&](?:token|key|secret|auth|access_token)=)[^&\s]+/giu, '$1•••'), 500)
}

/** Plain status of an MCP connection, safe to send to the browser. */
export function plainStatus(status) {
  if (status === null || typeof status !== 'object' || typeof status.state !== 'string') return { state: 'unknown' }
  const out = { state: status.state }
  for (const key of ['connectedAt', 'attempt', 'maxAttempts', 'nextRetryAtMs', 'toolCount']) {
    if (typeof status[key] === 'number') out[key] = status[key]
  }
  if (typeof status.reason === 'string') out.reason = status.reason
  if (typeof status.lastError === 'string' && status.lastError !== '') out.lastError = redactText(status.lastError)
  if (status.result?.cleanupError) out.lastError = redactText(status.result.cleanupError)
  return out
}

/** Describe an MCP server's connection settings without secrets. */
function connectionOf(config) {
  if (config === null || typeof config !== 'object') return {}
  if (config.transport === 'stdio') {
    return {
      transport: 'stdio',
      command: String(config.command ?? ''),
      args: Array.isArray(config.args) ? config.args.slice(0, 40).map(redactArg) : [],
      env: config.env && typeof config.env === 'object' ? Object.keys(config.env) : [],
      ...(typeof config.cwd === 'string' && config.cwd !== '' ? { cwd: config.cwd } : {}),
    }
  }
  return {
    transport: String(config.transport ?? 'streamable-http'),
    url: safeUrl(config.url),
    headers: config.headers && typeof config.headers === 'object' ? Object.keys(config.headers) : [],
  }
}

export class ToolsRuntime {
  /**
   * @param {any} ctx - plugin context with `tools`.
   * @param {{ sources: import('../skills/sources.js').SourceResolver, origins?: ToolOrigins,
   *   mcpStatus?: () => ((fiber: any) => any) | undefined }} options
   */
  constructor(ctx, options) {
    this.ctx = ctx
    this.sources = options.sources
    this.origins = options.origins ?? new ToolOrigins(ctx, options.sources)
    this.mcpStatus = options.mcpStatus ?? (() => undefined)
  }

  /** Names of every known MCP server (Loader entries and the MCP manager). */
  serverNames() {
    const names = new Set()
    for (const server of this.mcpEntries()) names.add(server.name)
    try {
      for (const view of this.ctx.get?.('mcpManager')?.list?.() ?? []) names.add(view.name)
    } catch { /* no manager */ }
    return [...names]
  }

  /** Loader entries that run `@deepseek-ai/dsh-mcp-client` directly. */
  mcpEntries() {
    const out = []
    let entries = []
    try { entries = [...(this.ctx.get?.('loader')?.entries?.() ?? [])] } catch { entries = [] }
    for (const entry of entries) {
      try {
        const moduleName = entry.options?.name
        if (typeof moduleName !== 'string' || !MCP_CLIENT.test(moduleName)) continue
        const config = entry.fiber?.config ?? entry.options?.config ?? {}
        const name = typeof config.serverName === 'string' ? config.serverName : String(entry.options?.id ?? '?')
        out.push({ name, entry, config })
      } catch { /* skip */ }
    }
    return out
  }

  /**
   * Visible tools of an agent with their layer, origin and size.
   * @param {any} agent - a live agent, or undefined for the global layer only.
   */
  async describe(agent) {
    const registry = this.ctx.tools
    const parent = agent === undefined ? undefined : parentScopeOf(agent)
    // DSH 0.3 routes getAll() to the selected root. A PTC root only exposes
    // run_code there, while its scoped registrations supply the bindings.
    const definitions = scope => registry.registrations?.getAll(scope) ?? registry.definitions(scope)
    const profile = definitions(undefined)
    const bound = agent === undefined ? profile : definitions(agent)
    // A PTC root exposes only its program entry (run_code) through getAll();
    // the bindings programs call live in registrations above. Merge the root's
    // own entries in (deduped by name) so run_code stays part of the catalog
    // for cost, sent, and the side card's "in context" status.
    let rootEntries = []
    if (typeof registry.getAll === 'function') {
      try {
        const entries = registry.getAll(agent)
        if (Array.isArray(entries)) rootEntries = entries
      } catch { /* the root is unavailable: the bindings still describe the catalog */ }
    }
    const seen = new Set(bound.map(definition => definition.name))
    const own = [...bound]
    for (const definition of rootEntries) {
      if (definition === null || typeof definition !== 'object' || typeof definition.name !== 'string' || seen.has(definition.name)) continue
      seen.add(definition.name)
      own.push(definition)
    }
    const global = new Map(profile.map(definition => [definition.name, definition]))
    const preset = parent === undefined ? undefined : new Map(definitions(parent).map(definition => [definition.name, definition]))
    const header = agent?.session?.requestHeader?.()
    const sentNames = Array.isArray(header?.tools) ? new Set(header.tools.map(tool => tool?.name)) : undefined
    const agentPreset = typeof agent?.session?.header?.agentPreset === 'string' ? agent.session.header.agentPreset : null
    const servers = this.serverNames()

    const layerOf = definition => {
      if (global.get(definition.name) === definition) return 'profile'
      if (preset?.get(definition.name) === definition) return 'preset'
      return agent === undefined ? 'profile' : (preset === undefined ? 'preset' : 'agent')
    }
    const rows = own.map(definition => ({ definition, layer: layerOf(definition) }))
    const visible = new Set(own.map(definition => definition.name))
    // Farther tools this agent cannot see (restricted for it).
    const hiddenDefs = []
    for (const [name, definition] of preset ?? global) {
      if (!visible.has(name)) hiddenDefs.push({ definition, layer: global.get(name) === definition ? 'profile' : 'preset' })
    }

    const all = [...rows, ...hiddenDefs]
    const origins = this.origins.originsOf(all.map(row => ({ name: row.definition.name, layer: row.layer })), { agent, servers, preset: agentPreset })

    const describeOne = ({ definition, layer }, hidden) => {
      const schema = modelSchema(definition)
      const tokens = jsonTokens(schema)
      const entry = {
        name: definition.name,
        description: oneLine(schema.description, LIST_DESCRIPTION),
        tokens,
        layer,
        origin: origins.get(definition.name),
      }
      if (layer !== 'profile' && global.has(definition.name) && global.get(definition.name) !== definition) entry.shadows = 'profile'
      else if (layer === 'agent' && preset?.has(definition.name) && preset.get(definition.name) !== definition) entry.shadows = 'preset'
      if (hidden) entry.hidden = true
      else if (sentNames !== undefined) entry.sent = sentNames.has(definition.name)
      return entry
    }
    const tools = rows.map(row => describeOne(row, false))
    const hidden = hiddenDefs.map(row => describeOne(row, true))

    const sum = list => list.reduce((acc, tool) => ({ count: acc.count + 1, tokens: acc.tokens + tool.tokens }), { count: 0, tokens: 0 })
    const sentList = sentNames === undefined ? undefined : tools.filter(tool => tool.sent)
    return {
      sessionId: agent?.id ?? null,
      agentPreset,
      layers: preset !== undefined,
      tools,
      hidden,
      total: sum(tools),
      ...(sentList !== undefined ? { sent: sum(sentList) } : {}),
    }
  }

  /** One tool's full description and parameters, as the agent sees it. */
  detail(agent, name) {
    const registry = this.ctx.tools
    const source = registry.registrations ?? registry
    const parent = agent === undefined ? undefined : parentScopeOf(agent)
    let definition = source.get(name, agent)
      ?? (parent === undefined ? undefined : source.get(name, parent))
      ?? source.get(name)
    if (definition === undefined && typeof registry.get === 'function') {
      // A PTC program entry (run_code) is the root's own entry, not a registration.
      try { definition = registry.get(name, agent) } catch { definition = undefined }
    }
    if (definition === undefined) return undefined
    const schema = modelSchema(definition)
    let json = ''
    try { json = JSON.stringify(schema.parameters, null, 2) } catch { json = '' }
    return {
      description: schema.description.slice(0, DETAIL_DESCRIPTION),
      truncated: schema.description.length > DETAIL_DESCRIPTION,
      tokens: jsonTokens(schema),
      descriptionTokens: estimateTokens(schema.description),
      parameters: parameterRows(schema.parameters),
      schema: json.slice(0, DETAIL_SCHEMA),
      schemaTruncated: json.length > DETAIL_SCHEMA,
      ...(typeof definition.timeoutMs === 'number' ? { timeoutMs: definition.timeoutMs } : {}),
      parallel: typeof definition.isConcurrencySafe === 'function',
    }
  }

  /** Where a Loader entry with this id is written: the profile, or a bundle. */
  definedIn(id) {
    if (typeof id !== 'string' || id === '') return { kind: 'unknown' }
    const pattern = new RegExp(`(?:^|\\s|-\\s)id:\\s*['"]?${id.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}['"]?\\s*$`, 'mu')
    const profileDir = this.sources.profileDirOf()
    if (typeof profileDir === 'string' && profileDir !== '') {
      const patch = join(profileDir, 'cordis.patch.yml')
      try {
        if (existsSync(patch) && pattern.test(readFileSync(patch, 'utf8'))) return { kind: 'profile', file: this.sources.display(patch) }
      } catch { /* unreadable */ }
    }
    for (const entry of this.sources.profilePackages()) {
      if (!entry.bundle) continue
      try {
        const manifest = JSON.parse(readFileSync(join(entry.real, 'package.json'), 'utf8'))
        const relative = manifest?.dsh?.bundle?.patch
        if (typeof relative !== 'string') continue
        const file = resolve(entry.real, relative)
        if (pattern.test(readFileSync(file, 'utf8'))) return { kind: 'bundle', origin: this.sources.pluginOrigin(entry, entry.real) }
      } catch { /* skip */ }
    }
    return { kind: 'unknown' }
  }

  /**
   * MCP servers with connection, status and the tools each adds.
   * @param {any} agent - viewing agent (for the tool list), or undefined.
   */
  async servers(agent) {
    const view = await this.describe(agent)
    const toolsOf = name => [...view.tools, ...view.hidden]
      .filter(tool => tool.origin?.kind === 'mcp' && tool.origin.server === name)
      .map(tool => ({ name: tool.name, raw: tool.origin.raw, description: tool.description, tokens: tool.tokens, ...(tool.hidden ? { hidden: true } : {}), ...(tool.sent === false ? { sent: false } : {}) }))
    const statusOf = this.mcpStatus()
    const servers = []
    for (const { name, entry, config } of this.mcpEntries()) {
      let status
      if (entry.disabled) status = { state: 'disabled' }
      else if (entry.fiber === undefined || entry.fiber.state === 3) status = { state: 'failed', reason: 'load' }
      else {
        try { status = statusOf === undefined ? undefined : plainStatus(statusOf(entry.fiber)?.current?.()) } catch { status = undefined }
      }
      servers.push({ name, via: 'entry', definedIn: this.definedIn(entry.options?.id), ...connectionOf(config), toolLoading: config.toolLoading === 'on-demand' ? 'on-demand' : 'eager', status: status ?? { state: 'unknown' }, tools: toolsOf(name) })
    }
    const manager = this.ctx.get?.('mcpManager')
    if (manager !== undefined) {
      let configured = {}
      try { configured = manager.config?.servers?.get?.() ?? {} } catch { configured = {} }
      let list = []
      try { list = manager.list?.() ?? [] } catch { list = [] }
      for (const item of list) {
        if (servers.some(server => server.name === item.name)) continue
        const settings = configured[item.name]
        servers.push({
          name: item.name,
          via: 'manager',
          definedIn: settings !== undefined ? { kind: 'settings' } : item.configured ? { kind: 'plugin' } : { kind: 'removed' },
          ...connectionOf(settings),
          ...(settings === undefined ? {} : { toolLoading: settings.toolLoading === 'on-demand' ? 'on-demand' : 'eager' }),
          status: plainStatus(item.status),
          tools: toolsOf(item.name),
        })
      }
    }
    // Tools under an mcp__ name whose server is not listed (another loader path).
    const known = new Set(servers.map(server => server.name))
    for (const tool of [...view.tools, ...view.hidden]) {
      const parts = tool.origin?.kind === 'mcp' ? { server: tool.origin.server } : mcpParts(tool.name)
      if (parts === undefined || known.has(parts.server)) continue
      known.add(parts.server)
      servers.push({ name: parts.server, via: 'tools', definedIn: { kind: 'unknown' }, status: { state: 'unknown' }, tools: toolsOf(parts.server) })
    }
    for (const server of servers) {
      server.tokens = server.tools.filter(tool => !tool.hidden).reduce((sum, tool) => sum + tool.tokens, 0)
      if (server.status.state === 'unknown' && server.tools.length > 0) server.status = { state: 'connected', derived: true }
    }
    return { servers, total: view.total }
  }
}
