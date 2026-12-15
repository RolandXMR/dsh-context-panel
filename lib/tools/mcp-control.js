/**
 * MCP server controls: turn a server on or off, and connect it again.
 *
 * Every change goes through the service that owns the server, so it is saved
 * and applied the way DSH's own Settings and plugin manager would:
 *
 * - A server that is its own Loader entry (`@deepseek-ai/dsh-mcp-client`):
 *   on/off is that entry's enablement, saved by the plugin manager
 *   (`setPluginEnabled`); connect restarts the entry's plugin, which opens a
 *   fresh connection with a fresh reconnect budget.
 * - A server configured in the MCP manager: on/off is the entry's `enabled`
 *   field, saved through the config editor; connect is `mcpManager.restart`.
 * - A server a plugin registers with the MCP manager: connect only. It runs
 *   while that plugin runs; turning it off means turning off the plugin.
 *
 * Nothing here reads or returns header, environment or URL secrets.
 *
 * @module dsh-context-panel/tools/mcp-control
 */

const MANAGER = /(?:^|\/)dsh-mcp-manager$/u
const ACTIVE = 2
const FAILED = 3
const CONNECT_WAIT_MS = 20_000
const PLUGINS_TTL_MS = 5_000

// Keep "connect" as an API alias for older clients; the UI calls this Restart.
const MCP_ACTIONS = ['enable', 'disable', 'restart', 'connect']

/** Readable text of a plugin-manager failure. */
function managementText(error) {
  if (error === undefined || error === null) return 'The change could not be applied.'
  const code = String(error.code ?? 'operation-error')
  const detail = typeof error.diagnostic === 'string' && error.diagnostic.trim() !== '' ? `: ${error.diagnostic.trim().split('\n')[0].slice(0, 300)}` : ''
  if (code === 'management-required') return 'DSH needs this plugin to manage plugins, so it cannot be turned off here.'
  if (code === 'unaddressable') return 'This server is not a row of your profile settings (it comes from an agent preset or is defined more than once), so it cannot be switched here.'
  if (code === 'unknown-plugin') return 'The server\'s plugin entry was not found; refresh and try again.'
  return `The plugin manager refused the change (${code})${detail}`
}

function timeout(ms, value) {
  let timer
  const promise = new Promise(resolve => { timer = setTimeout(() => resolve(value), ms) })
  return { promise, cancel: () => clearTimeout(timer) }
}

export class McpControl {
  /**
   * @param {any} ctx - the panel's Host context.
   * @param {import('./runtime.js').ToolsRuntime} runtime - for the server lookups.
   */
  constructor(ctx, runtime) {
    this.ctx = ctx
    this.runtime = runtime
    this.plugins = undefined
    this.pluginsAt = 0
  }

  /** Plugin-manager rows keyed by Loader entry id, or undefined without a plugin manager. */
  async pluginRows() {
    const manager = this.ctx.get?.('pluginManager')
    if (manager === undefined || typeof manager.listPlugins !== 'function') return undefined
    if (this.plugins !== undefined && Date.now() - this.pluginsAt < PLUGINS_TTL_MS) return this.plugins
    try {
      const rows = await manager.listPlugins()
      this.plugins = new Map(rows.map(row => [String(row.entryId), row]))
    } catch {
      this.plugins = new Map()
    }
    this.pluginsAt = Date.now()
    return this.plugins
  }

  /** The config-editor row of the MCP manager, when this profile can edit it. */
  managerEntry() {
    const editor = this.ctx.get?.('configEditor')
    if (editor === undefined) return undefined
    try {
      return editor.entries().find(entry => MANAGER.test(String(entry.options?.name ?? '')) && entry.fiber !== undefined)
    } catch {
      return undefined
    }
  }

  /** Where a server lives: its Loader entry, or its MCP-manager entry. */
  locate(name) {
    const direct = this.runtime.mcpEntries().find(server => server.name === name)
    if (direct !== undefined) return { via: 'entry', entry: direct.entry }
    const manager = this.ctx.get?.('mcpManager')
    if (manager !== undefined) {
      let list = []
      try { list = manager.list?.() ?? [] } catch { list = [] }
      const view = list.find(item => item.name === name)
      if (view !== undefined) {
        let configured = {}
        try { configured = manager.config?.servers?.get?.() ?? {} } catch { configured = {} }
        return { via: 'manager', manager, view, settings: configured[name] }
      }
    }
    return undefined
  }

