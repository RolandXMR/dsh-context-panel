// Integration with the installation's real SDK, using only an ephemeral local test server.
// Run through the installed Electron runtime with DSH_INSTALL_DIR set.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { McpLogin } from '../lib/tools/mcp-login.js'

if (!process.env.DSH_INSTALL_DIR) throw new Error('This integration check needs the installed DSH runtime.')
const require = createRequire(`${process.env.DSH_INSTALL_DIR}/package.json`)
const sdk = await import(pathToFileURL(require.resolve('@modelcontextprotocol/client')).href)
let origin, authorization, registration, exchanges = 0, refreshes = 0, clock = Date.now()
const server = createServer(async (req, res) => {
  const json = (body, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
  const url = new URL(req.url, origin)
  if (url.pathname === '/.well-known/oauth-protected-resource/mcp') return json({ resource: `${origin}/mcp`, authorization_servers: [origin], scopes_supported: ['default'] })
  if (url.pathname === '/.well-known/oauth-authorization-server') return json({ issuer: origin,
    authorization_endpoint: `${origin}/authorize`, token_endpoint: `${origin}/token`, registration_endpoint: `${origin}/register`,
    response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], scopes_supported: ['default', 'offline_access'] })
  let body = ''
  for await (const chunk of req) body += chunk
  if (url.pathname === '/register') {
    registration = JSON.parse(body)
    return json({ ...registration, client_id: 'integration-client' }, 201)
  }
  if (url.pathname === '/token') {
    const params = new URLSearchParams(body)
    assert.equal(params.get('client_id'), 'integration-client')
    assert.equal(params.get('resource'), `${origin}/mcp`, 'resource audience must survive refresh')
    if (params.get('grant_type') === 'authorization_code') {
      exchanges++
      assert.equal(params.get('code'), 'integration-code')
      assert.equal(params.get('redirect_uri'), registration.redirect_uris[0])
      const challenge = createHash('sha256').update(params.get('code_verifier')).digest('base64url')
      assert.equal(challenge, authorization.searchParams.get('code_challenge'), 'real SDK PKCE round trip')
      return json({ token_type: 'Bearer', access_token: 'integration-access', refresh_token: 'integration-refresh', expires_in: 2 })
    }
    refreshes++
    assert.equal(params.get('grant_type'), 'refresh_token')
    assert.equal(params.get('refresh_token'), 'integration-refresh')
    return json({ token_type: 'Bearer', access_token: 'integration-access-rotated', expires_in: 3600 })
  }
  return json({ error: 'not_found' }, 404)
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
origin = `http://127.0.0.1:${server.address().port}`
const records = new Map(), refs = new Map(), effects = [], routes = []
const entry = { id: 'test/mcp-demo', disabled: false, options: { id: 'mcp-demo', config: {
  serverName: 'demo', transport: 'streamable-http', url: `${origin}/mcp`,
  headers: { 'X-Other': 'preserved' }, toolCallTimeoutMs: 12_345,
} }, fiber: { state: 2 } }
const credentials = {
  async readRecord(key) { return records.get(key) },
  async modifyRecord(key, mutate) { const next = await mutate(records.get(key)); if (next !== undefined) records.set(key, structuredClone(next)); return records.get(key) },
  async set(ref, value) { refs.set(ref, value) },
}
const services = { credentials,
  webServer: { getOrigin: () => origin, register: route => { routes.push(route); return () => {} } },
  configEditor: { async edit(row, mutate) { row.options.config = await mutate(structuredClone(row.options.config)) } },
}
const ctx = { get: name => services[name], inject: (deps, run) => run({ webServer: services.webServer, effect: fn => effects.push(fn()) }), effect: fn => effects.push(fn()) }
let restarts = 0
const control = { runtime: { serverNames: () => ['demo'] }, locate: name => name === 'demo' ? { via: 'entry', entry } : undefined,
  pluginRows: async () => new Map([[entry.id, {}]]), run: async () => { restarts++ }, managerEntry: () => undefined }
const login = new McpLogin(ctx, control, { sdk: async () => sdk, now: () => clock })
try {
  const state = [{ name: 'demo' }]
  await login.annotate(state)
  assert.equal(state[0].auth.available, true, 'real SDK discovers supported OAuth')
  const started = await login.start('demo')
  authorization = new URL(started.url)
  assert.equal(authorization.origin, origin)
  assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256')
  assert.ok(authorization.searchParams.get('scope').includes('offline_access'))
  const callback = new Request(`http://dsh.internal/context-panel/oauth/callback?code=integration-code&state=${authorization.searchParams.get('state')}`, { headers: { host: new URL(origin).host } })
  const result = await login.callback(callback)
  assert.equal(result.status, 200, await result.clone().text())
  assert.equal(exchanges, 1)
  assert.equal(restarts, 1)
  assert.equal(entry.options.config.headers['X-Other'], 'preserved')
  assert.equal(entry.options.config.toolCallTimeoutMs, 12_345)
  assert.match(entry.options.config.headers.Authorization, /^Bearer \$\{credential:DCP_MCP_/)
  assert.deepEqual([...refs.values()], ['integration-access'])
  assert.equal([...records.values()][0].payload.resource, `${origin}/mcp`)
  clock += 3000
  await login.tick()
  assert.equal(refreshes, 1)
  assert.deepEqual([...refs.values()], ['integration-access-rotated'])
  assert.equal([...records.values()][0].payload.tokens.refresh_token, 'integration-refresh')
  assert.equal([...records.values()][0].payload.tokens.issuer, origin)
  console.log('ok - real SDK discovery, registration, PKCE callback, credential publication and refresh')
} finally {
  login.dispose()
  for (const dispose of effects) if (typeof dispose === 'function') dispose()
  server.closeAllConnections()
  await new Promise(resolve => server.close(resolve))
}
