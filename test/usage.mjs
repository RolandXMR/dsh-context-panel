// Usage projection and route checks: pure fold, state sanitising, ranking and the
// side card's usage/state route against fake runtimes. Run: node test/usage.mjs
import assert from 'node:assert/strict'
import { USAGE_PROJECTION_KEY, foldUsageEvent, usageLists, usageProjectionDefinition } from '../lib/usage/state.js'
import { installUsage } from '../lib/usage/index.js'
import { readFileSync } from 'node:fs'

let passed = 0
const test = async (name, fn) => {
  try { await fn(); passed += 1; console.log(`ok - ${name}`) } catch (error) { console.error(`FAIL ${name}`); throw error }
}

const init = () => usageProjectionDefinition().init({}, 0)

await test('projection definition is host-only with a versioned key and clean init', () => {
  const def = usageProjectionDefinition()
  assert.equal(def.key, USAGE_PROJECTION_KEY)
  assert.equal(def.key, 'contextPanelUsage')
  assert.equal(def.stateVersion, 1)
  assert.equal(def.wire, undefined, 'the side card reads the route, not a client wire view')
  assert.deepEqual(def.init({}, 0), { tools: {}, skills: {}, pending: {} })
  const fresh = def.init({}, 0)
  assert.equal(def.apply(fresh, { type: 'turn/start', data: {} }), fresh, 'unrelated events keep the state reference')
  assert.equal(def.apply(fresh, null), fresh)
  assert.equal(def.apply(fresh, { type: 'tool/call' }), fresh)
})

await test('top-level tool calls and PTC dispatches each count once', () => {
  const def = usageProjectionDefinition()
  let state = init()
  state = def.apply(state, { type: 'tool/call', data: { callId: 'c1', name: 'run_code', arguments: '{"code":"x"}' } })
  state = def.apply(state, { type: 'tool/call', data: { callId: 'c2', name: 'read', arguments: '{"path":"a"}' } })
  state = def.apply(state, { type: 'tool/call', data: { callId: 'c2', name: 'read', arguments: '{"path":"a"}' } })
  state = def.apply(state, { type: 'tool/ptc-dispatch-start', data: { subCallId: 'c1:ptc:1', name: 'bash', arguments: { command: 'ls' } } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:1', name: 'bash', arguments: { command: 'ls' }, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:2', name: 'bash', arguments: { command: 'pwd' }, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:3', name: 'edit', arguments: {}, isError: true } })
  const ranked = usageLists(state)
  assert.deepEqual(ranked.tools.used, [{ name: 'bash', calls: 2 }, { name: 'read', calls: 2 }, { name: 'edit', calls: 1 }, { name: 'run_code', calls: 1 }])
  assert.equal(ranked.tools.distinct, 4)
  assert.equal(ranked.tools.calls, 6)
  assert.equal(ranked.skills.distinct, 0)
})

await test('skills count only when loaded successfully', () => {
  const def = usageProjectionDefinition()
  let state = init()
  // Standard mode: tool/call skill + tool/result success.
  state = def.apply(state, { type: 'tool/call', data: { callId: 's1', name: 'skill', arguments: '{"name":"dsh-doc"}' } })
  assert.equal(usageLists(state).skills.distinct, 0, 'pending until the result arrives')
  state = def.apply(state, { type: 'tool/result', data: { message: { source: { callId: 's1' }, isError: false } } })
  assert.deepEqual(usageLists(state).skills.used, [{ name: 'dsh-doc', calls: 1 }])
  // Failed standard-mode skill call does not count as a skill use, only as a tool call.
  state = def.apply(state, { type: 'tool/call', data: { callId: 's2', name: 'skill', arguments: '{"name":"missing"}' } })
  state = def.apply(state, { type: 'tool/result', data: { message: { source: { callId: 's2' }, isError: true } } })
  // An event that carries an `error` fails even when the message itself has no isError flag.
  state = def.apply(state, { type: 'tool/call', data: { callId: 's3', name: 'skill', arguments: '{"name":"missing"}' } })
  state = def.apply(state, { type: 'tool/result', data: { message: { toolCallId: 's3' }, error: { name: 'ToolError', code: 'X' } } })
  assert.equal(usageLists(state).skills.distinct, 1)
  assert.equal(usageLists(state).tools.used.find(item => item.name === 'skill').calls, 3)
  // PTC: skill load success, skillset load success, skillset search ignored, failed skill ignored.
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'p1', name: 'skill', arguments: { name: 'session-handoff' }, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'p2', name: 'skillset', arguments: { action: 'load', name: 'bytedance-tce' }, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'p3', name: 'skillset', arguments: { action: 'search', name: 'x' }, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'p4', name: 'skill', arguments: { name: 'broken' }, isError: true } })
  // User slash invocation.
  state = def.apply(state, { type: 'user/message', data: { source: { kind: 'skill-invocation', name: 'dsh-doc', form: 'instructions' } } })
  assert.deepEqual(usageLists(state).skills.used, [
    { name: 'dsh-doc', calls: 2 },
    { name: 'bytedance-tce', calls: 1 },
    { name: 'session-handoff', calls: 1 },
  ])
  // A second tool result for the same callId cannot double count.
  const before = usageLists(state).skills.calls
  state = def.apply(state, { type: 'tool/result', data: { message: { source: { callId: 's1' }, isError: false } } })
  assert.equal(usageLists(state).skills.calls, before)
})

