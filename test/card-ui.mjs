// Exercise the real Context side-card component and registration with React/browser stubs.
// No browser rendering or network is claimed. Run: node test/card-ui.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const seam = "    return {\n      inject: ['slots', 'locale'],"
assert.equal(source.split(seam).length, 2, 'registration seam is unique')

// ---- minimal stateful React hook stub, keyed by call order -----------------------
let hookState = {}
let hookCursor = 0
let hookTrace = []
let lastHookTrace = null
const resetHooks = (seed = {}) => { hookState = { ...seed }; hookCursor = 0; lastHookTrace = null; for (const key of Object.keys(stored)) delete stored[key] }
const expand = node => {
  if (node === null || node === undefined) return node
  if (Array.isArray(node)) return node.map(expand).flat(Infinity).filter(child => child != null)
  if (typeof node !== 'object') return node
  if (typeof node.type === 'function') {
    const children = node.children.length === 1 ? node.children[0] : node.children
    return expand(node.type({ ...node.props, children }))
  }
  return { ...node, children: (node.children ?? []).map(expand).flat(Infinity).filter(child => child != null) }
}
const render = fn => {
  hookCursor = 0
  hookTrace = []
  const tree = expand(fn())
  if (lastHookTrace !== null && lastHookTrace.join(',') !== hookTrace.join(',')) {
    throw new Error(`hook order changed: ${lastHookTrace.join(', ')} -> ${hookTrace.join(', ')}`)
  }
  lastHookTrace = hookTrace
  return tree
}
const useSlot = kind => { hookTrace.push(kind); return hookCursor++ }
const ReactStub = {
  createElement: (type, props, ...children) => ({ type, key: props?.key, props: props ?? {}, children: children.flat(Infinity).filter(child => child != null) }),
  useState: initial => {
    const index = useSlot('state')
    if (!(index in hookState)) hookState[index] = typeof initial === 'function' ? initial() : initial
    return [hookState[index], next => { hookState[index] = typeof next === 'function' ? next(hookState[index]) : next }]
  },
  useEffect: () => { useSlot('effect') },
  useMemo: fn => { useSlot('memo'); return fn() },
  useCallback: fn => { useSlot('callback'); return fn },
  useRef: initial => {
    const index = useSlot('ref')
    if (!(index in hookState)) hookState[index] = { current: initial }
    return hookState[index]
  },
}

const fetches = []
let clientModule = null
const appended = []
const stored = {}
const context = {
  console, URL, setTimeout, clearTimeout, setInterval, clearInterval,
  window: {
    __ModuleLoader__: { load: module => { clientModule = module.factory(name => {
      if (name === 'react') return ReactStub
      if (name === 'react-dom') return { createPortal: node => node }
      throw new Error(`Unexpected client dependency: ${name}`)
    }) } },
    addEventListener() {}, removeEventListener() {},
    localStorage: { getItem: key => stored[key] ?? null, setItem: (key, value) => { stored[key] = value } },
  },
  document: {
    visibilityState: 'visible',
    createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
    head: { appendChild: tag => { appended.push(tag.update) } },
  },
  fetch: async (url, options) => {
    fetches.push({ url, body: JSON.parse(options.body) })
    return { status: 200, json: async () => ({ ok: true, value: {} }) }
  },
}
vm.runInNewContext(source.replace(seam, '    globalThis.cardTest = { contextCard, DICT, sectionListeners }\n' + seam), context)
const { contextCard, DICT, sectionListeners } = context.clientTest ?? context.cardTest
const t = (key, params = {}) => (DICT.en[key] ?? key).replace(/\{([^}]+)\}/gu, (_, name) => String(params[name] ?? `{${name}}`))
const nodes = (node, out = []) => {
  if (node && typeof node === 'object') {
    out.push(node)
    for (const child of node.children ?? []) nodes(child, out)
  }
  return out
}
const text = node => typeof node === 'string' || typeof node === 'number' ? String(node) : (node?.children ?? []).map(text).join('')
const byClass = (tree, name) => nodes(tree).filter(node => (node.props?.className ?? '').split(' ').includes(name))

