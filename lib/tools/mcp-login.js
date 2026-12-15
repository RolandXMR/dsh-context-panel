/**
 * User-initiated MCP OAuth login. The existing WebServer owns the callback;
 * tokens stay in ctx.credentials, never in API responses or profile YAML.
 * Only editable HTTP servers with advertised code/PKCE OAuth are offered Login.
 */
import { createHash, randomBytes } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const MCP_CALLBACK = '/context-panel/oauth/callback'
const FLOW_MS = 10 * 60_000
const DISCOVERY_MS = 5 * 60_000
const RETRY_MS = 30_000
const MAX_PENDING = 20

async function loadSdk() {
  try { return await import('@modelcontextprotocol/client') } catch {
    // Local linked bundles may not resolve siblings without the Loader's hook.
    const anchor = process.env.DSH_INSTALL_DIR
    if (!anchor) return undefined
    try {
      const require = createRequire(`${anchor}/package.json`)
      return await import(pathToFileURL(require.resolve('@modelcontextprotocol/client')).href)
    } catch { return undefined }
  }
}

function loopback(host) {
  return host === 'localhost' || host === '[::1]' || /^127\./u.test(host)
}
function endpoint(value) {
  try {
    const url = new URL(value)
    if (url.username || url.password || url.search || url.hash) return undefined
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback(url.hostname))) return undefined
    return url
  } catch { return undefined }
}
function publicIp(ip) {
  if (isIP(ip) === 6) return /^[23]/u.test(ip) // globally routable 2000::/3
  if (isIP(ip) !== 4) return false
  const [a, b] = ip.split('.').map(Number)
  return a !== 0 && a !== 10 && a !== 127 && a < 224
    && !(a === 169 && b === 254) && !(a === 172 && b >= 16 && b <= 31)
    && !(a === 192 && (b === 168 || b === 0)) && !(a === 100 && b >= 64 && b <= 127)
    && !(a === 198 && (b === 18 || b === 19))
}
/** Connect to the same addresses we checked, retaining URL hostname for TLS/SNI. */
function pinnedFetch(url, init, addresses) {
  return new Promise((resolve, reject) => {
    const headers = Object.fromEntries(new Headers(init.headers).entries())
    headers['accept-encoding'] = 'identity'
    const body = init.body instanceof URLSearchParams ? init.body.toString() : init.body
    if (body !== undefined && typeof body !== 'string' && !(body instanceof Uint8Array)) { reject(new Error('Unsupported OAuth request body.')); return }
    if (body !== undefined && !Object.keys(headers).some(name => name.toLowerCase() === 'content-length')) headers['content-length'] = Buffer.byteLength(body)
    const request = (url.protocol === 'https:' ? httpsRequest : httpRequest)(url, {
      method: init.method ?? 'GET', headers, signal: init.signal,
      // Node may request all addresses for family autoselection. Never resolve twice.
      lookup: (_host, options, callback) => options.all ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family),
    }, response => {
      const chunks = []
      let bytes = 0
      response.on('data', chunk => {
        bytes += chunk.length
        if (bytes > 1_048_576) { response.destroy(); reject(new Error('OAuth response exceeded the size limit.')); return }
        chunks.push(chunk)
      })
      response.on('error', reject)
      response.on('end', () => {
        const out = new Headers()
        for (const [name, value] of Object.entries(response.headers)) {
          if (Array.isArray(value)) for (const item of value) out.append(name, item)
          else if (value !== undefined) out.set(name, value)
        }
        const status = response.statusCode ?? 502
        resolve(new Response([204, 205, 304].includes(status) ? null : Buffer.concat(chunks), { status, headers: out }))
      })
    })
    request.on('error', reject)
    request.end(body)
  })
}