await test('turn/end clears pending skills and malformed names never enter state', () => {
  const def = usageProjectionDefinition()
  let state = init()
  state = def.apply(state, { type: 'tool/call', data: { callId: 'x', name: 'skill', arguments: '{"name":"dsh-doc"}' } })
  assert.deepEqual(Object.keys(state.pending), ['x'])
  state = def.apply(state, { type: 'turn/end', data: {} })
  assert.deepEqual(state.pending, {})
  state = def.apply(state, { type: 'tool/call', data: { callId: 'y', name: 'skill', arguments: '{"name":"dsh-doc"}' } })
  // A cancelled call's result never counts after turn/end.
  state = def.apply(state, { type: 'turn/end', data: {} })
  state = def.apply(state, { type: 'tool/result', data: { message: { source: { callId: 'y' }, isError: false } } })
  assert.equal(usageLists(state).skills.distinct, 0)
  for (const name of ['__proto__', '../etc', 'a b', '', 'x'.repeat(200)]) {
    state = def.apply(state, { type: 'tool/call', data: { callId: 'z', name, arguments: '{}' } })
    state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'q', name, arguments: {}, isError: false } })
    state = def.apply(state, { type: 'user/message', data: { source: { kind: 'skill-invocation', name } } })
  }
  state = def.apply(state, { type: 'tool/call', data: { callId: 'z2', name: 'skill', arguments: 'not json' } })
  state = def.apply(state, { type: 'tool/call', data: { callId: 'z3', name: 'skill', arguments: { name: '../bad' } } })
  assert.deepEqual(Object.keys(state.tools), ['skill'], 'only the real skill tool name was counted')
  assert.equal(state.tools.skill, 4)
  assert.deepEqual(state.skills, {})
  assert.equal(Object.getPrototypeOf(state.tools), Object.prototype)
  assert.equal(Object.hasOwn(state.tools, '__proto__'), false)
})

await test('state schema restores valid counts and drops junk', () => {
  const def = usageProjectionDefinition()
  const raw = {
    tools: { bash: 2, read: 1, 'bad name': 3, zero: 0, negative: -1, str: '2', 'x/y': 5 },
    skills: { 'dsh-doc': 1, 'bad name': 3, 'ok_skill': 2 },
    pending: { c1: 'dsh-doc', '': 'x', c2: 42, c3: 'bad name' },
  }
  const clean = def.stateSchema.parse(JSON.parse(JSON.stringify(raw)))
  assert.deepEqual(clean.tools, { bash: 2, read: 1 })
  assert.deepEqual(clean.skills, { 'dsh-doc': 1, ok_skill: 2 })
  assert.deepEqual(clean.pending, { c1: 'dsh-doc' })
  assert.throws(() => def.stateSchema.parse(null))
  assert.throws(() => def.stateSchema.parse({ tools: {}, skills: {} }))
  assert.throws(() => def.stateSchema.parse({ tools: [], skills: {}, pending: {} }))
})