const opened = []
const sections = []
const listen = section => sections.push(section)
sectionListeners.add(listen)
const fakeCtx = { get: name => name === 'layout' ? { selectPanel: id => opened.push(id) } : undefined }
const Card = contextCard.makeCard(fakeCtx, t)

const want = (section, count = 1) => {
  const beforeSections = sections.length
  const beforeOpened = opened.length
  return { beforeSections, beforeOpened, check: () => {
    assert.equal(opened.length, beforeOpened + 1)
    assert.equal(opened.at(-1), 'dsh-context-panel', 'the Context Panel page is selected')
    assert.equal(sections.length, beforeSections + count, section ? 'the page opens on the requested section' : '')
    if (section) assert.equal(sections.at(-1), section)
  } }
}

const data = {
  sessionId: 's1',
  tools: {
    distinct: 2,
    calls: 5,
    used: [
      { name: 'bash', calls: 3, kind: 'builtin', origin: { kind: 'builtin', title: { en: 'Bash', zh: 'Bash' }, package: { name: '@deepseek-ai/dsh-tool-bash' } }, layer: 'profile', tokens: 120, description: 'Run a shell command', restricted: false },
      { name: 'mcp__notion__search', calls: 2, kind: 'mcp', origin: { kind: 'mcp', server: 'notion', raw: 'search', title: { en: 'notion', zh: 'notion' } }, layer: 'profile', tokens: 60, description: 'Search Notion', restricted: false },
    ],
  },
  skills: {
    distinct: 2,
    calls: 3,
    used: [
      { name: 'dsh-doc', calls: 2, kind: 'builtin', origin: { kind: 'builtin', title: { en: 'DSH', zh: 'DSH' } }, tokens: 90, groups: ['Default'], description: 'DSH docs', hidden: false },
      { name: 'bytedance-tce', calls: 1, kind: 'user', origin: { kind: 'user', root: '~/.dsh/skills' }, tokens: 40, groups: [], description: 'TCE', hidden: true },
    ],
  },
  context: {
    tools: { available: 47, tokens: 4000 },
    skills: { listed: 22, hidden: 10, total: 32, tokens: 1500, preset: 'custom', groups: ['Default', 'Design'] },
  },
}

let passed = 0
const test = async (name, fn) => {
  try { await fn(); passed += 1; console.log(`ok - ${name}`) } catch (error) { console.error(`FAIL ${name}`); throw error }
}

await test('no session shows the open-a-session empty state', () => {
  resetHooks()
  const tree = render(() => Card({ sessionId: null, visible: true }))
  assert.ok(byClass(tree, 'dcc-root').length === 1)
  assert.equal(text(byClass(tree, 'dcc-empty-title')[0]), DICT.en['card.noSession'])
  assert.equal(fetches.length, 0)
})

await test('the empty state and a session view keep the same hook order', () => {
  resetHooks()
  render(() => Card({ sessionId: null, visible: true }))
  const tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(byClass(tree, 'dcc-skeleton').length, 1)
})

