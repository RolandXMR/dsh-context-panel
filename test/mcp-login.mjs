// Focused MCP OAuth/Login regressions against fakes; no network or profile writes.
// Run: node test/mcp-login.mjs
import assert from 'node:assert/strict'
import { McpLogin } from '../lib/tools/mcp-login.js'

let passed = 0
const test = async (name, fn) => {
  try { await fn(); passed += 1 } catch (error) { console.error(`FAIL ${name}`); throw error }
}

const ORIGIN = 'http://127.0.0.1:56376'
const CALLBACK = '/context-panel/oauth/callback'
const ENDPOINT = 'https://mcp.example/mcp'
const ACCESS = 'oauth-secret-access'
const REFRESH = 'oauth-secret-refresh'
const VERIFIER = 'private-code-verifier'
const METADATA = {
  issuer: 'https://login.example',
  authorization_endpoint: 'https://login.example/authorize',
  token_endpoint: 'https://login.example/token',
  registration_endpoint: 'https://login.example/register',
  response_types_supported: ['code'],
  code_challenge_methods_supported: ['S256'],
}

function fixture({ discovery = true, credentials = true, editor = true, transport = 'streamable-http', now = 1_000,
  url = ENDPOINT, fetch: fetchMock, lookup: lookupMock, manager = false } = {}) {
  const calls = []
  const routes = new Map()
  const effects = []
  const records = new Map()
  const references = new Map()
  let clock = now
  const config = {
    serverName: 'notion', transport, url,
    headers: { 'X-Existing': 'keep-header' },
    reconnect: { enabled: true, maxAttempts: 7 },
    ...(transport === 'stdio' ? { command: 'fake-command', args: ['--keep'], env: {} } : {}),
  }
  const entry = {
    id: 'include/panel-mcp-notion', disabled: false,
    options: { name: '@deepseek-ai/dsh-mcp-client', config: structuredClone(config) },
    fiber: { state: 2, config: structuredClone(config) },
  }
  // The same server defined in the MCP manager's settings instead of its own entry.
  const { serverName: _name, ...managed } = config
  const managerRow = { id: 'mcp', disabled: false,
    options: { name: '@deepseek-ai/dsh-mcp-manager', config: { servers: { notion: structuredClone(managed) } } },
    fiber: { state: 2, config: { servers: { notion: structuredClone(managed) } } } }
  const services = {
    credentials: credentials ? {
      async readRecord(key) { return records.get(String(key)) },
      async modifyRecord(key, change) {
        const next = await change(records.get(String(key)))
        if (next !== undefined) records.set(String(key), structuredClone(next))
        calls.push(['record', String(key)])
        return next
      },
      async set(ref, value) { references.set(String(ref), value); calls.push(['credential', String(ref)]) },
    } : undefined,
    configEditor: editor ? {
      entries: () => [entry],
      async edit(row, change) {
        const next = await change(structuredClone(row.options.config), {})
        row.options.config = structuredClone(next)
        row.fiber.config = structuredClone(next)
        calls.push(['edit', row.id])
        return next
      },
    } : undefined,
    webServer: {
      protocol: 'http:', host: '127.0.0.1', port: 56376,
      getOrigin: () => ORIGIN,
      register(route) {
        assert.equal(routes.has(route.path), false, 'callback route must not be registered twice')
        routes.set(route.path, route)
        return () => { routes.delete(route.path); calls.push(['dispose-route', route.path]) }
      },
    },
  }
  const ctx = {
    ...services,
    get: name => services[name],
    logger: { warn() {}, debug() {}, info() {} },
    inject: (_names, callback) => callback(ctx),
    effect: create => { effects.push(create()) },
    on: () => () => {},
  }
  const control = {
    locate: name => name !== 'notion' ? undefined
      : manager ? { via: 'manager', settings: managerRow.options.config.servers.notion } : { via: 'entry', entry },
    pluginRows: async () => new Map([[entry.id, { entryId: entry.id }]]),
    managerEntry: () => manager ? managerRow : undefined,
    async run(name, action) { calls.push(['restart', name, action]); return { ok: true } },
  }
  const sdk = {
    async discoverOAuthServerInfo(...args) {
      calls.push(['discover'])
      if (!discovery) return undefined
      return {
        ...METADATA,
        authorizationServerUrl: new URL(METADATA.issuer),
        authorizationServerMetadata: METADATA,
        resourceMetadata: { resource: ENDPOINT, authorization_servers: [METADATA.issuer] },
      }
    },
    async auth(provider, options) {
      if (options.authorizationCode === undefined) {
        calls.push(['auth-start'])
        const state = await provider.state()
        assert.equal(typeof state, 'string')
        assert.ok(state.length >= 16, 'OAuth state must not be a predictable server name')
        await provider.saveCodeVerifier(VERIFIER)
        const url = new URL(METADATA.authorization_endpoint)
        url.searchParams.set('state', state)
        url.searchParams.set('code_challenge', 'mock-s256-challenge')
        url.searchParams.set('code_challenge_method', 'S256')
        url.searchParams.set('redirect_uri', String(provider.redirectUrl))
        await provider.redirectToAuthorization(url)
        return 'REDIRECT'
      }
      calls.push(['auth-callback', options.authorizationCode])
      assert.equal(await provider.codeVerifier(), VERIFIER, 'callback must use the matching flow PKCE verifier')
      await provider.saveTokens({ access_token: ACCESS, refresh_token: REFRESH, token_type: 'Bearer', expires_in: 3600 })
      return 'AUTHORIZED'
    },
    async refreshAuthorization() { throw new Error('unexpected refresh in callback test') },
  }
  const login = new McpLogin(ctx, control, {
    sdk: async () => sdk,
    fetch: async (...args) => {
      calls.push(['fetch'])
      return fetchMock ? fetchMock(...args) : new Response(null, { status: 401, headers: { 'www-authenticate': 'Bearer' } })
    },
    lookup: async (...args) => {
      calls.push(['lookup', args[0]])
      return lookupMock ? lookupMock(...args) : [{ address: '93.184.216.34', family: 4 }]
    },
    now: () => clock,
  })
  const servers = () => [{ name: 'notion', via: 'entry', transport, status: { state: 'failed' }, control: { enabled: true } }]
  const unload = async () => { for (const dispose of effects.splice(0).reverse()) await dispose?.() }
  return { login, calls, routes, records, references, entry, managerRow, services, control, sdk, servers, unload, setNow: value => { clock = value } }
}