  /**
   * Add `control` to each listed server: `{ enabled, toggle, connect, note? }`.
   * `toggle` and `connect` say which actions this panel can take; `note` is the
   * reason a toggle is missing.
   * @param {Array<any>} servers - rows from `ToolsRuntime.servers()`.
   */
  async annotate(servers) {
    const rows = servers.some(server => server.via === 'entry') ? await this.pluginRows() : undefined
    const managerRow = servers.some(server => server.via === 'manager') ? this.managerEntry() : undefined
    for (const server of servers) {
      const state = server.status?.state
      if (server.via === 'entry') {
        const found = this.locate(server.name)
        const entry = found?.via === 'entry' ? found.entry : undefined
        const enabled = entry !== undefined && !entry.disabled
        const row = entry === undefined ? undefined : rows?.get(String(entry.id))
        const control = { enabled, toggle: false, connect: enabled && entry?.fiber !== undefined && [ACTIVE, FAILED].includes(entry.fiber.state) }
        if (rows === undefined) control.note = 'no-manager'
        else if (row === undefined) control.note = 'preset'
        else if (row.readOnlyReason !== undefined) control.note = row.readOnlyReason === 'unaddressable' ? 'preset' : 'protected'
        else control.toggle = true
        server.control = control
      } else if (server.via === 'manager') {
        const configured = server.definedIn?.kind === 'settings'
        const enabled = state !== 'disabled'
        const control = { enabled, toggle: false, connect: enabled && server.definedIn?.kind !== 'removed' }
        if (!configured) control.note = server.definedIn?.kind === 'removed' ? 'removed' : 'plugin'
        else if (managerRow === undefined) control.note = 'no-editor'
        else control.toggle = true
        server.control = control
      } else {
        server.control = { enabled: true, toggle: false, connect: false, note: 'unknown' }
      }
    }
  }

  /**
   * Turn a server on or off, or connect it again.
   * @param {string} name - server name.
   * @param {'enable' | 'disable' | 'restart' | 'connect'} action
   * @returns {Promise<{ ok: true, pending?: boolean, restart?: boolean }>}
   */
  async run(name, action) {
    if (!MCP_ACTIONS.includes(action)) throw new Error(`Unknown action "${action}".`)
    if (action === 'restart') action = 'connect'
    const found = this.locate(name)
    if (found === undefined) throw new Error(`MCP server "${name}" was not found; refresh and try again.`)
    this.plugins = undefined
    if (found.via === 'entry') return action === 'connect' ? this.restartEntry(found.entry) : this.setEntryEnabled(found.entry, action === 'enable')
    if (action === 'connect') {
      if (found.view.status?.state === 'disabled') throw new Error('This server is turned off. Turn it on to connect.')
      await found.manager.restart(name)
      return { ok: true, pending: true }
    }
    return this.setManagedEnabled(name, found, action === 'enable')
  }

  async setEntryEnabled(entry, enabled) {
    const manager = this.ctx.get?.('pluginManager')
    if (manager === undefined || typeof manager.setPluginEnabled !== 'function') {
      throw new Error('Plugin management is not available in this profile, so this server cannot be switched here.')
    }
    const result = await manager.setPluginEnabled(String(entry.id), enabled)
    if (result?.application === 'failed') throw new Error(managementText(result.error))
    if (result?.application === 'overridden') throw new Error('The change was saved, but a command-line or home setting overrides it, so the server did not change.')
    return { ok: true, restart: result?.application === 'restart-required', pending: enabled }
  }

  async restartEntry(entry) {
    if (entry.disabled) throw new Error('This server is turned off. Turn it on to connect.')
    const fiber = entry.fiber
    if (fiber === undefined || typeof fiber.restart !== 'function') throw new Error('This server\'s plugin is not running; turn it off and on again.')
    // The first connection attempt finishes before the restart settles; a slow
    // server keeps connecting in the background and the view polls its status.
    const wait = timeout(CONNECT_WAIT_MS, 'pending')
    const restarted = Promise.resolve(fiber.restart()).then(() => 'done')
    try {
      const outcome = await Promise.race([restarted, wait.promise])
      return { ok: true, pending: outcome === 'pending' }
    } finally {
      wait.cancel()
      restarted.catch(error => this.ctx.logger?.warn?.(`context-panel: restarting MCP entry failed: ${error?.message ?? error}`))
    }
  }

  async setManagedEnabled(name, found, enabled) {
    if (found.settings === undefined) {
      throw new Error('A plugin adds this server while it runs. To turn the server off, turn off that plugin in Plugins.')
    }
    const editor = this.ctx.get?.('configEditor')
    const row = this.managerEntry()
    if (editor === undefined || row === undefined) throw new Error('MCP settings cannot be edited in this profile.')
    await editor.edit(row, current => {
      const servers = { ...(current?.servers ?? {}) }
      if (servers[name] === undefined) throw new Error(`MCP server "${name}" is not in the MCP settings.`)
      servers[name] = { ...servers[name], enabled }
      return { ...current, servers }
    })
    return { ok: true, pending: enabled }
  }
}