await test('tools view: tabs, interactive origin filter tiles, rich expandable blocks, and open Context Panel', () => {
  resetHooks({ 0: { id: 's1', data, error: null } })
  let tree = render(() => Card({ sessionId: 's1', visible: true }))
  const tabs = nodes(tree).filter(node => node.props?.role === 'tab')
  assert.deepEqual(tabs.map(tab => text(tab).replace(/\d/g, '')), ['Tools', 'Skills'])
  assert.deepEqual(tabs.map(tab => tab.props['aria-selected']), ['true', 'false'])
  assert.deepEqual(byClass(tree, 'dcc-badge').map(text), ['2', '2'])
  assert.equal(text(byClass(tree, 'dcc-summary-main')[0]), '2 of 47 available')
  assert.equal(text(byClass(tree, 'dcc-summary-tok')[0]), '~4.0k tok')
  // Interactive origin filter tiles (Builtin, Plugin, MCP)
  const tiles = byClass(tree, 'dcc-tile')
  assert.equal(tiles.length, 3)
  assert.deepEqual(byClass(tree, 'dcc-tile-count').map(text), ['1', '0', '1'])
  assert.deepEqual(byClass(tree, 'dcc-tile-label').map(text), ['Builtin', 'Plugin', 'MCP'])
  assert.ok(tiles.every(tile => tile.type === 'button'), 'origin filter tiles are interactive buttons')
  // Rich item cards: name, count pill, description, bar, origin badge, source chip, call share % & tokens
  const rows = byClass(tree, 'dcc-card-main')
  assert.equal(rows.length, 2)
  assert.ok(text(rows[0]).includes('bash') && text(rows[0]).includes('×3'))
  assert.ok(text(rows[0]).includes('Run a shell command'))
  assert.ok(text(rows[0]).includes('Builtin') && text(rows[0]).includes('Bash'))
  assert.ok(text(rows[0]).includes('60%') && text(rows[0]).includes('~120 tok'))
  assert.ok(text(rows[1]).includes('mcp__notion__search') && text(rows[1]).includes('×2') && text(rows[1]).includes('MCP') && text(rows[1]).includes('notion'))
  assert.equal(byClass(tree, 'dcc-bar').length, 2)
  assert.equal(byClass(tree, 'dcc-meter').length, 1)
  assert.equal(rows[0].props['aria-expanded'], 'false')
  // Clicking a card expands its detail drawer with KV facts and Open in Context Panel button
  rows[0].props.onClick()
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(byClass(tree, 'dcc-card-main')[0].props['aria-expanded'], 'true')
  const drawer = byClass(tree, 'dcc-card-open')[0]
  assert.ok(drawer !== undefined)
  assert.ok(text(drawer).includes('Run a shell command'))
  assert.ok(text(drawer).includes('3 calls (60% of 5)'))
  assert.ok(text(drawer).includes('~120 tokens / request'))
  assert.ok(text(drawer).includes('Profile'))
  const drawerOpenBtn = byClass(drawer, 'dcc-open-btn')[0]
  let check = want('tools')
  drawerOpenBtn.props.onClick()
  check.check()
  // Clicking a filter tile hides that origin and updates the footer
  byClass(tree, 'dcc-tile')[0].props.onClick()
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(byClass(tree, 'dcc-card-main').length, 1)
  assert.ok(text(byClass(tree, 'dcc-card-main')[0]).includes('mcp__notion__search'))
  const hiddenFoot = text(byClass(tree, 'dcc-foot-text')[0])
  assert.ok(hiddenFoot.includes('1 tool · 2 calls'), 'footer calls follow the shown rows')
  assert.ok(hiddenFoot.includes('1 hidden'))
  // Footer Context Panel link
  const open = byClass(tree, 'dcc-link')[0]
  assert.equal(open.props['aria-label'], 'Open Tools in Context Panel')
  const check2 = want('tools')
  open.props.onClick()
  check2.check()
})

await test('skills view: click the Skills tab, see used skills, groups, hidden chip and footer', () => {
  resetHooks({ 0: { id: 's1', data, error: null } })
  let tree = render(() => Card({ sessionId: 's1', visible: true }))
  const skillsTab = nodes(tree).find(node => node.props?.role === 'tab' && text(node).startsWith('Skills'))
  skillsTab.props.onClick()
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(text(byClass(tree, 'dcc-summary-main')[0]), '2 of 22 listed')
  const rows = byClass(tree, 'dcc-card-main')
  assert.equal(rows.length, 2)
  assert.ok(text(rows[0]).includes('dsh-doc') && text(rows[0]).includes('×2') && text(rows[0]).includes('Default'))
  assert.ok(text(rows[1]).includes('bytedance-tce') && text(rows[1]).includes('Hidden now'))
  assert.equal(byClass(tree, 'dcc-foot-text')[0].children.join(''), 'Groups on: Default + Design')
  // Expand skill card and click open
  rows[1].props.onClick()
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  const openDrawer = byClass(tree, 'dcc-card-open')[0]
  assert.ok(text(openDrawer).includes('~/.dsh/skills'), 'a folder origin is labelled by its root path')
  const drawerOpen = byClass(tree, 'dcc-open-btn')[0]
  const check = want('skills')
  drawerOpen.props.onClick()
  check.check()
  assert.equal(stored['dsh-context-panel:card-view'], 'skills')
  const open = byClass(tree, 'dcc-link')[0]
  assert.equal(open.props['aria-label'], 'Open Skills in Context Panel')
})