function callbackRequest(state, { method = 'GET', host = '127.0.0.1:56376', extra = '', code = 'valid-code' } = {}) {
  // Both installed Fetch bridges use a placeholder origin; Host remains real.
  return new Request(`http://dsh.internal${CALLBACK}?state=${encodeURIComponent(state)}&code=${encodeURIComponent(code)}${extra}`, {
    method, headers: { host, 'sec-fetch-site': 'cross-site' },
  })
}

async function startFlow(f) {
  const rows = f.servers()
  await f.login.annotate(rows)
  assert.equal(rows[0].auth.available, true)
  const result = await f.login.start('notion')
  const url = new URL(result.url)
  assert.equal(url.origin, METADATA.issuer)
  const state = url.searchParams.get('state')
  assert.ok(state)
  assert.equal(url.searchParams.get('redirect_uri'), `${ORIGIN}${CALLBACK}`, 'never use dsh.internal as the callback origin')
  return state
}

const exchanged = f => f.calls.filter(call => call[0] === 'auth-callback').length
const written = f => f.calls.filter(call => ['record', 'credential', 'edit', 'restart'].includes(call[0])).length

await test('Login discovers capability, persists only credential references, and restarts owner', async () => {
  const f = fixture()
  try {
    const state = await startFlow(f)
    const response = await f.login.callback(callbackRequest(state))
    assert.ok(response.status >= 200 && response.status < 400)
    assert.equal(exchanged(f), 1)
    assert.ok([...f.records.values()].some(record => JSON.stringify(record).includes(REFRESH)), 'refresh grant stays in credential records')
    assert.ok([...f.references.values()].includes(ACCESS), 'MCP bearer token uses the credential service')
    assert.equal(f.entry.options.config.headers['X-Existing'], 'keep-header')
    assert.deepEqual(f.entry.options.config.reconnect, { enabled: true, maxAttempts: 7 })
    assert.equal(f.entry.options.config.url, ENDPOINT)
    assert.match(f.entry.options.config.headers.Authorization, /^Bearer \$\{credential:[A-Za-z_][A-Za-z0-9_]*\}$/u)
    assert.equal(f.entry.options.config.expandTemplates, true)
    assert.equal(JSON.stringify(f.entry.options.config).includes(ACCESS), false)
    assert.ok(f.calls.some(call => call[0] === 'restart' && call[1] === 'notion' && call[2] === 'restart'))
    const rows = f.servers()
    await f.login.annotate(rows)
    const publicState = JSON.stringify(rows)
    for (const secret of [ACCESS, REFRESH, VERIFIER]) assert.equal(publicState.includes(secret), false)
    const body = await response.text()
    for (const secret of [ACCESS, REFRESH, VERIFIER, 'valid-code']) assert.equal(body.includes(secret), false)
  } finally { await f.unload() }
})

