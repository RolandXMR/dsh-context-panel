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
         }, useEffect: fn => { if (Array.isArray(context.__effects)) context.__effects.push(fn) }, useMemo: fn => fn(), useCallback: fn => fn, useRef: initial => ({ current: initial }),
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
vm.runInNewContext(source.replace(seam, "    useRoute = globalThis.fakeUseRoute\n    globalThis.clientTest = { McpServerCard, McpView, catalogOf, mcpToolsOf, DICT }\n" + seam), context)
const { McpServerCard, McpView, catalogOf, mcpToolsOf, DICT } = context.clientTest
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
assert.ok(text(catalogCard).includes('On demand · 3 tools · 1 loaded'))
assert.ok(text(catalogCard).includes('Tools'))
assert.equal(nodes(catalogCard).filter(node => node.props?.className === 'dcp-mcp-tool-list').length, 1, 'tools are rendered as one list')
assert.equal(text(catalogCard).split('On Demand').length - 1, 3, 'every on-demand tool carries the same tag')
assert.equal(text(catalogCard).includes('Overview'), false, 'the card omits the overview grid')
assert.equal(text(catalogCard).includes('Set up in'), false, 'connection setup facts stay out of the expanded card')
assert.equal(text(catalogCard).split('fetch').length - 1, 1, 'each contained tool is listed once')
const loaderCard = McpServerCard({
  server: {
    ...server,
    name: 'excalidraw',
    toolLoading: 'on-demand',
    status: { state: 'connected', toolCount: 3 },
    tools: [
      { name: 'mcp__excalidraw__load_tools', raw: 'load_tools', description: 'Add Excalidraw tools.', tokens: 40 },
      { name: 'mcp__excalidraw__draw', raw: 'draw', description: 'Draw a shape.', tokens: 20 },
    ],
    tokens: 60,
  },
  t, open: true, catalog: { names: ['draw', 'export', 'snapshot'], truncated: false }, onAction() {}, onToggle() {},
})
const loaderLists = nodes(loaderCard).filter(node => node.props?.className === 'dcp-mcp-tool-list')
assert.equal(loaderLists.length, 1, 'loader and contained tools share one list')
const loaderTags = nodes(loaderCard).filter(node => node.props?.className === 'dcp-tag').map(text)
assert.equal(loaderTags.filter(value => value === 'In Context').length, 1, 'only the loader is tagged In Context')
assert.equal(loaderTags.filter(value => value === 'On Demand').length, 3, 'loaded and unloaded server tools are On Demand')
assert.ok(text(loaderLists[0]).includes('load_tools') && text(loaderLists[0]).includes('draw') && text(loaderLists[0]).includes('export'), 'every tool is rendered in the same list')
assert.equal(text(loaderCard).includes('Add Excalidraw tools.'), false, 'the generated loader description is hidden')
assert.equal(text(loaderCard).split('export').length - 1, 1, 'an unloaded tool is listed once')
const unprobed = McpServerCard({
  server: {
    ...server, name: 'rawsrv', via: 'entry', toolLoading: 'on-demand', status: { state: 'connected', toolCount: 4 }, tokens: 40,
    tools: [{ name: 'mcp__rawsrv__load_tools', raw: 'load_tools', description: 'Load tools.', tokens: 40 }],
  },
  t, open: true, onAction() {}, onToggle() {},
})
assert.ok(text(unprobed).includes('Tool names are unavailable outside the MCP manager'), 'a direct entry outside the manager explains missing catalog names')
assert.equal(text(catalogCard).includes('injected into every request'), false, 'the card no longer synthesizes a server description')
const eagerCard = McpServerCard({
  server: {
    ...server, name: 'eager', toolLoading: 'eager', status: { state: 'connected', toolCount: 2 },
    tools: [
      { name: 'mcp__eager__one', raw: 'one', description: 'One.', tokens: 9 },
      { name: 'mcp__eager__two', raw: 'two', description: 'Two.', tokens: 9 },
    ], tokens: 18,
  },
  t, open: true, onAction() {}, onToggle() {},
})
assert.equal(text(eagerCard).includes('On Demand'), false, 'an eager server has no On Demand tools')
assert.deepEqual(nodes(eagerCard).filter(node => node.props?.className === 'dcp-tag').map(text).filter(value => value === 'In Context'), ['In Context', 'In Context'], 'each injected tool is tagged In Context')
assert.equal(nodes(eagerCard).filter(node => node.props?.className === 'dcp-mcp-tool-list').length, 1, 'eager tools share one list')
const locked = McpServerCard({ server: { ...server, control: { enabled: true, connect: false, toggle: false } }, t, open: false, onAction() {}, onToggle() {} })
const lockedSwitch = nodes(locked).find(node => typeof node.type === 'function' && node.type.name === 'Switch')
assert.ok(lockedSwitch, 'the switch is still shown when this profile cannot toggle the server')
assert.equal(lockedSwitch.props.disabled, true)
const quiet = McpServerCard({
  server: { ...server, auth: { available: false, note: 'no-editor', phase: 'idle' }, control: { enabled: true, toggle: false, connect: false, note: 'plugin' } },
  t, open: true, onAction() {}, onToggle() {},
})
assert.equal(text(quiet).includes('Login cannot update'), false, 'the no-editor login note is hidden')
assert.equal(text(quiet).includes('A plugin adds this server'), false, 'the plugin ownership note is hidden')
assert.equal(nodes(quiet).find(node => typeof node.type === 'function' && node.type.name === 'Switch').props.title, undefined, 'the hidden note is not moved into the switch tooltip')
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