await test('empty usage shows the tools and skills empty states', () => {
  const empty = {
    sessionId: 's1',
    tools: { distinct: 0, calls: 0, used: [] },
    skills: { distinct: 0, calls: 0, used: [] },
    context: { tools: { available: 10, tokens: 0 }, skills: { listed: 5, hidden: 0, total: 5, tokens: 0, preset: 'default', groups: ['Default'] } },
  }
  resetHooks({ 0: { id: 's1', data: empty, error: null } })
  let tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(text(byClass(tree, 'dcc-empty-title')[0]), 'No tools called yet')
  assert.equal(text(byClass(tree, 'dcc-empty-hint')[0]), DICT.en['card.tools.emptyHint'])
  assert.equal(byClass(tree, 'dcc-tile').length, 0, 'no filter tiles when empty')
  const skillsTab = nodes(tree).find(node => node.props?.role === 'tab' && text(node).startsWith('Skills'))
  skillsTab.props.onClick()
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(text(byClass(tree, 'dcc-empty-title')[0]), 'No skills loaded yet')
  assert.equal(text(byClass(tree, 'dcc-empty-hint')[0]), DICT.en['card.skills.emptyHint'])
})

await test('skills view: a failed catalog read keeps skill wording and unknown statuses', () => {
  const noCatalog = {
    sessionId: 's1',
    tools: { distinct: 2, calls: 5, used: data.tools.used },
    skills: { distinct: 2, calls: 3, used: [
      { name: 'dsh-doc', calls: 2, unknown: true },
      { name: 'bytedance-tce', calls: 1, unknown: true },
    ] },
    context: { tools: data.context.tools, skills: null },
  }
  resetHooks({ 0: { id: 's1', data: noCatalog, error: null } })
  let tree = render(() => Card({ sessionId: 's1', visible: true }))
  const skillsTab = nodes(tree).find(node => node.props?.role === 'tab' && text(node).startsWith('Skills'))
  skillsTab.props.onClick()
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(text(byClass(tree, 'dcc-summary-main')[0]), '2 skills used')
  const rows = byClass(tree, 'dcc-card-main')
  assert.equal(rows.length, 2)
  assert.ok(text(rows[0]).includes('Status unavailable'))
  assert.equal(text(byClass(tree, 'dcc-foot-text')[0]), '2 skills · 3 loads')
})

await test('skills view: hidden origin tiles are counted in the footer', () => {
  resetHooks({ 0: { id: 's1', data, error: null } })
  let tree = render(() => Card({ sessionId: 's1', visible: true }))
  const skillsTab = nodes(tree).find(node => node.props?.role === 'tab' && text(node).startsWith('Skills'))
  skillsTab.props.onClick()
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  const tiles = byClass(tree, 'dcc-tile')
  assert.equal(tiles.length, 2, 'skills show tiles for their two used kinds')
  tiles[0].props.onClick()
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(byClass(tree, 'dcc-card-main').length, 1)
  const foot = text(byClass(tree, 'dcc-foot-text')[0])
  assert.ok(foot.includes('Groups on: Default + Design'))
  assert.ok(foot.includes('1 hidden'))
})