await test('callback refuses invalid state, HEAD, wrong Host and duplicate query parameters without consuming valid flow', async () => {
  const f = fixture()
  try {
    const state = await startFlow(f)
    const before = written(f)
    for (const request of [
      callbackRequest('unknown-state'),
      callbackRequest(state, { method: 'HEAD' }),
      callbackRequest(state, { host: 'attacker.example' }),
      callbackRequest(state, { extra: `&iss=${encodeURIComponent('https://attacker.example')}` }),
      callbackRequest(state, { extra: '&state=another-state' }),
      callbackRequest(state, { extra: '&code=another-code' }),
    ]) {
      const response = await f.login.callback(request)
      assert.ok(response.status >= 400 && response.status < 500)
      assert.equal(exchanged(f), 0)
      assert.equal(written(f), before)
    }
    assert.ok((await f.login.callback(callbackRequest(state))).status < 400, 'invalid requests cannot destroy the legitimate pending flow')
    assert.equal(exchanged(f), 1)
    const committed = written(f)
    const replay = await f.login.callback(callbackRequest(state))
    assert.ok(replay.status >= 400 && replay.status < 500)
    assert.equal(exchanged(f), 1, 'state is one-use')
    assert.equal(written(f), committed)
  } finally { await f.unload() }
})

await test('concurrent callbacks exchange and commit a pending state only once', async () => {
  const f = fixture()
  try {
    const state = await startFlow(f)
    const results = await Promise.all([
      f.login.callback(callbackRequest(state)),
      f.login.callback(callbackRequest(state)),
    ])
    assert.equal(results.filter(response => response.status < 400).length, 1)
    assert.equal(results.filter(response => response.status >= 400).length, 1)
    assert.equal(exchanged(f), 1)
    for (const operation of ['record', 'credential', 'edit', 'restart']) {
      assert.equal(f.calls.filter(call => call[0] === operation).length, 1, operation)
    }
  } finally { await f.unload() }
})

await test('expired OAuth state does not exchange or save credentials', async () => {
  const f = fixture()
  try {
    const state = await startFlow(f)
    const before = written(f)
    f.setNow(1_000 + 24 * 60 * 60 * 1_000)
    const response = await f.login.callback(callbackRequest(state))
    assert.ok(response.status >= 400 && response.status < 500)
    assert.equal(exchanged(f), 0)
    assert.equal(written(f), before)
  } finally { await f.unload() }
})

await test('Login is unavailable without OAuth, credentials, editable config, or HTTP transport', async () => {
  for (const options of [{ discovery: false }, { credentials: false }, { editor: false }, { transport: 'stdio' }]) {
    const f = fixture(options)
    try {
      const rows = f.servers()
      await f.login.annotate(rows)
      assert.equal(rows[0].auth.available, false, JSON.stringify(options))
      await assert.rejects(f.login.start('notion'))
      assert.equal(f.calls.some(call => call[0] === 'auth-start'), false)
      assert.equal(written(f), 0)
    } finally { await f.unload() }
  }
})