await test('the name cap bounds projection state', () => {
  const def = usageProjectionDefinition()
  let state = init()
  for (let i = 0; i < 410; i += 1) {
    state = def.apply(state, { type: 'tool/call', data: { callId: `c${i}`, name: `tool_${i}`, arguments: '{}' } })
  }
  assert.equal(Object.keys(state.tools).length, 400)
  // An existing name still counts after the cap.
  state = def.apply(state, { type: 'tool/call', data: { callId: 'again', name: 'tool_0', arguments: '{}' } })
  assert.equal(state.tools.tool_0, 2)
  // Pending skill loads are bounded too.
  let pending = init()
  for (let i = 0; i < 410; i += 1) {
    pending = def.apply(pending, { type: 'tool/call', data: { callId: `p${i}`, name: 'skill', arguments: '{"name":"dsh-doc"}' } })
  }
  assert.equal(Object.keys(pending.pending).length, 400, 'pending skill loads stop at the name cap')
  assert.equal(usageLists(pending).skills.distinct, 0)
})

await test('usage/state route annotates usage with the live context', async () => {
  const def = usageProjectionDefinition()
  let state = init()
  state = def.apply(state, { type: 'tool/call', data: { callId: 'c1', name: 'run_code', arguments: '{}' } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:1', name: 'bash', arguments: {}, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:2', name: 'mcp__notion__search', arguments: {}, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:3', name: 'vanished_tool', arguments: {}, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:4', name: 'edit', arguments: {}, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:5', name: 'skill', arguments: { name: 'dsh-doc' }, isError: false } })
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:6', name: 'skillset', arguments: { action: 'load', name: 'bytedance-tce' }, isError: false } })
  state = def.apply(state, { type: 'user/message', data: { source: { kind: 'skill-invocation', name: 'ghost-skill' } } })

  const agent = { id: 's1', session: { header: {} } }
  let toolCalls = 0
  let skillCalls = 0
  const ctx = {
    get(name) {
      if (name === 'sessionController') return { resolveAgent: async id => id === 's1' ? { agent } : undefined }
      return undefined
    },
  }
  const handle = { stateOf(session) { assert.equal(session, agent.session); return state } }
  const toolsState = async body => {
    assert.equal(body.sessionId, 's1')
    toolCalls += 1
    return {
      total: { count: 47, tokens: 4000 },
      tools: [
        { name: 'bash', origin: { kind: 'builtin', title: { en: 'Bash', zh: 'Bash' }, package: { name: '@deepseek-ai/dsh-tool-bash' } }, layer: 'profile', tokens: 120, description: 'Run a shell command' },
        { name: 'mcp__notion__search', origin: { kind: 'mcp', server: 'notion', raw: 'search', title: { en: 'notion', zh: 'notion' } }, layer: 'profile', tokens: 60, description: 'Search Notion' },
      ],
      hidden: [{ name: 'edit', origin: { kind: 'builtin', title: { en: 'Edit', zh: 'Edit' } }, tokens: 80, description: 'Edit a file', hidden: true }],
    }
  }
  const skillsState = async body => {
    assert.equal(body.sessionId, 's1')
    assert.notEqual(body.brief, true, 'the skills rows carry hidden/groups/tokens, so the full view is read')
    skillCalls += 1
    return {
      listed: { count: 22, tokens: 1500 },
      hidden: { count: 10, tokens: 500 },
      total: { count: 32, tokens: 2000 },
      preset: 'custom',
      skillsets: [
        { id: 'default', title: 'Default', active: true },
        { id: 'design', title: 'Design', active: false },
        { id: 'research', title: 'Research', active: true },
        { id: '@ungrouped', title: 'Ungrouped', active: true },
      ],
      skills: [
        { name: 'dsh-doc', hidden: false, tokens: 90, sets: ['default'], origin: { kind: 'builtin', title: { en: 'DSH', zh: 'DSH' } }, description: 'DSH docs' },
        { name: 'bytedance-tce', hidden: true, tokens: 40, sets: ['@ungrouped'], origin: { kind: 'user', root: '~/.dsh/skills' }, description: 'TCE' },
      ],
    }
  }
  const { routes } = installUsage(ctx, { handle, toolsState, skillsState })
  const value = await routes['usage/state']({ sessionId: 's1' })
  assert.equal(value.sessionId, 's1')
  assert.equal(value.tools.distinct, 7)
  assert.equal(value.tools.calls, 7)
  const byTool = Object.fromEntries(value.tools.used.map(item => [item.name, item]))
  assert.equal(byTool.bash.kind, 'builtin')
  assert.equal(byTool.bash.origin.title.en, 'Bash', 'the raw origin travels so the card can label it in the UI language')
  assert.equal(byTool.bash.source, undefined, 'source is not flattened lossily')
  assert.equal(byTool.bash.layer, 'profile')
  assert.equal(byTool.bash.restricted, false)
  assert.equal(byTool.bash.tokens, 120)
  assert.equal(byTool.bash.description, 'Run a shell command')
  assert.equal(byTool.bash.gone, undefined)
  assert.equal(byTool.mcp__notion__search.kind, 'mcp')
  assert.equal(byTool.mcp__notion__search.origin.server, 'notion')
  assert.equal(byTool.edit.restricted, true)
  assert.equal(byTool.vanished_tool.gone, true)
  assert.deepEqual(value.skills.used, [
    { name: 'bytedance-tce', calls: 1, tokens: 40, description: 'TCE', hidden: true, kind: 'user', groups: [], origin: { kind: 'user', root: '~/.dsh/skills' } },
    { name: 'dsh-doc', calls: 1, tokens: 90, description: 'DSH docs', hidden: false, kind: 'builtin', groups: ['Default'], origin: { kind: 'builtin', title: { en: 'DSH', zh: 'DSH' } } },
    { name: 'ghost-skill', calls: 1, gone: true },
  ])
  assert.deepEqual(value.context.tools, { available: 47, tokens: 4000 })
  assert.deepEqual(value.context.skills, {
    listed: 22, hidden: 10, total: 32, tokens: 1500, preset: 'custom', groups: ['Default', 'Research'],
  })

  // The context summary is cached briefly; the usage counts stay fresh from the projection.
  const again = await routes['usage/state']({ sessionId: 's1' })
  assert.equal(toolCalls, 1)
  assert.equal(skillCalls, 1)
  state = def.apply(state, { type: 'tool/ptc-dispatch', data: { subCallId: 'c1:ptc:7', name: 'bash', arguments: {}, isError: false } })
  const fresh = await routes['usage/state']({ sessionId: 's1' })
  assert.equal(fresh.tools.used.find(item => item.name === 'bash').calls, 2)
  assert.equal(toolCalls, 1, 'usage changed without re-reading the context summary')
  await routes['usage/state']({ sessionId: 's1', force: true })
  assert.equal(toolCalls, 2)
  assert.equal(skillCalls, 2)
  assert.equal(again.tools.distinct, 7)
})

await test('usage/state route rejects an empty or unknown session and survives context failures', async () => {
  const agent = { id: 's1', session: {} }
  const ctx = { get(name) { return name === 'sessionController' ? { resolveAgent: async id => id === 's1' ? { agent } : undefined } : undefined } }
  const handle = { stateOf: () => ({ tools: { bash: 1 }, skills: {}, pending: {} }) }
  const { routes } = installUsage(ctx, {
    handle,
    toolsState: async () => { throw new Error('tools unavailable') },
    skillsState: async () => { throw new Error('skills unavailable') },
  })
  await assert.rejects(routes['usage/state']({}), /Open a session/)
  await assert.rejects(routes['usage/state']({ sessionId: 'nope' }), /not open/)
  const value = await routes['usage/state']({ sessionId: 's1' })
  assert.deepEqual(value.context, { tools: null, skills: null })
  assert.deepEqual(value.tools.used, [{ name: 'bash', calls: 1, unknown: true }], 'a failed catalog read never reports the item as gone')
})

await test('entry registers the usage projection and route', () => {
  const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(index.includes("usageProjectionDefinition()"))
  assert.ok(index.includes("installUsage(ctx, {"))
  assert.ok(index.includes("...usage.routes"))
  assert.ok(client.includes("call('usage/state'"))
  assert.ok(client.includes("dsh-context-panel:context"))
  assert.ok(client.includes("betterSidebar.registerTab"))
  assert.ok(client.includes("sidebar.right.pane.tab"))
  assert.ok(client.includes("const P = 'dcc'"), 'the copied kit uses its own dcc- prefix')
  assert.ok(client.includes('kitCss(KIT_CSS)'), 'the shared kit block is copied and prefixed')
})

console.log(`ok - ${passed} usage tests passed`)