await test('restricted and vanished usage keeps explanatory metadata chips', () => {
  const odd = {
    ...data,
    tools: { distinct: 3, calls: 3, used: [
      { name: 'edit', calls: 1, kind: 'builtin', tokens: 80, description: 'Edit', restricted: true },
      { name: 'vanished', calls: 1, gone: true },
      { name: 'mystery', calls: 1, unknown: true },
    ] },
  }
  resetHooks({ 0: { id: 's1', data: odd, error: null } })
  const tree = render(() => Card({ sessionId: 's1', visible: true }))
  const rows = byClass(tree, 'dcc-card-main')
  assert.ok(text(rows[0]).includes('Not available now'))
  assert.ok(text(rows[1]).includes('Not in context'))
  assert.ok(text(rows[2]).includes('Status unavailable'))
  assert.ok(byClass(rows[0], 'dcc-chip').some(chip => chip.props['data-tone'] === 'warn'))
})

await test('loading, error and stale-error states are explicit', () => {
  resetHooks()
  let tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(byClass(tree, 'dcc-skeleton').length, 1)
  assert.equal(byClass(tree, 'dcc-skeleton')[0].props.role, 'status')
  assert.equal(byClass(tree, 'dcc-skeleton')[0].props['aria-label'], DICT.en['card.loading'])

  resetHooks({ 0: { id: 's1', data: null, error: 'network down' } })
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  assert.equal(text(byClass(tree, 'dcc-empty-title')[0]), DICT.en['card.error.title'])
  assert.ok(text(byClass(tree, 'dcc-empty-hint')[0]).includes('network down'))
  assert.equal(byClass(tree, 'dcc-empty')[0].props.role, 'alert')

  resetHooks({ 0: { id: 's1', data, error: 'refresh failed' } })
  tree = render(() => Card({ sessionId: 's1', visible: true }))
  const banner = byClass(tree, 'dcc-banner')[0]
  assert.equal(banner.props.role, 'alert')
  assert.equal(banner.props['data-tone'], 'danger')
  assert.ok(text(banner).includes('refresh failed'))
  assert.equal(byClass(tree, 'dcc-card-main').length, 2, 'stale rows stay visible under the alert')
})

await test('switching sessions never shows the previous session snapshot, even before polling', () => {
  resetHooks({ 0: { id: 's1', data, error: null } })
  const tree = render(() => Card({ sessionId: 's2', visible: true }))
  assert.equal(byClass(tree, 'dcc-card-main').length, 0, 'the previous session rows are not rendered')
  assert.equal(byClass(tree, 'dcc-skeleton').length, 1, 'the new session starts on its loading state')
  assert.equal(text(byClass(tree, 'dcc-summary')[0] ?? { children: [] }), '')
})

await test('card CSS and glyph use the kit tokens and the card prefix', () => {
  const css = contextCard.CSS
  assert.ok(css.includes('--dcc-ink:'), 'kit variables are rewritten to dcc-')
  assert.ok(css.includes('.dcc-root{'), 'kit root exists')
  assert.ok(css.includes('.dcc-header{') && css.includes('.dcc-tiles{') && css.includes('.dcc-foot{'), 'kit chrome exists')
  assert.equal(/(?:^|[^a-z])kit-/u.test(css), false, 'no kit- name survives the prefix rewrite')
  assert.ok(css.includes('.dcc-card-main{'), 'card-specific row style exists')
  assert.ok(css.includes('.dcc-root,.dcc-tab-glyph{--dcc-brand:#3d6fbf'), 'card identity hue is defined on the tab glyph too')
  assert.ok(css.includes('[data-ds-dark-theme] :is(.dcc-root,.dcc-tab-glyph){--dcc-brand:#93bdf2'), 'dark identity hue reaches the tab glyph')
  assert.ok(css.includes('color:var(--dcc-brand)'))
  const glyph = contextCard.TabGlyph(16)
  assert.equal(glyph.props.className, 'dcc-tab-glyph')
  assert.equal(glyph.props['aria-hidden'], true)
})