// The on-demand loader is injected, but it is not one of the server's own tools:
// counts and the probe must not treat it as a loaded tool.
const onDemandServer = {
  name: 'excalidraw', via: 'manager', toolLoading: 'on-demand', tokens: 60,
  status: { state: 'connected', toolCount: 2, connectedAt: 21 },
  tools: [
    { name: 'mcp__excalidraw__load_tools', raw: 'load_tools', tokens: 40 },
    { name: 'mcp__excalidraw__draw', raw: 'draw', tokens: 20 },
  ],
}
assert.equal(mcpToolsOf(onDemandServer).loaded.length, 1, 'the injected loader is not a loaded server tool')
assert.equal(mcpToolsOf(onDemandServer).injected.length, 2, 'the loader still counts as injected')
const runCatalogEffect = async servers => {
  data.servers = servers
  cursor = 0
  context.__effects = []
  McpView({ t })
  assert.equal(context.__effects.length, 2, 'McpView registers its polling and catalog effects')
  const before = requests.length
  context.__effects[1]()
  await flush()
  await flush()
  return requests.length - before
}
assert.equal(await runCatalogEffect([onDemandServer]), 1, 'one unloaded tool still triggers the catalog probe')
assert.deepEqual(requests.at(-1), { url: 'api/context-panel/mcp/tools', body: { name: 'excalidraw' } })
const eagerServer = {
  name: 'eager-srv', via: 'manager', toolLoading: 'eager', tokens: 20,
  status: { state: 'connected', toolCount: 3, connectedAt: 22 },
  tools: [
    { name: 'mcp__eager-srv__one', raw: 'one', tokens: 10 },
    { name: 'mcp__eager-srv__two', raw: 'two', tokens: 10 },
  ],
}
assert.equal(await runCatalogEffect([eagerServer]), 0, 'an eager server never probes the manager')
delete context.__effects
const eagerWithCatalog = McpServerCard({
  server: eagerServer, t, open: true, catalog: { names: ['one', 'two', 'three'], truncated: false }, onAction() {}, onToggle() {},
})
assert.equal(text(eagerWithCatalog).includes('On Demand'), false, 'catalog names are never shown as on demand for an eager server')
assert.equal(text(eagerWithCatalog).includes('three'), false, 'an eager server lists only the tools it actually has')
console.log('ok - real client Login/Restart rendering, Desktop null handles and explicit login-link fallback')