await test('OAuth callback uses one exact route on existing server and disposes it', async () => {
  const f = fixture()
  try {
    await f.login.annotate(f.servers())
    const route = f.routes.get(CALLBACK)
    assert.ok(route, 'callback must be reachable on the existing Host WebServer')
    assert.equal(route.kind, 'exact')
    assert.equal(route.path.startsWith('/api/'), false, 'external callback must not require the strict /api browser cookie')
    assert.equal(f.routes.size, 1, 'no fallback or replacement GUI route')
  } finally { await f.unload() }
  assert.equal(f.routes.size, 0)
})

await test('metadata endpoints resolving to private addresses never reach fetch', async () => {
  for (const url of ['https://metadata.example/token', 'https://mcp.example:8443/token']) {
    const f = fixture({ lookup: async () => [{ address: '127.0.0.1', family: 4 }] })
    try {
      const target = await f.login.target('notion')
      await assert.rejects(f.login.scopedFetch(target)(url), /Unsafe OAuth endpoint/u)
      assert.equal(f.calls.filter(call => call[0] === 'lookup').length, 1)
      assert.equal(f.calls.some(call => call[0] === 'fetch'), false, 'reject before requesting the private address')
    } finally { await f.unload() }
  }
})

await test('HTTP 200 OAuth error documents are sanitized before reaching the SDK', async () => {
  const echo = `${ACCESS} ${REFRESH} ${VERIFIER} valid-code`
  const f = fixture({ fetch: async () => Response.json({
    error: 'invalid_grant', error_description: echo, access_token: ACCESS, refresh_token: REFRESH,
  }, { status: 200 }) })
  try {
    const target = await f.login.target('notion')
    const response = await f.login.scopedFetch(target)('https://login.example/token', {
      method: 'POST', body: new URLSearchParams({ code: 'valid-code', code_verifier: VERIFIER }),
    })
    assert.equal(response.status, 200)
    const body = await response.text()
    assert.deepEqual(JSON.parse(body), { error: 'server_error', error_description: 'The OAuth server rejected the request.' })
    for (const secret of [ACCESS, REFRESH, VERIFIER, 'valid-code']) assert.equal(body.includes(secret), false)
    assert.equal(f.calls.filter(call => call[0] === 'fetch').length, 1)
    assert.equal(written(f), 0)
  } finally { await f.unload() }
})

await test('normalized raw endpoint URL binds without rewriting unrelated configuration', async () => {
  const rawUrl = 'https://MCP.EXAMPLE/mcp'
  const f = fixture({ url: rawUrl })
  try {
    const state = await startFlow(f)
    const response = await f.login.callback(callbackRequest(state))
    assert.ok(response.status >= 200 && response.status < 400)
    assert.equal(f.entry.options.config.url, rawUrl)
    assert.equal(f.entry.options.config.headers['X-Existing'], 'keep-header')
    assert.match(f.entry.options.config.headers.Authorization, /^Bearer \$\{credential:[A-Za-z_][A-Za-z0-9_]*\}$/u)
    assert.equal(f.calls.filter(call => call[0] === 'restart').length, 1)
  } finally { await f.unload() }
})

await test('editor and token exchange failures produce generic callbacks and never restart', async () => {
  const echo = `${ACCESS} ${REFRESH} ${VERIFIER} valid-code`
  for (const failure of ['editor', 'exchange']) {
    const f = fixture()
    try {
      const state = await startFlow(f)
      const originalConfig = structuredClone(f.entry.options.config)
      if (failure === 'editor') f.services.configEditor.edit = async () => { throw new Error(echo) }
      else f.sdk.auth = async () => { throw new Error(echo) }
      const response = await f.login.callback(callbackRequest(state))
      assert.ok(response.status >= 400 && response.status < 500)
      const body = await response.text()
      assert.match(body, /Login or saving the server configuration failed/u)
      for (const secret of [ACCESS, REFRESH, VERIFIER, 'valid-code']) assert.equal(body.includes(secret), false)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      assert.equal(f.calls.some(call => call[0] === 'restart'), false)
      assert.deepEqual(f.entry.options.config, originalConfig)
      if (failure === 'exchange') assert.equal(written(f), 0)
    } finally { await f.unload() }
  }
})