await test('apply registers the Better Sidebar tab and the native fallback', async () => {
  const makeFakeCtx = ({ better = true } = {}) => {
    const tabs = []
    const rightTabs = []
    const slots = []
    const styles = []
    const effects = []
    const scoped = () => ({
      effect: fn => { const dispose = fn(); effects.push(dispose); return dispose },
    })
    const ctx = {
      effect: fn => { const dispose = fn(); effects.push(dispose); return dispose },
      locale: { register: () => () => {}, bind: () => t },
      slots: {
        inject: (name, cb) => { cb(); return () => {} },
        register: (options, component) => { slots.push({ name: options.name, options, component }); return () => {} },
      },
      inject: (deps, cb) => {
        if (deps.includes('betterSidebar') && better) {
          cb({ ...scoped(), betterSidebar: { registerTab: descriptor => { tabs.push(descriptor); return () => {} } } })
        }
        if (deps.includes('sidebarRightTabs') && !better) {
          cb({
            ...scoped(),
            sidebarRightTabs: { register: descriptor => { rightTabs.push(descriptor); return () => {} } },
            slots: {
              inject: (name, cb2) => { cb2(); return () => {} },
              register: (options, component) => { slots.push({ name: options.name, options, component }); return () => {} },
            },
          })
        }
      },
      get: () => undefined,
    }
    return { ctx, tabs, rightTabs, slots, styles, effects }
  }

  const originalCreate = context.document.createElement
  const originalAppend = context.document.head.appendChild
  context.document.createElement = () => ({ dataset: {}, textContent: '', remove() {} })
  context.document.head.appendChild = () => {}

  const fake = makeFakeCtx({ better: true })
  clientModule.apply(fake.ctx)
  assert.equal(fake.tabs.length, 1, 'one Better Sidebar tab is registered')
  const tab = fake.tabs[0]
  assert.equal(tab.id, 'dsh-context-panel:context')
  assert.equal(tab.title(), 'Context')
  assert.equal(tab.description(), DICT.en['card.description'])
  assert.equal(tab.order, 37)
  assert.equal(tab.single, true)
  assert.equal(typeof tab.icon, 'function')
  assert.equal(tab.icon(16).props.className, 'dcc-tab-glyph')
  assert.equal(fake.rightTabs.length, 0, 'the native tab is claimed by Better Sidebar')
  assert.deepEqual(fake.slots.map(slot => slot.name), ['conversation.input.left', 'main', 'sidebar.panellist'])
  resetHooks()
  const element = tab.component({ scope: { sessionId: 's1' }, visible: true })
  const tree = render(() => element.type(element.props))
  assert.ok(byClass(tree, 'dcc-root').length === 1)

  const native = makeFakeCtx({ better: false })
  const realSetTimeout = context.setTimeout
  context.setTimeout = fn => { fn(); return 0 }
  try { clientModule.apply(native.ctx) } finally { context.setTimeout = realSetTimeout }
  assert.equal(native.tabs.length, 0)
  assert.equal(native.rightTabs.length, 1)
  assert.equal(native.rightTabs[0].id, 'dsh-context-panel:context')
  assert.equal(native.rightTabs[0].kind, 'dsh-context-panel:context')
  assert.equal(native.rightTabs[0].title(), 'Context')
  assert.equal(native.rightTabs[0].guide[0].order, 37)
  const paneSlot = native.slots.find(slot => slot.name === 'sidebar.right.pane.tab' && slot.options.key === 'dsh-context-panel:context')
  assert.ok(paneSlot !== undefined)
  let tabInfoCalls = 0
  resetHooks()
  const nativeTree = render(() => paneSlot.component({
    sessionId: 's1',
    useTabInfo: () => { tabInfoCalls += 1; return { tab: { visible: false } } },
  }))
  assert.equal(tabInfoCalls, 1, 'native right sidebar visibility comes from the slot tab hook')
  assert.ok(byClass(nativeTree, 'dcc-root').length === 1)
  context.document.createElement = originalCreate
  context.document.head.appendChild = originalAppend
})

sectionListeners.delete(listen)
console.log(`ok - ${passed} Context side card UI tests passed`)
