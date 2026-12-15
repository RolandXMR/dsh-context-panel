// Focused checks of the real client functions, not a rendered preview or GUI substitute.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const seam = "    return {\n      inject: ['slots', 'locale'],"
assert.equal(source.split(seam).length, 2)
let hookCursor = 0
let hookOverrides = new Map()
const withState = (entries, fn) => {
  const previous = hookOverrides, previousCursor = hookCursor
  hookOverrides = new Map(entries); hookCursor = 0
  try { return fn() } finally { hookOverrides = previous; hookCursor = previousCursor }
}
const context = {
  window: { __ModuleLoader__: { load: module => module.factory(name => {
    if (name === 'react') return {
      createElement: (type, props, ...children) => ({ type, key: props?.key, props: props ?? {}, children: children.flat(Infinity).filter(child => child != null) }),
      useState: initial => {
        const index = hookCursor++
        return [hookOverrides.has(index) ? hookOverrides.get(index) : typeof initial === 'function' ? initial() : initial, () => {}]
      },
      useEffect: () => {}, useMemo: fn => fn(), useCallback: fn => fn, useRef: initial => ({ current: initial }),
    }
    if (name === 'react-dom') return {}
    throw new Error(`Unexpected client dependency: ${name}`)
  }) } },
}
vm.runInNewContext(source.replace(seam, '    globalThis.ui = { CSS, DICT, Callout, WarningIcon, ErrorIcon, InfoIcon, McpServerCard, SectionTabs, navigateTabs, StatTiles, SourcesColumn, facetGroup, statusTone, ToolRow, ToolsSummary, SkillLibrary, ToolLibrary, makePage, McpView, Meter }\n' + seam), context)
const { CSS, DICT, Callout, WarningIcon, ErrorIcon, InfoIcon, McpServerCard, SectionTabs, navigateTabs, StatTiles, SourcesColumn, facetGroup, statusTone, ToolRow, ToolsSummary, SkillLibrary, ToolLibrary, makePage, McpView, Meter } = context.ui
const t = (key, params = {}) => (DICT.en[key] ?? key).replace(/\{([^}]+)\}/gu, (_, name) => String(params[name] ?? `{${name}}`))
const nodes = node => node && typeof node === 'object' ? [node, ...(node.children ?? []).flatMap(nodes)] : []
const text = node => typeof node === 'string' || typeof node === 'number' ? String(node) : (node?.children ?? []).map(text).join('')
const byClass = (tree, name) => nodes(tree).filter(node => (node.props.className ?? '').split(' ').includes(name))
let passed = 0
const test = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`) }

test('one interaction accent, three section hues, and honest state tones', () => {
  assert.equal(source.includes('groupStyle'), false)
  assert.equal(CSS.includes('--dcp-group-colour'), false)
  for (const token of [
    '--dcp-accent:var(--dsw-alias-state-business-primary',
    '--dcp-ok:var(--dsw-alias-state-success-primary',
    '--dcp-warn:var(--dsw-alias-state-warn-primary',
    '--dcp-danger:var(--dsw-alias-state-error-primary',
    '--dcp-done:var(--dsw-alias-state-done-primary',
  ]) assert.ok(CSS.includes(token), token)
  assert.equal([...CSS.matchAll(/--dcp-(?:accent|ok|warn|danger|done|mcp)\s*:/gu)].length, 6, 'no seventh chromatic token may be invented')
  // MCP must not follow the accent: app styles recolour it (green in dsh-ppt's mint), which made MCP look like Tools.
  assert.ok(CSS.includes('--dcp-mcp:var(--dsw-static-blue-500,'), 'MCP takes a fixed palette hue')
  assert.equal(/--dcp-(blue|teal|violet|green|amber|red)\b/u.test(CSS), false, 'hue names must not come back as roles')
  for (const [tone, colour] of [['accent', 'accent'], ['info', 'ink-3'], ['ok', 'ok'], ['warn', 'warn'], ['error', 'danger'], ['off', 'ink-3']]) {
    assert.ok(CSS.includes(`[data-tone="${tone}"]{--dcp-tone:var(--dcp-${colour})}`), tone)
  }
  // `--dcp-done` is a section hue only: no state mark is ever minted with it.
  assert.equal(CSS.includes('[data-tone="done"]'), false, 'a tone nothing writes is dead CSS')
  // Each section takes one of the three tones Memory gives its scopes; the cards and the
  // current tab both read it from there.
  const hues = { skills: 'done', tools: 'ok', mcp: 'mcp' }
  for (const [section, hue] of Object.entries(hues)) {
    assert.ok(CSS.includes(`.dcp-page[data-section="${section}"]{--dcp-card-hue:var(--dcp-${hue})}`), `${section} cards`)
  }
  // One colour per section: the current tab reads the same variant its cards do.
  assert.equal(CSS.includes('--dcp-tab'), false, 'a second section colour would drift from the cards')
  assert.ok(CSS.includes('--dcp-card-hue:var(--dcp-accent)'), 'the popover keeps a defined fallback')
  assert.equal(CSS.includes('--dcp-source'), false, 'source kind never had its own palette')
  assert.ok(CSS.includes('.dcp-kind-icon{color:var(--dcp-ink-3)}'))
  assert.equal(statusTone('waiting-credentials'), 'warn')
  assert.equal(statusTone('failed'), 'error')
  assert.equal(statusTone('connected'), 'ok')
  assert.equal(statusTone('connecting'), 'accent')
  assert.equal(statusTone('reconnecting'), 'accent')
  assert.equal(statusTone('disabled'), 'off')
})

test('colour marks the current section, real state, and only the small cards', () => {
  const rule = selector => {
    const index = CSS.indexOf(`${selector}{`)
    assert.ok(index >= 0, `missing CSS rule: ${selector}`)
    return CSS.slice(index).split('}')[0]
  }
  const final = selector => {
    const index = CSS.lastIndexOf(selector)
    assert.ok(index >= 0, `missing final rule: ${selector}`)
    return CSS.slice(index).split('}')[0]
  }
  assert.ok(rule('.dcp-sections').includes('border-bottom:1px solid var(--dcp-l1)'), 'sections sit on one rule')
  assert.equal(rule('.dcp-sections').includes('border-radius'), false, 'sections are labels over a rule, not a pill group')
  assert.ok(rule('.dcp-section').includes('background:transparent'), 'an idle section has no fill')
  assert.ok(rule('.dcp-section[aria-selected="true"]').includes('color:var(--dcp-ink)'))
  assert.equal(rule('.dcp-section[aria-selected="true"]').includes('background:'), false, 'the current section is marked by its rule, not a tinted fill')
  assert.ok(rule('.dcp-section[aria-selected="true"]::after').includes('background:var(--dcp-card-ink)'), 'the underline takes the same variant as the cards')
  assert.ok(rule('.dcp-section[aria-selected="true"]>.dcp-icon').includes('color:var(--dcp-card-ink)'))
  // Only small cards are coloured: each keeps a 4% wash under a soft 30% edge of its section hue.
  const cards = final('.dcp-card,.dcp-stat,.dcp-group')
  assert.ok(cards.includes('border-color:color-mix(in srgb,var(--dcp-card-ink) 30%,var(--dcp-base))'), 'the card edge is the deeper hue')
  assert.ok(cards.includes('background:color-mix(in srgb,var(--dcp-card-hue) 4%,var(--dcp-base))'), 'the card fill is the pale hue')
  // Wide panels stay neutral, so a long list is never washed in one colour.
  for (const selector of ['.dcp-lib-list', '.dcp-facets', '.dcp-detail', '.dcp-params', '.dcp-preview', '.dcp-lib-cols']) {
    assert.equal(final(selector).includes('color-mix'), false, `${selector} must stay neutral`)
  }
  assert.equal(final('.dcp-group{').includes('box-shadow'), false, 'a server card carries no coloured rail')
  assert.ok(final('.dcp-group[data-off="true"]').includes('var(--dcp-layer)'), 'a switched-off server is a neutral card')
  assert.ok(final('.dcp-mcp .dcp-detail').includes('background:transparent'), 'the opened server body is not a second card')
  for (const selector of ['.dcp-group-tag', '.dcp-group-glyph']) {
    assert.equal(rule(selector).includes('color-mix'), false, `${selector} stays neutral`)
  }
  assert.ok(CSS.includes('.dcp-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary,var(--dcp-ink))}'), 'an on switch matches DSH\'s own switches, not green')
  assert.ok(rule('.dcp-check[data-checked="true"]').includes('border-color:var(--dcp-accent-ink)'), 'picker selection is the accent, unlike an enabled switch')
  const failed = rule('.dcp-status-dot[data-tone="error"]')
  assert.ok(failed.includes('background:var(--dcp-danger)'), 'a failure is red, a wait is amber')
  assert.ok(failed.includes('border-radius:2px'), 'a failure also differs in shape')
  // Selection in the two side columns and the open row takes the section hue, never a second colour.
  assert.ok(CSS.includes('--dcp-sel-bg:color-mix(in srgb,var(--dcp-card-hue) 11%,var(--dcp-base))'))
  for (const selector of ['.dcp-facet[aria-current="true"]', '.dcp-nav-item[aria-current="true"]', '.dcp-lib-item[data-open="true"]>.dcp-lib-row']) {
    const body = rule(selector)
    assert.ok(body.includes('var(--dcp-sel-bg'), `${selector} uses the section selection`)
    assert.equal(body.includes('--dcp-accent'), false, `${selector} must not bring the blue accent into a coloured section`)
  }
  // The sources column is a plain rail like the Groups list: no box, no grey fill, no count pills.
  assert.equal(final('.dcp-facets{').includes('border:1px'), false, 'the sources column has no box')
  assert.equal(final('.dcp-facets{').includes('background'), false)
  assert.equal(rule('.dcp-facet-n').includes('background'), false, 'counts are plain numbers')
  assert.equal(rule('.dcp-facet-kind').includes('background'), false, 'a kind heading never looks selected')
})

test('warnings and failures use distinct icons while login success is positive', () => {
  for (const [tone, icon] of [['warn', WarningIcon], ['error', ErrorIcon], ['info', InfoIcon]]) {
    assert.equal(Callout({ tone, children: 'Explicit message' }).children[0].type, icon)
  }
  const server = { name: 'example', tools: [], tokens: 0, status: { state: 'failed' }, control: {}, auth: { phase: 'success' } }
  const tree = McpServerCard({ server, t, open: false })
  const success = nodes(tree).find(node => node.type === Callout && text(node).includes('Login saved'))
  assert.equal(success.props.tone, 'ok', 'success must not inherit the failed server status')
})

test('section tabs preserve clicks and expose a roving focus target', () => {
  const selected = []
  const tree = SectionTabs({ t, value: 'tools', onChange: key => selected.push(key) })
  assert.equal(tree.props['aria-label'], 'Context Panel')
  const tabs = nodes(tree).filter(node => node.props.role === 'tab')
  assert.deepEqual(tabs.filter(node => node.props.tabIndex === 0).map(node => node.props['data-section']), ['tools'])
  assert.deepEqual(tabs.map(tab => tab.props['data-section']), ['skills', 'tools', 'mcp'], 'only implemented sections are shown')
  assert.equal(tabs.some(tab => text(tab).includes('Prompt') || tab.props.disabled), false)
  tabs.find(node => node.props['data-section'] === 'mcp').props.onClick()
  assert.deepEqual(selected, ['mcp'])
})

test('keyboard navigation wraps, skips future tabs and leaves other keys alone', () => {
  const selected = [], focused = [], prevented = []
  const keys = ['skills', 'tools', 'mcp']
  const event = key => ({ key, preventDefault: () => prevented.push(key), currentTarget: { parentElement: {
    querySelectorAll: selector => {
      assert.equal(selector, '[role="tab"]:not(:disabled)')
      return keys.map(value => ({ focus: () => focused.push(value) }))
    },
  } } })
  for (const [key, current] of [['ArrowLeft', 'skills'], ['ArrowRight', 'mcp'], ['Home', 'tools'], ['End', 'skills'], ['Enter', 'skills']]) {
    navigateTabs(event(key), keys, current, next => selected.push(next))
  }
  assert.deepEqual(selected, ['mcp', 'skills', 'skills', 'mcp'])
  assert.deepEqual(focused, selected)
  assert.equal(prevented.length, 4)
  navigateTabs(event('ArrowRight'), ['library', 'groups'], 'library', next => selected.push(next))
  assert.equal(selected.at(-1), 'groups', 'same navigation supports the second tab level')
})

test('read-only tiles keep zero, unit labels and hints without fake actions', () => {
  const tree = StatTiles({ items: [
    { label: 'Available tools', value: 0, tone: 'accent' },
    { label: 'Tokens / request', value: '~1.2k', tone: 'done', hint: 'Estimated definition cost' },
  ] })
  assert.equal(byClass(tree, 'dcp-stat').length, 2)
  assert.equal(byClass(tree, 'dcp-stat-value')[0].children[0], 0)
  assert.ok(text(tree).includes('Tokens / request'))
  assert.ok(text(tree).includes('Estimated definition cost'))
  assert.equal(nodes(tree).some(node => node.type === 'button' || node.props.onClick), false)
})

test('source folding stays folding and source entries retain kind and selection', () => {
  let folded = 0
  const picked = []
  const bucket = { kind: 'plugin', label: 'Plugin', count: 3, entries: [{ key: 'plugin:x', label: 'dsh-example', count: 3 }] }
  const tree = SourcesColumn({ t, facets: [bucket], current: 'plugin:x', allCount: 3, onPick: key => picked.push(key), folds: { folded: () => true, toggle: () => folded++ } })
  const header = byClass(tree, 'dcp-facet-kind')[0]
  assert.equal(header.props['data-kind'], 'plugin')
  assert.equal(header.props['aria-expanded'], 'true', 'selected entry keeps its group open')
  assert.ok(header.children.some(node => node?.props['data-open'] === 'true'))
  header.props.onClick()
  assert.equal(folded, 1)
  assert.equal(picked.length, 0, 'heading must not accidentally become a filter')
  const entry = byClass(tree, 'dcp-facet').find(node => node.props['aria-current'] === 'true')
  assert.equal(entry.props['data-kind'], 'plugin')
  entry.props.onClick()
  assert.deepEqual(picked, ['plugin:x'])
  const collapsed = facetGroup({ t, kind: 'plugin', label: 'Plugin', count: 3, entries: [{}], current: 'all', folded: true, onFold() {} })
  assert.equal(collapsed[0].props['aria-expanded'], 'false')
  assert.equal(collapsed[1].props['data-open'], 'false')
})

test('skill and tool rows expose expansion and explicit ungrouped text', () => {
  const skill = { name: 'long-skill-name', description: 'Readable description', tokens: 120, model: true, user: true, origin: { kind: 'plugin', key: 'plugin:x', package: { name: 'dsh-example' } } }
  const library = SkillLibrary({ t, data: { skills: [skill], roots: [] }, draft: [], editable: false })
  const row = byClass(library, 'dcp-lib-row')[0]
  assert.equal(row.props['aria-expanded'], 'false')
  assert.ok(byClass(row, 'dcp-lib-title')[0].children.some(node => node?.props['data-open'] === 'false'))
  assert.ok(text(row).includes('In no group'))
  let clicked = 0
  const tool = ToolRow({ tool: { ...skill, layer: 'profile' }, t, data: {}, open: true, onOpen: () => clicked++ })
  const toolButton = byClass(tool, 'dcp-lib-row')[0]
  toolButton.props.onClick()
  assert.equal(clicked, 1)
  assert.equal(toolButton.props['aria-expanded'], 'true')
  assert.ok(byClass(toolButton, 'dcp-lib-title')[0].children.some(node => node?.props['data-open'] === 'true'))
})

test('tool statistics distinguish available definitions from last request', () => {
  const summary = ToolsSummary({ t, data: { total: { count: 10, tokens: 1200 }, tools: [], sent: { count: 4, tokens: 450 } } })
  const items = nodes(summary).find(node => node.type === StatTiles).props.items
  assert.deepEqual(Array.from(items, item => item.value), [10, '~1.2k', 4])
  assert.deepEqual(Array.from(items, item => item.tone), ['accent', 'off', 'off'], 'only the primary total icon is accented')
  const noRequest = ToolsSummary({ t, data: { total: { count: 0, tokens: 0 }, tools: [] } })
  const absent = nodes(noRequest).find(node => node.type === StatTiles).props.items.at(-1)
  assert.equal(absent.value, '—')
  assert.equal(absent.hint, 'No request recorded')
})

test('the slash command is gone: no picker, no dictionaries, no client dependency', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(source.includes('commandUi'), false, 'the client must not decorate a command')
  assert.equal(source.includes('commandOptions'), false)
  assert.equal(source.includes("'/skills'"), false, 'no visible /skills hint is left')
  assert.equal(/['"]cmd\.[a-zA-Z]+['"]\s*:/u.test(source), false, 'the picker dictionaries are gone')
  assert.equal(JSON.stringify(pkg.dsh.client.inject).includes('dsh-client-ui-commands'), false, 'the client no longer needs the commands UI')
  const host = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  assert.equal(host.includes("'commands'"), false, 'the host no longer injects the commands service')
})

test('the tools section names the session it reads, and asks for one when there is none', () => {
  const set = { id: 'default', title: 'Default', include: ['sample'] }
  const data = { skills: [], skillsets: [set], configWritable: false }
  const tools = { sessionId: 'session-1234567890', agentPreset: 'default', layers: true, total: { count: 0, tokens: 0 }, tools: [], hidden: [] }
  // The host sends `sessionId` (tools/state), and the library names it.
  const library = withState([], () => ToolLibrary({ t, data: tools, sessionId: tools.sessionId }))
  assert.ok(text(library).includes('As seen by session'), 'the library names the session the tools come from')
  const Page = makePage(t)
  const withSession = withState([[0, data], [2, [set]], [3, 'default'], [9, 'library'], [10, 'tools'], [11, tools]], () => Page({}))
  assert.equal(byClass(withSession, 'dcp-tools-page').length, 1)
  // No live session at all: a callout instead of an empty list.
  const noSession = withState([[0, data], [2, [set]], [3, 'default'], [9, 'library'], [10, 'tools'], [11, { ...tools, sessionId: null }]], () => Page({}))
  assert.equal(byClass(noSession, 'dcp-tools-page').length, 0)
  assert.ok(nodes(noSession).some(node => node.type === Callout), 'the page asks for a session')
})

test('all section headers put navigation before overview and omit introductions', () => {
  const Page = makePage(t)
  const set = { id: 'default', title: 'Default', include: ['sample'] }
  const data = { skills: [{ name: 'sample', description: 'Sample skill', tokens: 100, model: true, user: true }], skillsets: [set], configWritable: false }
  const tools = { sessionId: 'example', total: { count: 1, tokens: 100 }, tools: [] }
  for (const section of ['skills', 'tools', 'mcp']) {
    // Page's public hooks: data, draft, selection, view, section and tools route data.
    const tree = withState([[0, data], [2, [set]], [3, 'default'], [9, 'library'], [10, section], [11, tools]], () => Page({}))
    const header = byClass(tree, 'dcp-page-head')[0]
    assert.equal(header.children[1].type, SectionTabs)
    assert.equal(byClass(tree, 'dcp-page-sub').length, 0)
    assert.equal(byClass(tree, 'dcp-subtabs-empty').length, 0, 'empty placeholder must not add header flex gap')
    if (section !== 'skills') assert.equal(header.children.at(-1).type, SectionTabs, 'Tools/MCP header ends directly at section tabs')
    if (section === 'skills') {
      assert.equal(header.children[2].type, StatTiles)
      assert.deepEqual(Array.from(header.children[2].props.items, item => item.tone), ['accent', 'off', 'off'])
      assert.ok((header.children[3].props.className ?? '').includes('dcp-subtabs'), 'skill view filters follow overview')
    } else if (section === 'tools') {
      const body = byClass(tree, 'dcp-tools-page')[0]
      assert.equal(body.children[0].type, ToolsSummary)
      assert.equal(body.children[1].type, ToolLibrary, 'tool filters/list follow overview')
    } else {
      assert.ok(nodes(tree).some(node => node.type === McpView))
    }
  }
  assert.equal(source.includes('.subtitle'), false, 'removed introduction strings must not linger')
})

test('save failures have an explicit icon distinct from unsaved warnings', () => {
  const Page = makePage(t)
  const set = { id: 'default', title: 'Default', include: [] }
  const data = { skills: [], skillsets: [set], configWritable: true }
  const page = notice => withState([[0, data], [2, [set]], [3, 'default'], [7, notice]], () => Page({}))
  const failed = byClass(page({ tone: 'error', text: 'Backend rejected this update' }), 'dcp-notice')[0]
  assert.equal(failed.props['data-tone'], 'error')
  assert.ok(failed.children.some(node => node?.type === ErrorIcon))
  assert.equal(text(failed), 'Backend rejected this update')
  const warning = byClass(page(null), 'dcp-notice')[0]
  assert.equal(warning.props['data-tone'], 'warn')
  assert.equal(warning.children.some(node => node?.type === ErrorIcon), false)
  const saved = byClass(page({ tone: 'ok', text: 'Saved' }), 'dcp-notice')[0]
  assert.equal(saved.props['data-tone'], 'ok')
  assert.equal(saved.children.some(node => node?.type === ErrorIcon), false)
  assert.ok(CSS.includes('font-weight:500;color:var(--dcp-ink);text-decoration:none;'), 'anchor buttons must not use the browser blue link colour')
})

test('navigation-to-overview gap is shared across sections and responsive layouts', () => {
  assert.ok(CSS.includes('--dcp-section-gap:10px}'), 'one shared switcher-to-overview gap')
  assert.ok(CSS.includes('.dcp-page-head{flex:none;display:flex;flex-direction:column;gap:var(--dcp-section-gap);'))
  assert.ok(CSS.includes('padding:var(--dcp-section-gap) 32px 24px;animation:dcp-view-in'))
  assert.ok(CSS.includes('.dcp-page-inner{padding:var(--dcp-section-gap) 16px 20px}'))
  assert.equal(CSS.includes('.dcp-subtabs-empty'), false)
})

test('MCP overview precedes meter, refresh controls and server cards', () => {
  const server = { name: 'example', tools: [], tokens: 0, status: { state: 'connected' }, control: {} }
  const data = { servers: [server], total: { tokens: 100 } }
  const tree = withState([[0, data]], () => McpView({ t }))
  assert.equal(tree.children[0].type, StatTiles)
  assert.deepEqual(Array.from(tree.children[0].props.items, item => item.tone), ['accent', 'off', 'off'])
  assert.equal(tree.children[1].type, Meter)
  assert.equal(tree.children[2].props.className, 'dcp-lib-tools')
  assert.equal(text(tree.children[2]), 'Refresh')
  assert.equal(tree.children[3].props.className, 'dcp-groups')
  assert.equal(byClass(tree, 'dcp-budget-head').length, 0, 'redundant summary sentence is removed')
})

test('navigation and surfaces follow the side cards: rule tabs, a segment, coloured cards', () => {
  const rule = selector => {
    const index = CSS.indexOf(`${selector}{`)
    assert.ok(index >= 0, `missing CSS rule: ${selector}`)
    return CSS.slice(index).split('}')[0]
  }
  const segment = rule('.dcp-subtabs')
  assert.ok(segment.includes('border-radius:var(--dcp-control-radius)'), 'the second level is one compact segment')
  assert.ok(segment.includes('background:var(--dcp-surface)'))
  const current = rule('.dcp-subtab[aria-selected="true"]')
  assert.ok(current.includes('background:var(--dcp-layer)'), 'the chosen view lifts out of the segment')
  assert.equal(current.includes('border-bottom'), false, 'two underline rows must not stack')
  for (const selector of ['.dcp-subtabs', '.dcp-input', '.dcp-select', '.dcp-btn', '.dcp-tags']) {
    assert.ok(rule(selector).includes('var(--dcp-l2)'), `${selector} is a control edge`)
  }
  for (const selector of ['.dcp-page-foot', '.dcp-card-head', '.dcp-lib-cols', '.dcp-mcp .dcp-mcp-body']) {
    assert.ok(rule(selector).includes('var(--dcp-l1)'), `${selector} is an inside divider, so it stays faint`)
  }
  assert.ok(CSS.includes('--dcp-accent-ink:color-mix(in srgb,var(--dcp-accent) 84%,var(--dcp-ink))'), 'icons and focus use the darker accent')
  assert.ok(CSS.includes('outline:2px solid var(--dcp-accent-ink)'), 'focus indicators stay visible')
  assert.equal(CSS.includes('outline:2px solid var(--dcp-accent)'), false)
  assert.ok(CSS.includes('--dcp-radius:10px;--dcp-control-radius:8px;'), 'the kit radii')
  const tokens = CSS.slice(CSS.indexOf(':where(.dcp-root,.dcp-pop,.dcp-chip-btn){')).split('}')[0]
  for (const token of ['--dcp-dur:', '--dcp-ease:']) {
    assert.ok(tokens.includes(token), `${token} must reach the portalled popover and the composer chip`)
  }
  assert.ok(rule('.dcp-sections').includes('flex-wrap:nowrap'), 'a wrapped row would leave a floating underline')
  assert.ok(CSS.includes('.dcp-facets-open{display:none}'), 'the folded column cannot be reopened where it is hidden')
  assert.ok(rule('.dcp-pop-foot').includes('var(--dcp-l1)'), 'a divider inside the popover stays faint')
  assert.ok(rule('.dcp-group-title').includes('font-size:14px'), 'group titles read at the kit body size')
  assert.ok(rule('.dcp-stat-value').includes('font-size:17px'))
  assert.equal(CSS.includes('inset 3px'), false, 'selection rails stay 2px')
})

test('new styling remains component-scoped, portal-safe and motion-aware', () => {
  assert.ok(CSS.includes(':where(.dcp-root,.dcp-pop,.dcp-chip-btn){'))
  assert.ok(CSS.includes('.dcp-stack>span,.dcp-legend-item>i{background:'))
  assert.ok(CSS.includes('[data-kind="plugin"]{--dcp-series:var(--dcp-card-ink)}'), 'the chart hue is the section colour')
  assert.equal(CSS.includes('[data-kind="mcp"]{--dcp-series:color-mix(in srgb,var(--dcp-card-hue)'), false, 'a second, similar green in the legend is a trap')
  assert.ok(CSS.includes('[data-kind="mcp"]{--dcp-series:color-mix(in srgb,var(--dcp-ink-3) 70%,var(--dcp-ink))}'), 'the other series are neutral shades')
  assert.ok(CSS.includes('.dcp-page-mark{display:flex;align-items:center;justify-content:center;flex:none;width:38px;height:38px;border:1px solid color-mix(in srgb,var(--dcp-card-ink) 32%'), 'the mark follows the section it shows')
  assert.ok(CSS.includes('.dcp-page{--dcp-card-ink:color-mix(in srgb,var(--dcp-card-hue) 80%,var(--dcp-ink));'), 'every card edge is mixed from a readable variant of its hue')
  assert.ok(CSS.includes('[data-tone="info"]{--dcp-tone:var(--dcp-ink-3)}'), 'login information is a neutral note, not a state')
  assert.ok(CSS.includes(':where(.dcp-callout){--dcp-tone:var(--dcp-ink-3)}'), 'a callout without a tone is neutral')
  assert.ok(CSS.includes('.dcp-sidebar-icon{display:inline-flex;color:inherit}'), 'sidebar logo follows host text colour')
  assert.equal(CSS.includes('.dcp-chip-btn>.dcp-chip-icon{color:'), false, 'composer logo must not have a separate brand colour')
  assert.equal(CSS.includes(':is(span,i)'), false, 'kind colours must not fill arbitrary source text')
  assert.ok(CSS.includes('.dcp-root :where(button){font:inherit;color:inherit}'), 'reset must not outrank component colour/font rules')
  assert.ok(CSS.includes('prefers-reduced-motion:reduce'))
  assert.ok(CSS.includes('@container dcp (max-width:820px)'))
  assert.ok(CSS.includes('.dcp-lib-scroll>*{flex:none}'))
  assert.ok(CSS.includes('.dcp-facets>*{flex:none}'))
  assert.ok(CSS.includes('.dcp-group-toggle{flex-basis:100%}'))
  const metricKeys = Object.keys(DICT.en).filter(key => key.startsWith('metric.'))
  assert.ok(metricKeys.every(key => typeof DICT.zh[key] === 'string'))
})

console.log(`ok - ${passed} panel UI regressions passed (no browser rendering claimed)`)
