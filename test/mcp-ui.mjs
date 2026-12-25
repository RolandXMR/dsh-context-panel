// Exercise the real client component/handlers with lightweight React/browser stubs.
// No preview page, GUI replacement, network or account authorization.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const seam = "    return {\n      inject: ['slots', 'locale'],"
assert.equal(source.split(seam).length, 2)
const events = [], actions = [], requests = []
let throwOnOpen = false, apiFailure = false, cursor = 0
const state = []
const data = { servers: [], total: { tokens: 0 } }
const context = {
  console, URL, setTimeout, clearTimeout,
  fakeUseRoute: () => ({ data, error: null, loading: false, reload: () => events.push('reload') }),
  window: {
    open: (url, target, features) => {
      events.push({ open: url, target, features })
      if (throwOnOpen) throw new Error('Opening is unavailable')
      return null // Desktop (or noopener) returns null even when the browser opens.
    },
    __ModuleLoader__: { load: module => module.factory(name => {
      if (name === 'react') return {
        createElement: (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat(Infinity).filter(child => child !== null) }),
        useState: initial => {
          const index = cursor++
          if (!(index in state)) state[index] = initial
          return [state[index], next => { state[index] = typeof next === 'function' ? next(state[index]) : next }]
         }, useEffect: () => {}, useMemo: fn => fn(), useCallback: fn => fn, useRef: initial => ({ current: initial }),
      }
      if (name === 'react-dom') return { createPortal: node => node }
      throw new Error(`Unexpected client dependency: ${name}`)
    }) },
  },
  fetch: async (url, options) => {
    events.push('fetch')
    requests.push({ url, body: JSON.parse(options.body) })
    return { status: 200, json: async () => apiFailure ? { ok: false, error: { message: 'Generic failure' } }
      : { ok: true, value: url.endsWith('mcp/login') ? { url: 'https://login.example/authorize?state=fake-state' } : { ok: true } } }
  },
}
vm.runInNewContext(source.replace(seam, "    useRoute = globalThis.fakeUseRoute\n    globalThis.clientTest = { McpServerCard, McpView, catalogOf, DICT }\n" + seam), context)
const { McpServerCard, McpView, catalogOf, DICT } = context.clientTest
const t = (key, params = {}) => (DICT.en[key] ?? key).replace(/\{([^}]+)\}/gu, (_, name) => String(params[name] ?? `{${name}}`))
const nodes = node => node && typeof node === 'object' ? [node, ...(node.children ?? []).flatMap(nodes)] : []
const text = node => typeof node === 'string' ? node : (node?.children ?? []).map(text).join('')
const buttons = tree => nodes(tree).filter(node => node.type === 'button')
const server = { name: 'notion', status: { state: 'failed', lastError: 'HTTP 401 invalid_token' },
  tools: [], tokens: 0, control: { enabled: true, connect: true, toggle: false }, auth: { available: true, phase: 'idle' } }
const card = auth => McpServerCard({ server: { ...server, auth }, t, open: true, onAction: (name, action) => actions.push([name, action]), onToggle() {} })
const shown = buttons(card(server.auth))
assert.ok(shown.some(button => text(button) === 'Login'))
assert.ok(shown.some(button => text(button) === 'Restart'))
assert.equal(shown.some(button => ['Connect', 'Reconnect', 'Retry now'].includes(text(button))), false)
shown.find(button => text(button) === 'Login').props.onClick()
shown.find(button => text(button) === 'Restart').props.onClick()
assert.deepEqual(actions, [['notion', 'login'], ['notion', 'restart']])
assert.equal(buttons(card({ available: false, note: 'no-oauth', phase: 'idle' })).some(button => text(button) === 'Login'), false)
assert.equal(buttons(card({ available: true, phase: 'pending' })).find(button => text(button) === 'Login').props.disabled, false, 'a fresh login can replace an abandoned flow')
assert.ok(nodes(card(server.auth)).some(node => text(node).includes('Restart reuses the same credential')))

const catalogCard = McpServerCard({
  server: { ...server, status: { state: 'connected', toolCount: 3 }, tools: [{ name: 'mcp__notion__search', raw: 'search', tokens: 9 }], tokens: 9 },
  t, open: true, catalog: { names: ['search', 'fetch', 'create-page'], truncated: false }, onAction() {}, onToggle() {},
})
assert.ok(text(catalogCard).includes('3 tools · 1 loaded'))
assert.equal(text(catalogCard).includes('On/off is saved in your profile'), false)
assert.ok(text(catalogCard).includes('fetchon demand'))
assert.ok(text(catalogCard).includes('create-pageon demand'))
assert.deepEqual(catalogOf({ notion: { connectedAt: 10, names: ['search'] } }, { name: 'notion', status: { state: 'connected', connectedAt: 10 } }).names, ['search'])
assert.equal(catalogOf({ notion: { connectedAt: 10, names: ['search'] } }, { name: 'notion', status: { state: 'connected', connectedAt: 11 } }), undefined, 'a catalog from an older connection is not shown after reconnect')

const view = () => {
  data.servers = [server]
  cursor = 0
  const tree = McpView({ t })
  return nodes(tree).find(node => node.type === McpServerCard).props
}
const flush = () => new Promise(resolve => setImmediate(resolve))
let props = view()
props.onAction('notion', 'login')
await flush()
assert.equal(requests.length, 1, 'a null window handle must not prevent login initiation')
assert.equal(events[0], 'fetch', 'prepare the real authorization URL before opening')
assert.equal(requests.at(-1).url, 'api/context-panel/mcp/login')
assert.deepEqual(requests.at(-1).body, { name: 'notion' })
const opened = events.find(event => event?.open)
assert.equal(opened.open, 'https://login.example/authorize?state=fake-state')
assert.equal(opened.features, 'noopener,noreferrer')
assert.equal(events.some(event => event?.open === 'about:blank'), false)
props = view()
assert.equal(props.failure, undefined, 'Desktop null/noopener is not a blocked-popup error')
assert.equal(props.loginUrl, opened.open)
let fallback = nodes(McpServerCard(props)).find(node => node.type === 'a')
assert.equal(text(fallback), 'Open login page')
assert.equal(fallback.props.href, opened.open)
assert.equal(fallback.props.target, '_blank')
assert.equal(fallback.props.rel, 'noopener noreferrer')
throwOnOpen = true
props.onAction('notion', 'login')
await flush()
props = view()
assert.equal(props.failure, undefined, 'when automatic opening throws, keep a usable link')
assert.equal(props.loginUrl, opened.open)
props.onAction('notion', 'restart')
await flush()
assert.deepEqual(requests.at(-1).body, { name: 'notion', action: 'restart' })
apiFailure = true
const opens = events.filter(event => event?.open).length
props.onAction('notion', 'login')
await flush()
props = view()
assert.equal(props.failure, 'Generic failure')
assert.equal(props.loginUrl, undefined, 'failed initiation removes a stale authorization link')
assert.equal(events.filter(event => event?.open).length, opens, 'failed initiation must not open any page')
console.log('ok - real client Login/Restart rendering, Desktop null handles and explicit login-link fallback')