await test('unsupported DPoP tokens fail without publishing credentials or restarting', async () => {
  const f = fixture()
  try {
    const state = await startFlow(f)
    f.sdk.auth = async provider => {
      await provider.saveTokens({ access_token: ACCESS, refresh_token: REFRESH, token_type: 'DPoP' })
      return 'AUTHORIZED'
    }
    const response = await f.login.callback(callbackRequest(state))
    assert.ok(response.status >= 400 && response.status < 500)
    const body = await response.text()
    for (const secret of [ACCESS, REFRESH, VERIFIER, 'valid-code']) assert.equal(body.includes(secret), false)
    assert.equal(written(f), 0)
    assert.equal(f.records.size, 0)
    assert.equal(f.references.size, 0)
    assert.equal(f.entry.options.config.headers.Authorization, undefined)
  } finally { await f.unload() }
})

await test('a superseded Login does not mark the newer pending flow failed', async () => {
  const f = fixture()
  try {
    const auth = f.sdk.auth
    let release, held = false
    const gate = new Promise(resolve => { release = resolve })
    f.sdk.auth = async (provider, options) => {
      if (!held) { held = true; await gate }
      return auth(provider, options)
    }
    const older = f.login.start('notion')
    while (!held) await new Promise(resolve => setImmediate(resolve))
    const newer = await f.login.start('notion')
    release()
    await assert.rejects(older)
    const rows = f.servers()
    await f.login.annotate(rows)
    assert.equal(rows[0].auth.phase, 'pending')
    const response = await f.login.callback(callbackRequest(new URL(newer.url).searchParams.get('state')))
    assert.ok(response.status < 400, 'the newer flow stays usable')
  } finally { await f.unload() }
})

await test('a restart failure after a saved login is not reported as a failed login', async () => {
  const f = fixture()
  try {
    const state = await startFlow(f)
    f.control.run = async () => { throw new Error('plugin is not running') }
    const response = await f.login.callback(callbackRequest(state))
    assert.equal(response.status, 200)
    assert.match(await response.text(), /Authorization is saved\. Use Restart/u)
    assert.ok([...f.references.values()].includes(ACCESS))
    const rows = f.servers()
    await f.login.annotate(rows)
    assert.equal(rows[0].auth.phase, 'success')
  } finally { await f.unload() }
})

await test('a transient discovery failure is retried soon instead of hiding Login for minutes', async () => {
  const f = fixture()
  try {
    const discover = f.sdk.discoverOAuthServerInfo
    f.sdk.discoverOAuthServerInfo = async () => { throw new Error('offline') }
    const check = async at => { f.setNow(at); const rows = f.servers(); await f.login.annotate(rows); return rows[0].auth }
    assert.equal((await check(1_000)).note, 'network')
    f.sdk.discoverOAuthServerInfo = discover
    assert.equal((await check(11_000)).note, 'network', 'failures are still cached briefly')
    assert.equal((await check(32_000)).available, true)
  } finally { await f.unload() }
})

await test('an inexpressible WebServer origin reports no callback instead of throwing', async () => {
  const f = fixture()
  try {
    f.services.webServer.getOrigin = () => { throw new Error('bind address carries an interface zone id') }
    const rows = f.servers()
    await f.login.annotate(rows)
    assert.equal(rows[0].auth.note, 'no-callback')
    await assert.rejects(f.login.start('notion'), /no-callback/u)
  } finally { await f.unload() }
})

await test('MCP-manager servers bind the credential header without client-only fields', async () => {
  const f = fixture({ manager: true })
  try {
    const state = await startFlow(f)
    const response = await f.login.callback(callbackRequest(state))
    assert.ok(response.status >= 200 && response.status < 400)
    const saved = f.managerRow.options.config.servers.notion
    assert.match(saved.headers.Authorization, /^Bearer \$\{credential:DCP_MCP_[0-9A-F]+\}$/u)
    assert.equal(saved.headers['X-Existing'], 'keep-header')
    assert.equal('expandTemplates' in saved, false, 'the manager expands templates itself and has no such field')
    assert.equal(JSON.stringify(saved).includes(ACCESS), false)
  } finally { await f.unload() }
})

console.log(`ok - ${passed} MCP Login regression tests passed`)