function supported(info) {
  const m = info?.authorizationServerMetadata
  return typeof m?.authorization_endpoint === 'string' && typeof m?.token_endpoint === 'string'
    && typeof m?.registration_endpoint === 'string'
    && m.response_types_supported?.includes('code')
    && m.code_challenge_methods_supported?.includes('S256')
}
function callbackPage(ok, text, status = ok ? 200 : 400) {
  // All text is plugin-authored, never an upstream response, code or token.
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>MCP login</title><body><h1>${ok ? 'Login complete' : 'Login not completed'}</h1><p>${text}</p><p>Close this tab and return to Context Panel.</p></body></html>`, {
    status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
      'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'", 'x-content-type-options': 'nosniff' },
  })
}
function fingerprint(target) {
  return createHash('sha256').update(`${target.id}\n${target.url.href}`).digest('hex').slice(0, 24)
}
function recordKey(target) { return `dsh-context-panel/mcp-${fingerprint(target)}` }
function tokenRef(target) { return `DCP_MCP_${fingerprint(target).toUpperCase()}` }
function bearer(target) { return `Bearer \${credential:${tokenRef(target)}}` }
function authorizationHeader(config) {
  return Object.entries(config.headers ?? {}).find(([name]) => name.toLowerCase() === 'authorization')?.[1]
}

export class McpLogin {
  constructor(ctx, control, options = {}) {
    this.ctx = ctx
    this.control = control
    this.sdk = options.sdk ?? loadSdk
    this.fetch = options.fetch // Tests may inject a transport; production pins checked DNS addresses.
    this.lookup = options.lookup ?? lookup
    this.now = options.now ?? Date.now
    this.cache = new Map()
    this.flows = new Map()
    this.states = new Map()
    this.refreshing = new Set()
    this.exchanging = new Set()
    this.disposed = false
    this.abort = new AbortController()
    ctx.inject?.(['webServer'], scoped => {
      scoped.effect(() => scoped.webServer.register({ kind: 'exact', path: MCP_CALLBACK,
        resource: request => this.callback(request) }), 'context-panel: MCP OAuth callback')
    })
    this.timer = setInterval(() => { void this.tick().catch(() => {}) }, 60_000)
    this.timer.unref?.()
    ctx.effect?.(() => () => this.dispose(), 'context-panel: MCP login lifetime')
  }

  dispose() {
    this.disposed = true
    this.abort.abort()
    clearInterval(this.timer)
    this.flows.clear()
  }

  credentials() { return this.ctx.get?.('credentials') }
  redirectUrl() {
    let root
    // getOrigin throws for a bind address no URL can express (an interface zone id).
    try { root = endpoint(this.ctx.get?.('webServer')?.getOrigin?.()) } catch { root = undefined }
    return root ? new URL(MCP_CALLBACK, root).href : undefined
  }

  async target(name) {
    const found = this.control.locate(name)
    if (!found) return { note: 'no-editor' }
    const editor = this.ctx.get?.('configEditor')
    let row, config, id
    if (found.via === 'entry') {
      row = found.entry
      config = row.options?.config ?? row.fiber?.config
      id = String(row.id ?? row.options?.id ?? name)
      const plugins = await this.control.pluginRows()
      const plugin = plugins?.get(String(row.id))
      if (!plugin || plugin.readOnlyReason) return { note: 'no-editor' }
      if (row.disabled) return { note: 'off' }
    } else {
      row = this.control.managerEntry()
      config = found.settings
      id = `manager:${name}`
      if (config?.enabled === false) return { note: 'off' }
    }
    if (!editor || !row || !config) return { note: 'no-editor' }
    if (config.transport !== 'streamable-http') return { note: 'no-oauth' }
    const url = endpoint(config.url)
    if (!url) return { note: 'no-oauth' }
    const credentials = this.credentials()
    if (!credentials?.set || !credentials?.readRecord || !credentials?.modifyRecord) return { note: 'no-credentials' }
    if (!this.redirectUrl()) return { note: 'no-callback' }
    return { name, found, row, config, id, url }
  }

  /** Validate discovery endpoints and each redirect; never forward secrets on redirects. */
  scopedFetch(target) {
    return async (input, init = {}) => {
      let url = new URL(input instanceof Request ? input.url : String(input))
      for (let redirects = 0; redirects <= 3; redirects += 1) {
        const local = loopback(target.url.hostname) && url.origin === target.url.origin
        if (url.username || url.password || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) throw new Error('Unsafe OAuth endpoint.')
        // Only the configured origin is explicit trust, not arbitrary ports or
        // private hosts supplied by metadata. The connection uses these exact IPs.
        const host = url.hostname.replace(/^\[|\]$/gu, '')
        const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await this.lookup(host, { all: true })
        if (!addresses.length || (url.origin !== target.url.origin && addresses.some(record => !publicIp(record.address)))) throw new Error('Unsafe OAuth endpoint.')
        const requestInit = { ...init, redirect: 'manual',
          signal: AbortSignal.any([this.abort.signal, ...(init.signal ? [init.signal] : []), AbortSignal.timeout(8_000)]) }
        const response = this.fetch ? await this.fetch(url.href, requestInit) : await pinnedFetch(url, requestInit, addresses)
        if (![301, 302, 303, 307, 308].includes(response.status)) {
          // SDK recovery warnings include upstream error descriptions, including
          // OAuth errors incorrectly returned with HTTP 200. Bound every body and
          // scrub error documents before the SDK can log code/verifier/token echoes.
          const reader = response.body?.getReader()
          const chunks = []
          let bytes = 0
          if (reader) {
            while (true) {
              const chunk = await reader.read()
              if (chunk.done) break
              bytes += chunk.value.byteLength
              if (bytes > 1_048_576) { await reader.cancel(); throw new Error('OAuth response exceeded the size limit.') }
              chunks.push(Buffer.from(chunk.value))
            }
          }
          const text = Buffer.concat(chunks).toString('utf8')
          let data
          try { data = JSON.parse(text) } catch { data = undefined }
          if (!response.ok || typeof data?.error === 'string') return Response.json({ error: 'server_error', error_description: 'The OAuth server rejected the request.' }, { status: response.status })
          const headers = new Headers(response.headers)
          headers.delete('content-length')
          headers.delete('content-encoding')
          return new Response([204, 205, 304].includes(response.status) ? null : text, { status: response.status, headers })
        }
        const location = response.headers.get('location')
        if (!location || (init.method ?? 'GET').toUpperCase() !== 'GET') throw new Error('OAuth redirects are not supported for credential requests.')
        await response.body?.cancel()
        url = new URL(location, url)
      }
      throw new Error('OAuth redirect limit reached.')
    }
  }

  async discovery(target) {
    const key = fingerprint(target)
    const cached = this.cache.get(key)
    if (cached && this.now() < cached.until) return cached.promise
    const entry = { until: this.now() + DISCOVERY_MS }
    entry.promise = (async () => {
      const sdk = await this.sdk()
      if (!sdk?.auth || !sdk?.discoverOAuthServerInfo) return { note: 'no-sdk' }
      try {
        const info = await sdk.discoverOAuthServerInfo(target.url.href, { fetchFn: this.scopedFetch(target) })
        return supported(info) ? { sdk, info } : { note: 'no-oauth' }
      } catch {
        // A transient failure must not hide Login for the whole discovery period.
        entry.until = Math.min(entry.until, this.now() + RETRY_MS)
        return { note: 'network' }
      }
    })()
    if (this.cache.size >= 256) this.cache.delete(this.cache.keys().next().value)
    this.cache.set(key, entry)
    return entry.promise
  }

  async annotate(servers) {
    this.expire()
    // Slow or numerous OAuth servers must not hold the whole MCP view hostage.
    for (const server of servers) {
      const state = this.states.get(server.name)
      server.auth = { available: false, note: 'checking', phase: state?.phase ?? 'idle', ...(state?.until ? { until: state.until } : {}) }
    }
    let cursor = 0
    const worker = async () => {
      while (cursor < servers.length && !this.disposed) {
        const server = servers[cursor++]
        let discovery
        try {
          const target = await this.target(server.name)
          discovery = target.note ? target : await this.discovery(target)
        } catch { discovery = { note: 'network' } }
        const state = this.states.get(server.name)
        server.auth = { available: !discovery.note, ...(discovery.note ? { note: discovery.note } : {}),
          phase: state?.phase ?? 'idle', ...(state?.until ? { until: state.until } : {}) }
      }
    }
    let timer
    try {
      await Promise.race([Promise.all(Array.from({ length: Math.min(4, servers.length) }, worker)),
        new Promise(resolve => { timer = setTimeout(resolve, 8_000) })])
    } finally { clearTimeout(timer) }
  }

  expire() {
    for (const [state, flow] of this.flows) {
      if (this.now() >= flow.until) {
        this.flows.delete(state)
        this.states.set(flow.target.name, { phase: 'failed' })
      }
    }
  }

  provider(flow) {
    return {
      redirectUrl: flow.redirectUrl,
      clientMetadata: { client_name: 'DeepSeek Harness Context Panel', redirect_uris: [flow.redirectUrl],
        grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' },
      clientInformation: async () => flow.grant.clientInformation,
      saveClientInformation: async info => { flow.grant.clientInformation = info },
      tokens: async () => flow.grant.tokens,
      saveTokens: async tokens => {
        if (tokens.token_type?.toLowerCase() !== 'bearer' || typeof tokens.access_token !== 'string' || !tokens.access_token || /[\r\n]/u.test(tokens.access_token)) throw new Error('Unsupported OAuth token type.')
        flow.grant.tokens = { ...tokens, ...(tokens.refresh_token ? {} : flow.grant.tokens?.refresh_token ? { refresh_token: flow.grant.tokens.refresh_token } : {}) }
        if (Number.isFinite(tokens.expires_in) && tokens.expires_in > 0) flow.grant.expiresAt = this.now() + tokens.expires_in * 1000
        else delete flow.grant.expiresAt
      },
      state: async () => flow.state,
      saveCodeVerifier: async verifier => { flow.verifier = verifier },
      codeVerifier: async () => { if (!flow.verifier) throw new Error('Missing PKCE verifier.'); return flow.verifier },
      redirectToAuthorization: async url => { flow.authorizationUrl = String(url) },
      discoveryState: async () => flow.grant.discovery,
      saveDiscoveryState: async discovery => { flow.grant.discovery = discovery },
      saveResourceUrl: async resource => { flow.grant.resource = String(resource) },
      invalidateCredentials: async scope => {
        if (scope === 'client' || scope === 'all') delete flow.grant.clientInformation
        if (scope === 'tokens' || scope === 'all') delete flow.grant.tokens
      },
    }
  }

  async start(name) {
    if (this.disposed) throw new Error('MCP login is unavailable.')
    this.expire()
    const target = await this.target(name)
    if (target.note) throw new Error(`MCP login unavailable: ${target.note}.`)
    const discovery = await this.discovery(target)
    if (discovery.note) throw new Error(`MCP login unavailable: ${discovery.note}.`)
    if (this.exchanging.has(name) || this.refreshing.has(name)) throw new Error('This server’s login is still being saved. Try again shortly.')
    // A new user login supersedes the previous flow for this server only.
    for (const [state, flow] of this.flows) if (flow.target.name === name) this.flows.delete(state)
    if (this.flows.size >= MAX_PENDING) throw new Error('Too many pending MCP logins.')
    const state = randomBytes(32).toString('base64url')
    const flow = { target, state, until: this.now() + FLOW_MS, redirectUrl: this.redirectUrl(),
      grant: { version: 1, endpoint: target.url.href, discovery: discovery.info }, sdk: discovery.sdk }
    this.flows.set(state, flow)
    this.states.set(name, { phase: 'pending', until: flow.until })
    try {
      const outcome = await flow.sdk.auth(this.provider(flow), { serverUrl: target.url.href, fetchFn: this.scopedFetch(target) })
      if (outcome !== 'REDIRECT' || !flow.authorizationUrl || !flow.verifier) throw new Error('No authorization redirect.')
      const url = new URL(flow.authorizationUrl)
      if (url.protocol !== 'https:' && !(loopback(target.url.hostname) && url.protocol === 'http:' && url.hostname === target.url.hostname)) throw new Error('Unsafe authorization URL.')
      const expected = new URL(flow.grant.discovery.authorizationServerMetadata.authorization_endpoint)
      if (url.origin !== expected.origin || url.pathname !== expected.pathname || url.username || url.password) throw new Error('Authorization endpoint changed.')
      if (url.searchParams.get('state') !== state || url.searchParams.get('code_challenge_method') !== 'S256') throw new Error('OAuth state or PKCE was not bound.')
      if (this.disposed || !this.flows.has(state)) throw new Error('Login was cancelled.')
      return { url: url.href }
    } catch {
      // A superseding Login owns the phase now; do not mark its pending flow failed.
      if (this.flows.delete(state)) this.states.set(name, { phase: 'failed' })
      throw new Error('MCP login could not start. Check the server’s OAuth configuration and try again.')
    }
  }

  async callback(request) {
    if (request.method !== 'GET') return callbackPage(false, 'Only a login callback navigation is accepted.', 405)
    const params = new URL(request.url).searchParams
    const state = params.get('state')
    const flow = state ? this.flows.get(state) : undefined
    if (!flow || this.disposed || this.now() >= flow.until) return callbackPage(false, 'This login expired or was already used. Start Login again.')
    if (request.headers.get('host') !== new URL(flow.redirectUrl).host) return callbackPage(false, 'The callback address does not match this login.')
    for (const key of ['state', 'code', 'iss', 'error']) if (params.getAll(key).length > 1) return callbackPage(false, 'Invalid login callback.')
    const metadata = flow.grant.discovery?.authorizationServerMetadata
    if ((params.has('iss') && params.get('iss') !== metadata?.issuer)
      || (metadata?.authorization_response_iss_parameter_supported && !params.has('iss'))
      || (params.get('code')?.length ?? 0) > 8192) return callbackPage(false, 'Invalid login issuer or code.')
    // Consume before awaiting anything: concurrent callbacks cannot exchange twice.
    this.flows.delete(state)
    if (params.has('error') || !params.get('code')) {
      this.states.set(flow.target.name, { phase: 'failed' })
      return callbackPage(false, 'Authorization was declined or incomplete.')
    }
    this.exchanging.add(flow.target.name)
    try {
      const current = await this.target(flow.target.name)
      if (current.note || fingerprint(current) !== fingerprint(flow.target)) throw new Error('Server configuration changed.')
      const outcome = await flow.sdk.auth(this.provider(flow), { serverUrl: flow.target.url.href,
        authorizationCode: params.get('code'), ...(params.has('iss') ? { iss: params.get('iss') } : {}), fetchFn: this.scopedFetch(flow.target) })
      if (outcome !== 'AUTHORIZED' || !flow.grant.tokens || this.disposed) throw new Error('Authorization did not finish.')
      flow.grant.redirectUrl = flow.redirectUrl
      await this.credentials().modifyRecord(recordKey(flow.target), async () => ({ kind: 'grant', payload: JSON.parse(JSON.stringify(flow.grant)) }))
      await this.publish(flow.target)
      await this.bind(current)
      this.states.set(flow.target.name, { phase: 'success' })
    } catch {
      this.states.set(flow.target.name, { phase: 'failed' })
      return callbackPage(false, 'Login or saving the server configuration failed. Return to the panel and try Login again.')
    } finally {
      this.exchanging.delete(flow.target.name)
    }
    // The grant is saved and bound: a failed restart is a connection problem for
    // Restart to retry, not a failed login that should send the user through OAuth again.
    try { await this.control.run(flow.target.name, 'restart') } catch (error) {
      this.ctx.logger?.warn?.(`context-panel: restarting MCP server after login failed: ${error?.message ?? error}`)
      return callbackPage(true, 'Authorization is saved. Use Restart in the panel to reconnect the server.')
    }
    return callbackPage(true, 'Authorization is saved and the MCP connection has been restarted.')
  }

  async bind(target) {
    // `change` callbacks stay synchronous: the config editor does not await them.
    const configure = config => {
      if (config?.transport !== 'streamable-http' || endpoint(config.url)?.href !== target.url.href) throw new Error('Server configuration changed.')
      const headers = Object.fromEntries(Object.entries(config.headers ?? {}).filter(([name]) => name.toLowerCase() !== 'authorization'))
      return { ...config, headers: { ...headers, Authorization: bearer(target) } }
    }
    const editor = this.ctx.get('configEditor')
    // A direct mcp-client row needs template expansion switched on; the MCP
    // manager always expands and its server entries have no such field.
    if (target.found.via === 'entry') await editor.edit(target.row, config => ({ ...configure(config), expandTemplates: true }))
    else await editor.edit(target.row, current => {
      if (!current?.servers?.[target.name]) throw new Error('Server was removed.')
      return { ...current, servers: { ...current.servers, [target.name]: configure(current.servers[target.name]) } }
    })
  }

  /** Refresh saved grants only while this server is still bound to our own ref. */
  async tick() {
    if (this.disposed) return
    this.expire()
    const names = this.control.runtime?.serverNames?.() ?? []
    for (const name of names) {
      let target, grant
      try {
        target = await this.target(name)
        if (target.note || authorizationHeader(target.config) !== bearer(target)) continue
        const record = await this.credentials().readRecord(recordKey(target))
        grant = record?.kind === 'grant' ? record.payload : undefined
      } catch { continue } // One unreadable server must not stop the others' refresh.
      if (grant?.version !== 1 || grant.endpoint !== target.url.href) continue
      // Checked after the awaits: a login may have started or finished meanwhile.
      if ([...this.flows.values()].some(flow => flow.target.name === name) || this.exchanging.has(name) || this.refreshing.has(name)) continue
      this.refreshing.add(name)
      try {
        await this.publish(target)
        if (grant.tokens?.refresh_token && Number.isFinite(grant.expiresAt) && grant.expiresAt <= this.now() + 60_000) await this.refresh(target)
      } catch { this.states.set(name, { phase: 'failed' }) }
      finally { this.refreshing.delete(name) }
    }
  }

  async refresh(target) {
    const sdk = await this.sdk()
    if (!sdk?.refreshAuthorization) return
    const record = await this.credentials().modifyRecord(recordKey(target), async current => {
      const grant = current?.kind === 'grant' ? structuredClone(current.payload) : undefined
      if (!grant?.tokens?.refresh_token || grant.expiresAt > this.now() + 60_000 || this.disposed) return undefined
      const flow = { target, grant, redirectUrl: grant.redirectUrl }
      const provider = this.provider(flow)
      const tokens = await sdk.refreshAuthorization(target.url.href, {
        metadata: grant.discovery?.authorizationServerMetadata, clientInformation: grant.clientInformation,
        refreshToken: grant.tokens.refresh_token, ...(grant.resource ? { resource: grant.resource } : {}), fetchFn: this.scopedFetch(target),
      })
      await provider.saveTokens({ ...tokens, ...(grant.tokens.issuer ? { issuer: grant.tokens.issuer } : {}) })
      if (this.disposed) return undefined
      return { kind: 'grant', payload: JSON.parse(JSON.stringify(flow.grant)) }
    })
    if (!this.disposed && record?.payload?.tokens?.access_token) await this.publish(target)
  }

  async publish(target) {
    // Record rotation and ref publication are separate service operations. Check
    // after publishing and reconcile a concurrent writer rather than leaving a
    // stale access token in the MCP ref; the periodic tick repairs interrupted writes.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (this.disposed) throw new Error('Login was cancelled.')
      const latest = await this.credentials().readRecord(recordKey(target))
      const value = latest?.payload?.tokens?.access_token
      if (typeof value !== 'string' || !value) throw new Error('No saved OAuth grant.')
      const current = await this.credentials().resolve?.(tokenRef(target))
      if (current?.value !== value) await this.credentials().set(tokenRef(target), value)
      const checked = await this.credentials().readRecord(recordKey(target))
      if (checked?.payload?.tokens?.access_token === value) return
    }
    throw new Error('The OAuth credential is still rotating. Retry shortly.')
  }
}
