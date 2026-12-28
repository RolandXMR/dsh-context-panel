// Smoke tests for the pure parts and the skills runtime against fakes.
// Run: node test/smoke.mjs
import assert from 'node:assert/strict'
import { UNGROUPED, hiddenPredicate, matchesPattern, parseSkillsets, presetOf, skillsetsOf } from '../lib/core/skillsets.js'
import { EMPTY_VIEW, foldEvent, parseSkillsCommand, projectionDefinition, toolMeta } from '../lib/core/state.js'
import { catalogEntryTokens, cjkCount, estimateTokens } from '../lib/core/tokens.js'
import { SkillsRuntime } from '../lib/skills/runtime.js'
import { installMask } from '../lib/skills/mask.js'
import { installSkills } from '../lib/skills/index.js'
import { installConnectors } from '../lib/connectors/index.js'
import { installTools } from '../lib/tools/index.js'
import { createTool, searchSkills } from '../lib/skills/tool.js'
import { SKILL_NAME, skillRoutes } from '../lib/skills/routes.js'

let passed = 0
const test = async (name, fn) => {
  try { await fn(); passed += 1 } catch (error) { console.error(`FAIL ${name}`); throw error }
}

const RAW = [
  { id: 'bytedance', title: 'Bytedance', include: ['bytedance-*', 'bytedcli'] },
  { id: 'research', title: 'Papers', include: ['paper-reading-workflow'] },
  { id: 'default', title: 'Default', include: ['dsh-doc', 'office*', 'paper-reading-workflow'] },
]

await test('parse and match', () => {
  const { skillsets: configured, problems } = parseSkillsets([...RAW, { id: 'Bad Id' }, { id: 'default' }, { id: 'none' }, { id: UNGROUPED.id }])
  assert.equal(configured.length, 3)
  assert.equal(problems.length, 4, 'two invalid ids, duplicate, reserved preset')
  const skillsets = [...configured, UNGROUPED]
  assert.deepEqual(skillsets.map(set => set.enabled), [false, false, true, true], 'default and ungrouped start on')
  assert.equal(parseSkillsets([{ id: 'a' }, { id: 'b' }]).skillsets.every(set => set.enabled), true, 'no default group: all start on')
  const explicit = parseSkillsets([
    { id: 'default', include: ['dsh-doc'], enabled: false },
    { id: 'authoring', include: ['skill-creator'], enabled: true },
  ]).skillsets
  assert.deepEqual(explicit.map(set => set.enabled), [false, true], 'explicit enabled flags choose new-session groups')
  const mixedEnabled = parseSkillsets([
    { id: 'default', include: [] },
    { id: 'authoring', include: [], enabled: true },
    { id: 'research', include: [] },
  ]).skillsets
  assert.deepEqual(mixedEnabled.map(set => set.enabled), [true, true, false], 'missing flags keep the legacy default-group fallback')
  const badEnabled = parseSkillsets([{ id: 'a', enabled: 'yes' }])
  assert.equal(badEnabled.problems.some(problem => problem.includes('enabled must be true or false')), true)
  assert.ok(matchesPattern('bytedance-tce', 'bytedance-*'))
  assert.ok(!matchesPattern('bytedcli-x', 'bytedcli'))
  assert.deepEqual(skillsetsOf('office-docx', skillsets), ['default'])
  assert.deepEqual(skillsetsOf('paper-reading-workflow', skillsets), ['research', 'default'], 'a skill may be in several groups')
  assert.deepEqual(skillsetsOf('new-skill', skillsets), [UNGROUPED.id])
  const { skillsets: existing } = parseSkillsets([{ id: 'ungrouped', include: ['other-skill'] }])
  assert.deepEqual(skillsetsOf('other-skill', [...existing, UNGROUPED]), ['ungrouped'])
  const hidden = hiddenPredicate(skillsets, {})
  assert.equal(hidden('bytedance-tce'), true)
  assert.equal(hidden('dsh-doc'), false)
  assert.equal(hidden('paper-reading-workflow'), false, 'listed through any selected group')
  assert.equal(hidden('new-skill'), false, 'ungrouped starts on')
  assert.equal(hiddenPredicate(skillsets, { '*': true }), null, 'All lists everything')
  const none = hiddenPredicate(skillsets, { '*': false })
  assert.equal(none('dsh-doc'), true)
  assert.equal(none('new-skill'), true, 'None lists nothing')
  const onlyUngrouped = hiddenPredicate(skillsets, { default: false })
  assert.equal(onlyUngrouped('new-skill'), false)
  assert.equal(onlyUngrouped('dsh-doc'), true)
  const withoutUngrouped = hiddenPredicate(skillsets, { '*': true, [UNGROUPED.id]: false })
  assert.equal(withoutUngrouped('new-skill'), true)
  assert.equal(withoutUngrouped('dsh-doc'), false)
  assert.equal(hiddenPredicate([UNGROUPED], {}), null, 'profiles without configured groups list everything by default')
  assert.equal(hiddenPredicate([UNGROUPED], { [UNGROUPED.id]: false })('any-skill'), true)
  const explicitWithUngrouped = [...explicit, UNGROUPED]
  assert.equal(hiddenPredicate(explicitWithUngrouped, {})('dsh-doc'), true, 'a disabled default group hides its skills')
  assert.equal(hiddenPredicate(explicitWithUngrouped, {})('skill-creator'), false, 'an enabled explicit group lists its skills')
  const mixed = hiddenPredicate(skillsets, { bytedance: true })
  assert.equal(mixed('bytedance-tce'), false)
  assert.equal(mixed('office'), false, 'selections combine')
  assert.equal(presetOf(skillsets, {}), 'default')
  assert.equal(presetOf(skillsets, { '*': true }), 'all')
  assert.equal(presetOf(skillsets, { bytedance: true, research: true }), 'all')
  assert.equal(presetOf(skillsets, { '*': false }), 'none')
  assert.equal(presetOf(skillsets, { default: false }), 'custom')
  assert.equal(presetOf(skillsets, { bytedance: true }), 'custom')
  assert.equal(presetOf(skillsets, { '*': false, default: true }), 'custom')
  assert.equal(presetOf(skillsets, { '*': false, default: true, [UNGROUPED.id]: true }), 'default')
})

await test('command parsing', () => {
  assert.deepEqual(parseSkillsCommand(''), { op: 'status' })
  assert.deepEqual(parseSkillsCommand(' on bytedance, research '), { op: 'on', ids: ['bytedance', 'research'] })
  assert.deepEqual(parseSkillsCommand('off Bytedance'), { op: 'off', ids: ['bytedance'] })
  assert.equal(parseSkillsCommand('on').op, 'invalid')
  assert.equal(parseSkillsCommand('frobnicate').op, 'invalid')
  assert.deepEqual(parseSkillsCommand('all'), { op: 'all' })
  assert.deepEqual(parseSkillsCommand('None'), { op: 'none' })
  assert.deepEqual(parseSkillsCommand('off all'), { op: 'none' })
  assert.equal(parseSkillsCommand('default').op, 'invalid', '"default" is a group id, not a verb')
  // Logs written by the 1.0–1.1 `/skills` command still fold the same way.
  assert.deepEqual(parseSkillsCommand('enable bytedance'), { op: 'on', ids: ['bytedance'] })
  assert.deepEqual(parseSkillsCommand('disable research'), { op: 'off', ids: ['research'] })
  assert.deepEqual(parseSkillsCommand('disable all'), { op: 'none' })
  let old = projectionDefinition().init({}, 0)
  old = foldEvent(old, { type: 'command/run', data: { commandId: 'o1', name: 'skills', args: 'enable bytedance' } })
  old = foldEvent(old, { type: 'command/done', data: { commandId: 'o1', kind: 'success' } })
  assert.deepEqual(old.v.overrides, { bytedance: true }, 'an old /skills enable replays')
})

await test('route guards', () => {
  // A name the catalog can list must reach the detail route: patterns allow "_".
  for (const name of ['bytedance-tce', 'bytedance_tce', 'dsh-doc', 'a1']) assert.ok(SKILL_NAME.test(name), name)
  for (const name of ['', '-x', '.hidden', 'a b', 'a/b', '../etc/passwd', 'x'.repeat(129)]) assert.equal(SKILL_NAME.test(name), false, name)
})

await test('connector route takes one credential-free registry snapshot', async () => {
  let aborted = false
  const started = []
  const account = { key: 'mcp:notion', packageName: '@deepseek-ai/dsh-notion', copy: { title: { en: 'Notion' } }, display: { phase: 'connected', status: { en: 'Connected' }, buttons: [
    { label: { en: 'Authorize again' }, command: { kind: 'start', operation: 'connect' } },
    { command: { kind: 'start', operation: 'sign-out' }, confirm: { title: 'Private confirmation' } },
  ] }, operation: { authorizationUrl: 'https://example.invalid/private' } }
  const view = { accounts: [account] }
  const service = {
    async *watch(signal) {
      signal.addEventListener('abort', () => { aborted = true }, { once: true })
      yield view
    },
    async start(key, operation) { started.push([key, operation]); return 'operation-1' },
  }
  const { routes } = installConnectors({ get: name => name === 'connectorAccounts' ? service : undefined })
  assert.deepEqual(await routes['connectors/state']({}), { available: true, accounts: [{
    key: 'mcp:notion', packageName: '@deepseek-ai/dsh-notion', copy: { title: { en: 'Notion' } },
    display: { phase: 'connected', status: { en: 'Connected' }, notes: [] },
    control: { enabled: true, toggle: true, confirmation: { title: 'Private confirmation' } },
  }] })
  assert.equal(JSON.stringify(await routes['connectors/state']({})).includes('authorizationUrl'), false, 'actions and authorization URLs never reach the panel')
  assert.equal(aborted, true, 'the one-shot subscription is closed after the snapshot')
  await assert.rejects(routes['connectors/set']({ key: 'mcp:notion', enabled: true }), /cannot be connected/u, 'a connected account is not re-authorized by the on switch')
  await assert.rejects(routes['connectors/set']({ key: 'mcp:notion', enabled: false }), /requires confirmation/u)
  assert.deepEqual(await routes['connectors/set']({ key: 'mcp:notion', enabled: false, confirmed: true }), { ok: true, pending: true })
  assert.deepEqual(started, [['mcp:notion', 'sign-out']], 'the Host picks the disconnect button even when an MCP connector lists reauthorize first')
  const absent = installConnectors({ get: () => undefined })
  assert.deepEqual(await absent.routes['connectors/state']({}), { available: false, accounts: [] })
})

await test('connector state waits past the initial checking frame', async () => {
  const service = {
    async *watch() {
      yield { accounts: [{ key: 'feishu', display: { phase: 'checking', buttons: [], notes: [] } }] }
      yield { accounts: [{ key: 'feishu', display: { phase: 'connected', buttons: [], notes: [] } }] }
    },
  }
  const { routes } = installConnectors({ get: () => service })
  const state = await routes['connectors/state']({})
  assert.equal(state.accounts[0].display.phase, 'connected')
})

await test('projection fold', () => {
  const def = projectionDefinition()
  let state = def.init({}, 0)
  assert.equal(def.wire.view(state), EMPTY_VIEW)
  const same = foldEvent(state, { type: 'user/message', data: {} })
  assert.equal(same, state)
  state = foldEvent(state, { type: 'command/run', data: { commandId: 'c1', name: 'skills', args: ' on bytedance' } })
  assert.equal(def.wire.view(state).touched, false, 'not applied before done')
  state = foldEvent(state, { type: 'command/done', data: { commandId: 'c1', kind: 'success' } })
  assert.deepEqual(def.wire.view(state), { overrides: { bytedance: true }, touched: true })
  state = foldEvent(state, { type: 'command/run', data: { commandId: 'c2', name: 'skills', args: 'off research' } })
  state = foldEvent(state, { type: 'command/done', data: { commandId: 'c2', kind: 'error', text: 'x' } })
  assert.deepEqual(def.wire.view(state).overrides, { bytedance: true }, 'failed command changes nothing')
  state = foldEvent(state, { type: 'command/run', data: { commandId: 'c3', name: 'skills', args: '' } })
  assert.deepEqual(state.pending, {}, 'status command is not pending')
  state = foldEvent(state, { type: 'tool/result', data: { message: { isError: false }, meta: toolMeta({ research: true }) } })
  assert.deepEqual(def.wire.view(state).overrides, { research: true }, 'tool meta carries complete state')
  state = foldEvent(state, { type: 'tool/ptc-dispatch', data: { isError: true, meta: toolMeta({ office: false }) } })
  assert.deepEqual(def.wire.view(state).overrides, { research: true })
  state = foldEvent(state, { type: 'command/run', data: { commandId: 'c5', name: 'skills', args: 'none' } })
  state = foldEvent(state, { type: 'command/done', data: { commandId: 'c5', kind: 'success' } })
  assert.deepEqual(def.wire.view(state).overrides, { '*': false })
  state = foldEvent(state, { type: 'command/run', data: { commandId: 'c6', name: 'skills', args: 'on research' } })
  state = foldEvent(state, { type: 'command/done', data: { commandId: 'c6', kind: 'success' } })
  assert.deepEqual(def.wire.view(state).overrides, { '*': false, research: true })
  assert.deepEqual(def.stateSchema.parse(JSON.parse(JSON.stringify(state))).v.overrides, { '*': false, research: true })
  state = foldEvent(state, { type: 'command/run', data: { commandId: 'c4', name: 'skills', args: 'reset' } })
  state = foldEvent(state, { type: 'command/done', data: { commandId: 'c4', kind: 'success' } })
  assert.deepEqual(def.wire.view(state), { overrides: {}, touched: true })
  const restored = def.stateSchema.parse(JSON.parse(JSON.stringify(state)))
  assert.deepEqual(restored.v, state.v)
})

await test('token estimates', () => {
  assert.equal(estimateTokens(''), 0)
  assert.equal(estimateTokens('abcd'), 1)
  assert.equal(estimateTokens('中文'), 2)
  assert.equal(cjkCount('中文ab'), 2, 'one CJK counter for every estimate')
  assert.ok(catalogEntryTokens({ name: 'x', description: 'y'.repeat(2000) }) < 140, 'description is cut at 500')
})

// ---- runtime + mask against a fake registry --------------------------------

const PRESET = { preset: true }
const SKILLS = ['bytedance-tce', 'bytedance-argos', 'bytedcli', 'dsh-doc', 'office-docx', 'paper-reading-workflow', 'loose-skill', 'manual-only']
  .map(name => ({
    name,
    description: `Use ${name} for things`,
    invocation: { modelInvocable: name !== 'manual-only', userInvocable: true },
    source: 'user-agents',
    provider: 'fs',
  }))

function fakeRegistry() {
  const agentProviders = new Map()
  let invalidations = 0
  const registry = {
    async snapshot({ scope }) {
      if (scope !== PRESET) throw new Error('mask must read the preset scope')
      return { skills: SKILLS, complete: true }
    },
    async get(name, { scope }) {
      if (scope !== PRESET) throw new Error('get must read the preset scope')
      const skill = SKILLS.find(item => item.name === name)
      return skill === undefined ? undefined : { ...skill, content: `body of ${name}` }
    },
    // The agent's merged view: preset skills overlaid by the agent's provider.
    async view(agent) {
      const masked = await agentProviders.get(agent).list({})
      const byName = new Map(SKILLS.map(skill => [skill.name, skill]))
      for (const candidate of masked) byName.set(candidate.name, candidate)
      return [...byName.values()]
    },
    get invalidations() { return invalidations },
  }
  const agentSkills = agent => ({
    registerProvider(create) {
      const provider = create({ signal: new AbortController().signal, invalidate: () => { invalidations += 1 } })
      agentProviders.set(agent, provider)
      return () => agentProviders.delete(agent)
    },
  })
  return { registry, agentSkills, agentProviders }
}

const scopeModule = await import('../lib/core/scope.js')

await test('runtime, mask, tool', async () => {
  const { registry, agentSkills, agentProviders } = fakeRegistry()
  const states = new Map()
  const parent = { id: 'p', session: { header: {} } }
  const child = { id: 'c', session: { header: { parentSession: 'p', origin: 'subagent' } } }
  const agents = [parent, child]
  for (const agent of agents) agent.ctx = { get: name => (name === 'skills' ? agentSkills(agent) : undefined) }
  const ctx = {
    skills: registry,
    logger: { warn() {}, info() {} },
    get: name => (name === 'agents' ? { list: () => agents } : undefined),
  }
  // Pretend dsh-scope resolved: every agent's parent scope is the preset.
  const original = scopeModule.parentScopeOf
  assert.equal(typeof original, 'function')
  const runtime = new SkillsRuntime(ctx, {
    readSkillsets: () => RAW,
    stateOf: session => states.get(session),
    maskingAvailable: true,
  })
  // Patch the scope lookup used by runtime and mask through a test hook.
  globalThis.__contextPanelTestScope = PRESET

  const undo = installMask(ctx, runtime, parent)
  installMask(ctx, runtime, child)
  assert.equal(agentProviders.size, 2)
  let view = await registry.view(parent)
  const hiddenNames = view.filter(skill => skill.invocation.modelInvocable === false).map(skill => skill.name).sort()
  assert.deepEqual(hiddenNames, ['bytedance-argos', 'bytedance-tce', 'bytedcli', 'manual-only'])
  assert.equal(view.find(skill => skill.name === 'bytedance-tce').provider, 'context-panel')
  const loaded = await agentProviders.get(parent).get({ locator: 'bytedance-tce' }, {})
  assert.equal(loaded.content, 'body of bytedance-tce')
  assert.equal(loaded.invocation.userInvocable, true)

  // Parent turns bytedance on; the child follows until it changes its own.
  states.set(parent.session, { v: { overrides: { bytedance: true }, touched: true } })
  view = await registry.view(child)
  assert.ok(!view.some(skill => skill.name === 'bytedance-tce' && skill.provider === 'context-panel'))
  states.set(child.session, { v: { overrides: {}, touched: true } })
  view = await registry.view(child)
  assert.ok(view.some(skill => skill.name === 'bytedance-tce' && skill.provider === 'context-panel'))

  const described = await runtime.describe(parent)
  assert.equal(described.total.count, 7)
  assert.equal(described.hidden.count, 0, 'parent turned bytedance on: everything listed')
  assert.equal(described.preset, 'custom')
  assert.equal(described.skillsets.find(set => set.id === 'bytedance').count, 3)
  assert.equal(described.ungrouped.count, 1)
  assert.deepEqual(described.skills.find(skill => skill.name === 'loose-skill').sets, [UNGROUPED.id])
  assert.equal(described.masking, true)

  const tool = createTool(runtime)
  assert.match(tool.description, /`bytedance` \(Bytedance\)/u)
  const exec = { agent: parent, signal: new AbortController().signal }
  const off = await tool.execute({ action: 'disable', skillset: 'bytedance' }, exec)
  assert.deepEqual(tool.output.presentationMeta({}, off), toolMeta({ bytedance: false }))
  const listed = await tool.execute({ action: 'list' }, exec)
  assert.equal(tool.output.presentationMeta({}, listed), null)
  assert.match(listed.text, /`@ungrouped`: on, 1 skills/u)
  const ungroupedOff = await tool.execute({ action: 'disable', skillset: UNGROUPED.id }, exec)
  const meta = tool.output.presentationMeta({}, ungroupedOff)
  const restored = foldEvent(projectionDefinition().init(), { type: 'tool/result', data: { meta } })
  assert.deepEqual(restored.v.overrides, { bytedance: true, [UNGROUPED.id]: false })
  const load = await tool.execute({ action: 'load', name: 'bytedance-argos' }, exec)
  assert.match(load.text, /<skill_content name="bytedance-argos">/u)
  await assert.rejects(tool.execute({ action: 'enable', skillset: 'nope' }, exec), /Unknown skillset/u)
  const all = await tool.execute({ action: 'enable', skillset: 'all' }, exec)
  assert.deepEqual(tool.output.presentationMeta({}, all), toolMeta({ '*': true }))
  assert.equal((await runtime.describe(parent, undefined, { overrides: { '*': true } })).preset, 'all')
  assert.equal(searchSkills(described.skills, 'argos', 5)[0].name, 'bytedance-argos')

  undo()
  assert.equal(agentProviders.has(parent), false)
  assert.equal(runtime.masks.has(parent), false)
  delete globalThis.__contextPanelTestScope
})

await test('brief describe: the same counts, no skill entries', async () => {
  const { registry, agentSkills } = fakeRegistry()
  const states = new Map()
  const parent = { id: 'p', session: { header: {} } }
  parent.ctx = { get: name => (name === 'skills' ? agentSkills(parent) : undefined) }
  const ctx = { skills: registry, logger: { warn() {}, info() {} }, get: () => undefined }
  globalThis.__contextPanelTestScope = PRESET
  try {
    const runtime = new SkillsRuntime(ctx, { readSkillsets: () => RAW, stateOf: session => states.get(session), maskingAvailable: true })
    const full = await runtime.describe(parent)
    const brief = await runtime.describe(parent, undefined, { brief: true })
    assert.equal(brief.skills.length, 0, 'brief builds no skill entries')
    for (const key of ['total', 'listed', 'hidden', 'ungrouped']) assert.deepEqual(brief[key], full[key], key)
    assert.deepEqual(brief.skillsets.map(set => set.count), full.skillsets.map(set => set.count))
    assert.equal(brief.preset, full.preset)
    const lightSources = await runtime.describe(parent, undefined, { brief: true, sources: true })
    assert.equal(lightSources.skills.length, 0)
    assert.equal(lightSources.cwd, undefined, 'a brief view carries no paths')
  } finally {
    delete globalThis.__contextPanelTestScope
  }
})

await test('execution host: skill lookups use the selected host and its only-machine policy', async () => {
  const session = { header: { cwd: '/local/project' } }
  const agent = { id: 'h', session }
  const preset = { preset: true }
  globalThis.__contextPanelTestScope = preset
  try {
    const calls = []
    const skills = {
      async snapshot(options) { calls.push({ kind: 'snapshot', options }); return { skills: [], complete: true } },
      async get(name, options) { calls.push({ kind: 'get', name, options }); return undefined },
    }
    let ensured = 0
    const makeCtx = policy => ({
      skills,
      logger: { warn() {} },
      get: name => {
        if (name === 'workingDirectory') {
          return {
            host: value => (value === session ? { id: 'remote-1', cwd: '/srv/app' } : undefined),
            async ensure() { ensured += 1; return '/local/project' },
          }
        }
        return name === 'execHostPolicy' ? policy : undefined
      },
    })
    const options = { readSkillsets: () => [], stateOf: () => undefined, maskingAvailable: true }

    // execHostPolicy.canSwitchHosts(session) decides only-machine.
    const runtime04 = new SkillsRuntime(makeCtx({ canSwitchHosts: value => value !== session }), options)
    const described = await runtime04.describe(agent, undefined, { sources: true })
    assert.equal(ensured, 0, 'a host Session is not validated against the local disk')
    assert.equal(calls.length, 2, 'preset layer, then global layer')
    for (const call of calls) {
      assert.equal(call.options.cwd, '/srv/app')
      assert.equal(call.options.host, 'remote-1')
      assert.equal(call.options.hostIsOnlyMachine, true)
    }
    assert.equal(calls[0].options.scope, preset)
    assert.equal(calls[1].options.scope, undefined, 'the global view stays global')
    assert.equal(described.cwd, '/srv/app')
    calls.length = 0
    await runtime04.loadSkill(agent, 'bytedance-tce')
    assert.equal(calls[0].kind, 'get')
    assert.equal(calls[0].options.host, 'remote-1')
    assert.equal(calls[0].options.hostIsOnlyMachine, true)
    assert.equal(calls[0].options.scope, preset)

    // A model that may switch hosts still names the host, with no only-machine flag.
    calls.length = 0
    const runtimeSwitch = new SkillsRuntime(makeCtx({ canSwitchHosts: () => true }), options)
    await runtimeSwitch.describe(agent)
    assert.equal(calls[0].options.host, 'remote-1')
    assert.equal(Object.hasOwn(calls[0].options, 'hostIsOnlyMachine'), false)

    // Without execHostPolicy no host is treated as the agent's only machine.
    calls.length = 0
    const noPolicyCtx = {
      skills,
      logger: { warn() {} },
      get: name => name === 'workingDirectory'
        ? { host: () => ({ id: 'remote-1', cwd: '/srv/app' }) }
        : undefined,
    }
    const noPolicy = new SkillsRuntime(noPolicyCtx, options)
    await noPolicy.describe(agent)
    assert.equal(calls[0].options.host, 'remote-1')
    assert.equal(Object.hasOwn(calls[0].options, 'hostIsOnlyMachine'), false)

    // Mask reads unwrap at the preset layer with the caller's host target intact.
    let provider
    const maskCalls = []
    const maskSkills = {
      async snapshot(value) { maskCalls.push({ kind: 'snapshot', options: value }); return { skills: [], complete: true } },
      async get(name, value) { maskCalls.push({ kind: 'get', name, options: value }); return undefined },
    }
    const maskAgent = {
      id: 'masked',
      session,
      ctx: { get: name => (name === 'skills' ? { registerProvider(create) { provider = create({}); return () => {} } } : undefined) },
    }
    const maskCtx = { skills: maskSkills, logger: { warn() {} }, get: () => undefined }
    const maskRuntime = new SkillsRuntime(maskCtx, { readSkillsets: () => RAW, stateOf: () => undefined, maskingAvailable: true })
    const undo = installMask(maskCtx, maskRuntime, maskAgent)
    const signal = new AbortController().signal
    const lookup = { cwd: '/srv/app', host: 'remote-1', hostIsOnlyMachine: true, signal }
    await provider.list(lookup)
    assert.equal(maskCalls[0].kind, 'snapshot')
    assert.equal(maskCalls[0].options.cwd, '/srv/app')
    assert.equal(maskCalls[0].options.host, 'remote-1')
    assert.equal(maskCalls[0].options.hostIsOnlyMachine, true)
    assert.equal(maskCalls[0].options.signal, signal)
    assert.equal(maskCalls[0].options.scope, preset)
    await provider.get({ locator: 'bytedance-tce' }, lookup)
    assert.equal(maskCalls[1].kind, 'get')
    assert.equal(maskCalls[1].name, 'bytedance-tce')
    assert.equal(maskCalls[1].options.host, 'remote-1')
    assert.equal(maskCalls[1].options.hostIsOnlyMachine, true)
    assert.equal(maskCalls[1].options.scope, preset)
    undo()
  } finally {
    delete globalThis.__contextPanelTestScope
  }
})

await test('switch routes log one lifecycle pair, not a command', async () => {
  const { registry, agentSkills } = fakeRegistry()
  const session = {
    header: {},
    events: [],
    fold: { v: { overrides: {}, touched: false }, pending: {} },
    // The batch form of Session.append: every member is accepted before any enters the log.
    append(inputs) {
      for (const [type, data] of inputs) {
        this.events.push({ type, data })
        this.fold = foldEvent(this.fold, { type, data })
      }
    },
  }
  const agent = { id: 's1', session, ctx: { get: name => (name === 'skills' ? agentSkills(agent) : undefined) } }
  const ctx = {
    skills: registry,
    logger: { warn() {}, info() {} },
    get: name => (name === 'agents' ? { list: () => [agent] } : undefined),
  }
  globalThis.__contextPanelTestScope = PRESET
  try {
    const runtime = new SkillsRuntime(ctx, { readSkillsets: () => RAW, stateOf: target => target.fold, maskingAvailable: true })
    const routes = skillRoutes(ctx, runtime, { save: async () => {}, writable: () => true })
    const value = await routes['skills/switch']({ sessionId: 's1', skillset: 'bytedance', on: true, brief: true })
    assert.deepEqual(session.events.map(event => event.type), ['command/run', 'command/done'], 'one logged pair per switch')
    assert.equal(session.events[0].data.name, 'skills')
    assert.equal(session.events[0].data.args, 'on bytedance')
    assert.equal(session.events[1].data.kind, 'success')
    assert.deepEqual(Object.keys(session.events[0].data).sort(), ['args', 'commandId', 'name', 'source'], 'the run carries exactly the command/run payload')
    assert.deepEqual(Object.keys(session.events[1].data).sort(), ['commandId', 'kind', 'text'], 'the done carries exactly the command/done payload')
    assert.equal(session.events[1].data.text, '`bytedance` on.', 'the conversation row says what changed')
    assert.deepEqual(session.fold.v.overrides, { bytedance: true }, 'the log carries the new selection')
    assert.equal(value.skillsets.find(set => set.id === 'bytedance').active, true, 'the reply describes the new state')
    assert.equal(value.skills.length, 0, 'brief replies carry no skill entries')
    assert.equal(value.masking, true)
    assert.equal(value.skillsets.find(set => set.id === UNGROUPED.id).count, 1)
    await assert.rejects(routes['skills/switch']({ sessionId: 's1', skillset: 'nope', on: true }), /Unknown skillset/u)
    assert.equal(session.events.length, 2, 'a refused switch logs nothing')
    await assert.rejects(routes['skills/switch']({ sessionId: 'gone', skillset: 'bytedance', on: true }), /not open/u)
    assert.equal((await routes['skills/preset']({ sessionId: 's1', preset: 'none', brief: true })).preset, 'none')
    assert.equal((await routes['skills/reset']({ sessionId: 's1', brief: true })).preset, 'default')

    const off = await routes['skills/switch']({ sessionId: 's1', skillset: UNGROUPED.id, on: false })
    const replayed = projectionDefinition().stateSchema.parse(JSON.parse(JSON.stringify(session.fold)))
    assert.deepEqual(replayed.v.overrides, { [UNGROUPED.id]: false })
    assert.equal(off.skillsets.find(set => set.id === UNGROUPED.id).active, false)
    assert.equal(off.skills.find(skill => skill.name === 'loose-skill').hidden, true)
    assert.equal(off.skills.find(skill => skill.name === 'dsh-doc').hidden, false)
    assert.equal((await routes['skills/reset']({ sessionId: 's1', brief: true })).preset, 'default')

    // A pair the log refuses fails loud and logs nothing: no run without its done.
    const before = schedule(session)
    const logged = session.events.length
    const write = session.append
    session.append = inputs => {
      if (inputs.some(([type]) => type === 'command/done')) throw new Error('log is closed')
      write.call(session, inputs)
    }
    await assert.rejects(routes['skills/switch']({ sessionId: 's1', skillset: 'research', on: true, brief: true }), /log is closed/u)
    session.append = write
    assert.equal(session.events.length, logged, 'the refused pair leaves no dangling command/run')
    assert.deepEqual(schedule(session), before, 'the refused pair leaves the selection alone')

    // Prototype keys are not presets, and a refused preset opens nothing.
    for (const preset of ['constructor', 'toString', '__proto__']) {
      await assert.rejects(routes['skills/preset']({ sessionId: 's1', preset }), /preset must be/u, preset)
    }
    assert.equal(session.events.length, logged)

    // A session that cannot be opened shows the defaults, not the live session's selection.
    await routes['skills/switch']({ sessionId: 's1', skillset: UNGROUPED.id, on: false })
    assert.equal((await routes['skills/state']({ sessionId: 's1', brief: true })).preset, 'custom')
    assert.equal((await routes['skills/state']({ sessionId: 'closed', brief: true })).preset, 'default')
    assert.equal((await routes['skills/state']({ brief: true })).preset, 'default')

    // A save without a list must not wipe the definitions.
    let saved = 0
    let savedSets
    const saving = skillRoutes(ctx, runtime, { save: async sets => { saved += 1; savedSets = sets }, writable: () => true })
    await assert.rejects(saving['skills/save']({}), /must be a list/u)
    assert.equal(saved, 0)
    const flagged = [
      { id: 'default', title: 'Default', include: ['dsh-doc'], enabled: false },
      { id: 'authoring', title: 'Skill Authoring', include: ['skill-creator'], enabled: true },
    ]
    await saving['skills/save']({ skillsets: flagged })
    assert.equal(saved, 1, 'explicit new-session flags save')
    assert.deepEqual(savedSets, flagged, 'enabled flags survive validation and reach config')
    await saving['skills/save']({ skillsets: [] })
    assert.equal(saved, 2, 'an explicit empty list still saves')
  } finally {
    delete globalThis.__contextPanelTestScope
  }
})

await test('a switch invalidates the cached catalog once, after the fold', async () => {
  const { registry, agentSkills } = fakeRegistry()
  const listeners = []
  const session = {
    header: {},
    events: [],
    state: { v: { overrides: {}, touched: false }, pending: {} },
    append(inputs) {
      for (const [type, data] of inputs) {
        this.events.push({ type, data })
        this.state = foldEvent(this.state, { type, data })
        // The host drives every projection unit first, then reports the change.
        const changes = type === 'command/done' ? [{ key: 'contextPanel', val: this.state.v }] : []
        for (const listener of listeners) listener(this, changes, this.events.length)
      }
    },
  }
  const agent = { id: 's1', session }
  agent.ctx = {
    get: name => (name === 'skills' ? agentSkills(agent) : undefined),
    effect: fn => { const cleanup = fn(); return () => cleanup?.() },
  }
  const ctx = {
    skills: registry,
    logger: { warn() {}, info() {} },
    get: name => (name === 'agents' ? { list: () => [agent] } : undefined),
    on: () => () => {},
    effect: fn => { const cleanup = fn(); return () => cleanup?.() },
    tools: { register: () => () => {} },
    sessionProjections: {
      onEventChanged: listener => { listeners.push(listener); return () => {} },
    },
  }
  globalThis.__contextPanelTestScope = PRESET
  try {
    const { routes } = installSkills(ctx, {
      readSkillsets: () => RAW,
      stateOf: target => target.state,
      maskingAvailable: true,
      onConfigChange: () => {},
      config: { save: async () => {}, writable: () => true },
    })
    assert.equal(listeners.length, 1, 'one invalidation listener')
    assert.equal(registry.invalidations, 0)
    await routes['skills/switch']({ sessionId: 's1', skillset: 'bytedance', on: true, brief: true })
    assert.equal(registry.invalidations, 1, 'the switch invalidates the catalog exactly once')
    // An event that leaves the selection alone costs nothing.
    for (const listener of listeners) listener(session, [{ key: 'otherPanel', val: null }], 99)
    assert.equal(registry.invalidations, 1, 'an unrelated projection change does not invalidate')
  } finally {
    delete globalThis.__contextPanelTestScope
  }
})

await test('only a session id reaches the session controller', async () => {
  const { resolveAgent, viewingAgent } = await import('../lib/core/agents.js')
  const asked = []
  const live = { id: 'live', session: { header: {} } }
  const ctx = {
    get: name => ({
      agents: { list: () => [live] },
      sessionController: { resolveAgent: async id => { asked.push(id); return id === 'stored' ? { agent: { id } } : { error: {} } } },
    })[name],
  }
  for (const junk of [undefined, null, '', 42, {}, ['live']]) assert.equal(await resolveAgent(ctx, junk), undefined)
  assert.deepEqual(asked, [], 'junk ids never resume a session')
  assert.equal(await resolveAgent(ctx, 'live'), live)
  assert.equal((await resolveAgent(ctx, 'stored')).id, 'stored')
  assert.equal(await resolveAgent(ctx, 'gone'), undefined)
  assert.equal(await viewingAgent(ctx, {}), live, 'a profile view still falls back to a live session')
})

/** The overrides a session log produces, as the projection folds them. */
function schedule(session) {
  return session.events.reduce((state, { type, data }) => foldEvent(state, { type, data }), { v: { overrides: {}, touched: false }, pending: {} }).v
}

// ---- skill sources ------------------------------------------------------------

const { SourceResolver } = await import('../lib/skills/sources.js')
const fs = await import('node:fs')
const os = await import('node:os')
const path = await import('node:path')

await test('skill sources', async () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dcp-src-')))
  try {
    const home = path.join(root, 'home')
    const write = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text) }
    write(path.join(home, '.agents/skills/foo/SKILL.md'), '---\nname: foo\ndescription: x\n---\n')
    write(path.join(root, 'elsewhere/linked/SKILL.md'), '---\nname: linked\ndescription: x\n---\n')
    fs.symlinkSync(path.join(root, 'elsewhere/linked'), path.join(home, '.agents/skills/linked'))
    fs.mkdirSync(path.join(home, '.claude'), { recursive: true })
    fs.symlinkSync(path.join(home, '.agents/skills'), path.join(home, '.claude/skills'))
    const plugin = path.join(root, 'plugsrc')
    write(path.join(plugin, 'package.json'), JSON.stringify({ name: 'plug', version: '1.2.3' }))
    write(path.join(plugin, 'locale/en.json'), JSON.stringify({ meta: { title: 'Plug' } }))
    write(path.join(plugin, 'skills/bar/SKILL.md'), '---\nname: bar\ndescription: x\n---\n')
    const profile = path.join(root, 'profile')
    write(path.join(profile, 'package.json'), JSON.stringify({ dependencies: { plug: `link:${plugin}`, '@deepseek-ai/dsh-feishu': '0.3.0' }, dsh: { profile: { bundles: ['plug', '@deepseek-ai/dsh-feishu'] } } }))
    fs.mkdirSync(path.join(profile, 'node_modules'), { recursive: true })
    fs.symlinkSync(plugin, path.join(profile, 'node_modules/plug'))
    const feishuPackage = path.join(profile, 'node_modules/@deepseek-ai/dsh-feishu')
    write(path.join(feishuPackage, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-feishu', version: '0.3.0' }))
    write(path.join(feishuPackage, 'locale/en.json'), JSON.stringify({ meta: { title: 'Feishu' } }))
    write(path.join(feishuPackage, 'skills/feishu/SKILL.md'), '---\nname: feishu\ndescription: x\n---\n')
    const project = path.join(root, 'repo')
    fs.mkdirSync(path.join(project, '.git'), { recursive: true })
    fs.mkdirSync(path.join(project, 'sub'), { recursive: true })

    const r = new SourceResolver({ profileDir: () => profile, home, env: {} })
    const feishu = r.originOf({ name: 'feishu', source: 'bundled', provider: 'feishu', resourceBase: { kind: 'opaque', description: 'Embedded guides' } })
    assert.equal(feishu.kind, 'connector')
    assert.equal(feishu.key, 'connector:@deepseek-ai/dsh-feishu')
    assert.equal(feishu.title.en, 'Feishu')
    assert.equal(feishu.package.version, '0.3.0')
    assert.equal(r.originOf({ name: 'feishu', source: 'bundled', provider: 'another-provider', path: path.join(feishuPackage, 'skills/feishu/SKILL.md') }).kind, 'connector', 'verified package paths also identify connector skills')
    assert.equal(r.originOf({ name: 'feishu', source: 'user-agents', provider: 'feishu' }).kind, 'user', 'a same-name local skill keeps its filesystem source')
    assert.equal(r.originOf({ name: 'feishu', source: 'bundled', provider: 'unknown' }).kind, 'other', 'a skill name alone does not establish ownership')
    const noPackage = new SourceResolver({ home, env: {} })
    assert.equal(noPackage.originOf({ name: 'feishu', source: 'bundled', provider: 'feishu' }).kind, 'other', 'provider aliases require the official package to be installed')
    assert.equal(r.pluginOrigin(r.profilePackages().find(entry => entry.name === '@deepseek-ai/dsh-feishu'), feishuPackage).kind, 'plugin', 'shared Tools source helper remains unchanged')
    const cwd = path.join(project, 'sub')
    const user = r.originOf({ name: 'foo', source: 'user-agents', provider: 'filesystem', path: path.join(home, '.agents/skills/foo/SKILL.md'), resourceBase: { kind: 'directory', path: path.join(home, '.agents/skills/foo') } }, { cwd })
    assert.equal(user.kind, 'user')
    assert.equal(user.root, '~/.agents/skills')
    assert.deepEqual(user.sharedWith, ['Claude Code'])
    const linked = r.originOf({ name: 'linked', source: 'user-agents', provider: 'filesystem', path: path.join(root, 'elsewhere/linked/SKILL.md'), resourceBase: { kind: 'directory', path: path.join(home, '.agents/skills/linked') } }, { cwd })
    assert.equal(linked.kind, 'user', 'the registry source wins over where the link points')
    assert.equal(linked.linkedTo, path.join(root, 'elsewhere/linked'))
    const viaPlugin = r.originOf({ name: 'bar', source: 'bundled', provider: 'plug-skills', path: path.join(plugin, 'skills/bar/SKILL.md') })
    assert.equal(viaPlugin.kind, 'plugin')
    assert.equal(viaPlugin.key, 'plugin:plug')
    assert.equal(viaPlugin.title.en, 'Plug')
    assert.equal(viaPlugin.package.version, '1.2.3')
    assert.equal(viaPlugin.package.bundle, true)
    assert.equal(viaPlugin.package.linked, plugin, 'a link: install reports where it is developed')
    assert.equal(r.originOf({ name: 'baz', source: 'bundled', provider: 'plug' }).key, 'plugin:plug', 'provider name falls back to the package')
    const office = r.originOf({ name: 'office', source: 'bundled', provider: 'dsh-office' })
    assert.equal(office.kind, 'builtin')
    const cua = r.originOf({ name: 'computer-use', source: 'runtime', provider: 'dsh-cua' })
    assert.equal(cua.key, 'builtin:@deepseek-ai/dsh-cua')
    const resources = { kind: 'directory', path: path.join(root, 'downloaded') }
    const acl = r.originOf({ name: 'diagnose-windows-sandbox-acl', source: 'bundled', provider: 'dsh-windows-acl', resourceBase: resources })
    assert.equal(acl.key, 'builtin:@deepseek-ai/dsh-sandbox-windows-acl')
    assert.equal(r.originOf({ name: 'upstream', source: 'bundled', provider: 'upstream', path: path.join(plugin, 'skills/bar/SKILL.md'), resourceBase: resources }).key, 'plugin:plug')
    assert.equal(r.originOf({ name: 'x', source: 'runtime', provider: 'mystery' }).kind, 'other')
    assert.equal(r.originOf({ name: 'x', source: 'bundled', provider: 'unidentified' }).kind, 'other')
    const proj = r.originOf({ name: 'p', source: 'project-dsh', provider: 'filesystem', path: path.join(project, '.dsh/skills/p/SKILL.md') }, { cwd })
    assert.equal(proj.kind, 'project')
    assert.equal(proj.root, path.join(project, '.dsh/skills'), 'project root is the nearest .git ancestor')
    const customFile = r.originOf({ name: 'c', source: 'custom', provider: 'filesystem', path: path.join(root, 'extra/c/SKILL.md') })
    const customDir = r.originOf({ name: 'd', source: 'custom', provider: 'filesystem', resourceBase: { kind: 'directory', path: path.join(root, 'extra/d') } })
    assert.equal(customFile.root, path.join(root, 'extra'), 'a custom SKILL.md belongs to the folder above its own')
    assert.equal(customFile.key, customDir.key, 'one custom folder is one source, with or without a resource base')
    const roots = r.folderRoots(cwd)
    assert.deepEqual(roots.map(item => item.source), ['project-dsh', 'project-agents', 'user-dsh', 'user-agents'])
    assert.equal(roots.find(item => item.source === 'user-agents').exists, true)
    assert.equal(roots.find(item => item.source === 'project-dsh').exists, false)
    assert.equal(roots.some(item => 'path' in item), false, 'absolute paths stay on the host')
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

await test('describe with sources: layers and shadowed skills', async () => {
  const preset = { preset: true }
  const local = { name: 'office', description: 'mine', invocation: { modelInvocable: true, userInvocable: true }, source: 'user-agents', provider: 'filesystem', path: '/u/.agents/skills/office/SKILL.md' }
  const shared = { name: 'shared', description: 'plugin', invocation: { modelInvocable: true, userInvocable: true }, source: 'bundled', provider: 'dsh-office' }
  const builtinOffice = { name: 'office', description: 'built in', invocation: { modelInvocable: true, userInvocable: true }, source: 'bundled', provider: 'dsh-office' }
  const ctx = {
    skills: { async snapshot({ scope }) { return { skills: scope === preset ? [local, shared] : [builtinOffice, shared], complete: true } } },
    logger: { warn() {} },
    get: () => undefined,
  }
  globalThis.__contextPanelTestScope = preset
  try {
    const runtime = new SkillsRuntime(ctx, { readSkillsets: () => [], stateOf: () => undefined, maskingAvailable: true, sources: new SourceResolver({ home: '/u', env: {} }) })
    const agent = { id: 'a', session: { header: { cwd: '/tmp', agentPreset: 'standard' } } }
    const plain = await runtime.describe(agent)
    assert.equal(plain.skills[0].layer, undefined, 'layers only with sources')
    assert.equal(plain.skills[0].origin.kind, 'user', 'origin is always present')
    const view = await runtime.describe(agent, undefined, { sources: true })
    const office = view.skills.find(skill => skill.name === 'office')
    assert.equal(office.layer, 'preset')
    assert.equal(office.shadows.origin.kind, 'builtin', 'the user folder copy hides the built-in one')
    assert.equal(view.skills.find(skill => skill.name === 'shared').layer, 'profile')
    assert.equal(view.agentPreset, 'standard')
    assert.equal(view.layers, true)
  } finally {
    delete globalThis.__contextPanelTestScope
  }
})

// ---- tools + MCP ------------------------------------------------------------------

await test('MCP catalog route uses bounded discovery and reports failures', async () => {
  const calls = []
  let result = { ok: true, toolNames: ['search', 'fetch', 'search', 3], truncated: false, closeConfirmed: true, serverInfo: { name: 'private' } }
  const manager = { async probe(name, options) { calls.push({ name, options }); return result } }
  const { routes } = installTools({ get: name => name === 'mcpManager' ? manager : undefined, logger: { debug() {} } }, { sources: {} })
  assert.deepEqual(await routes['mcp/tools']({ name: 'notion' }), { names: ['search', 'fetch'], truncated: false })
  assert.deepEqual(calls[0], { name: 'notion', options: { timeoutMs: 15_000, maxPages: 20, maxToolNames: 200 } })
  await assert.rejects(routes['mcp/tools']({ name: '../bad' }), /Invalid server name/u)
  assert.equal(calls.length, 1)
  result = { ok: false, message: 'Discovery failed' }
  await assert.rejects(routes['mcp/tools']({ name: 'notion' }), /Discovery failed/u)
  result = { ok: true, toolNames: [], closeConfirmed: false }
  await assert.rejects(routes['mcp/tools']({ name: 'notion' }), /close its probe/u)
})

const { ToolOrigins, literalIndex, mcpParts } = await import('../lib/tools/origins.js')
const { ToolsRuntime, jsonTokens, parameterRows, plainStatus } = await import('../lib/tools/runtime.js')
const { McpControl } = await import('../lib/tools/mcp-control.js')

await test('tool origins', async () => {
  const index = literalIndex(`export default { name: 'read' }\nconst TOOL_NAME = "skillset"\ntoolName: z.string().default('workflow')\nif (x === 'grep') {}`)
  assert.equal(index.get('read'), 10)
  assert.equal(index.get('skillset'), 6)
  assert.equal(index.get('workflow'), 8)
  assert.equal(index.get('grep'), 1)
  assert.deepEqual(mcpParts('mcp__notion__search'), { server: 'notion', raw: 'search' })
  assert.deepEqual(mcpParts('mcp__my__srv__do_it', ['my__srv']), { server: 'my__srv', raw: 'do_it' }, 'known server names win')
  assert.equal(mcpParts('read'), undefined)

  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dcp-tools-')))
  try {
    const write = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text) }
    const plugin = path.join(root, 'plugsrc')
    write(path.join(plugin, 'package.json'), JSON.stringify({ name: 'plug', version: '2.0.0' }))
    write(path.join(plugin, 'locale/en.json'), JSON.stringify({ meta: { title: 'Plug' } }))
    write(path.join(plugin, 'lib/tools/a.js'), "export const tool = { name: 'plug_do' }")
    const fsTools = path.join(root, 'app.asar', 'dsh-tool-fs')
    write(path.join(fsTools, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-tool-fs', version: '0.2.2' }))
    write(path.join(fsTools, 'locale/en.json'), JSON.stringify({ meta: { title: 'tool-fs' } }))
    write(path.join(fsTools, 'lib/index.js'), "defineTool({ name: 'read' })")
    const cuaTools = path.join(root, 'app.asar', 'dsh-cua')
    write(path.join(cuaTools, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-cua' }))
    write(path.join(cuaTools, 'lib/index.js'), "installCuaTools({ name: 'cua' }); new PtcToolRegistry({ name: 'cua_run_code' })")
    const liveshare = path.join(root, 'app.asar', 'dsh-experimental-liveshare')
    write(path.join(liveshare, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-experimental-liveshare' }))
    write(path.join(liveshare, 'lib/index.js'), "const allowed = [{ name: 'read' }]")
    const sub = path.join(root, 'app.asar', 'dsh-tool-subagent')
    write(path.join(sub, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-tool-subagent' }))
    write(path.join(sub, 'lib/index.js'), "toolName: z.string().default('subagent')")
    const profile = path.join(root, 'profile')
    write(path.join(profile, 'package.json'), JSON.stringify({ dependencies: { plug: `link:${plugin}` }, dsh: { profile: { bundles: ['plug'] } } }))
    fs.mkdirSync(path.join(profile, 'node_modules'), { recursive: true })
    fs.symlinkSync(plugin, path.join(profile, 'node_modules/plug'))
    const sources = new SourceResolver({ profileDir: () => profile, home: root, env: {} })
    const candidates = [
      { name: 'plug', dir: path.join(profile, 'node_modules/plug'), layer: 'profile' },
      { name: '@deepseek-ai/dsh-experimental-liveshare', dir: liveshare, layer: 'profile' },
      { name: '@deepseek-ai/dsh-tool-fs', dir: fsTools, layer: 'preset' },
      { name: '@deepseek-ai/dsh-tool-subagent', dir: sub, layer: 'preset' },
      { name: '@deepseek-ai/dsh-tool-subagent', dir: sub, layer: 'preset', toolName: 'subagent_fork' },
    ]
    const origins = new ToolOrigins({ get: () => undefined }, sources, { candidates: () => candidates })
    const hostBase = 'file:///host/config.yml'
    const presetBase = 'file:///profile/preset.yml'
    const services = {
      loader: { entries: () => [{ options: { name: '@deepseek-ai/dsh-cua' }, fiber: { state: 2 } }] },
      agentPresets: { inspectCompositions: () => [{ modules: [{ moduleName: '@deepseek-ai/dsh-tool-fs', baseUrl: presetBase, useHostBase: true }] }] },
      pluginPackages: { packageOf(name, base) {
        if (base !== hostBase) return undefined
        if (name === '@deepseek-ai/dsh-cua') return { dir: cuaTools }
        if (name === '@deepseek-ai/dsh-tool-fs') return { dir: fsTools }
      } },
    }
    const liveOrigins = new ToolOrigins({ baseUrl: hostBase, get: name => services[name] }, sources)
    const live = liveOrigins.originsOf([
      { name: 'cua', layer: 'profile' },
      { name: 'cua_run_code', layer: 'agent' },
      { name: 'read', layer: 'preset' },
    ])
    assert.equal(live.get('cua').key, 'builtin:@deepseek-ai/dsh-cua')
    assert.equal(live.get('cua_run_code').key, 'builtin:@deepseek-ai/dsh-cua')
    assert.equal(live.get('read').key, 'builtin:@deepseek-ai/dsh-tool-fs')
    const result = origins.originsOf([
      { name: 'plug_do', layer: 'profile' },
      { name: 'read', layer: 'preset' },
      { name: 'subagent', layer: 'preset' },
      { name: 'subagent_fork', layer: 'preset' },
      { name: 'mcp__notion__search', layer: 'profile' },
      { name: 'mystery', layer: 'preset' },
      { name: 'ghost', layer: 'profile' },
    ], { servers: ['notion'], preset: 'standard' })
    assert.equal(result.get('plug_do').kind, 'plugin')
    assert.equal(result.get('plug_do').title.en, 'Plug')
    assert.equal(result.get('plug_do').package.linked, '~/plugsrc')
    assert.equal(result.get('read').key, 'builtin:@deepseek-ai/dsh-tool-fs', 'the tool package beats an experimental mention')
    assert.equal(result.get('read').title.en, 'File read and write', 'bare-id titles get a readable name')
    assert.equal(result.get('subagent').key, 'builtin:@deepseek-ai/dsh-tool-subagent')
    assert.equal(result.get('subagent_fork').key, 'builtin:@deepseek-ai/dsh-tool-subagent', 'an entry config naming the tool is exact')
    assert.equal(result.get('mcp__notion__search').kind, 'mcp')
    assert.equal(result.get('mcp__notion__search').raw, 'search')
    assert.equal(result.get('mystery').key, 'builtin:preset:standard', 'unclaimed preset tools belong to the preset')
    assert.equal(result.get('ghost').kind, 'other')
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

await test('tools runtime: layers, hidden, sent, MCP servers', async () => {
  const def = (name, description = `${name} tool`, parameters = { type: 'object', properties: { q: { type: 'string', description: 'query' } }, required: ['q'] }) => ({ name, description, parameters })
  const presetScope = { preset: true }
  const g = { browser: def('browser_call'), notion: def('mcp__notion__search'), shadowed: def('shadowed', 'global') }
  const p = { read: def('read'), shadowed: def('shadowed', 'preset'), restricted: def('restricted_one') }
  const agent = { id: 'session-a', session: { header: { cwd: '/tmp', agentPreset: 'standard' }, requestHeader: () => ({ tools: [{ name: 'browser_call' }, { name: 'read' }, { name: 'shadowed' }] }) } }
  const views = new Map([
    [undefined, [g.browser, g.notion, g.shadowed]],
    [presetScope, [g.browser, g.notion, p.shadowed, p.read, p.restricted]],
    [agent, [g.browser, g.notion, p.shadowed, p.read]],
  ])
  const fiber = { state: 2, config: { serverName: 'notion', transport: 'streamable-http', url: 'https://u:pw@mcp.example.com/mcp?token=abc', headers: { Authorization: 'bearer secret-value' } } }
  const ctx = {
    tools: {
      definitions: scope => views.get(scope) ?? [],
      get: (name, scope) => (views.get(scope) ?? views.get(undefined)).find(item => item.name === name),
    },
    get: name => (name === 'loader' ? { entries: () => [{ options: { name: '@deepseek-ai/dsh-mcp-client', id: 'panel-mcp-notion' }, fiber, disabled: false }] } : undefined),
    logger: { warn() {}, debug() {} },
  }
  globalThis.__contextPanelTestScope = presetScope
  try {
    const sources = new SourceResolver({ home: '/u', env: {} })
    const origins = new ToolOrigins(ctx, sources, { candidates: () => [] })
    const runtime = new ToolsRuntime(ctx, { sources, origins, mcpStatus: () => f => (f === fiber ? { current: () => ({ state: 'connected', toolCount: 1, connectedAt: 5 }) } : undefined) })
    const view = await runtime.describe(agent)
    const byName = new Map(view.tools.map(tool => [tool.name, tool]))
    assert.equal(byName.get('browser_call').layer, 'profile')
    assert.equal(byName.get('read').layer, 'preset')
    assert.equal(byName.get('shadowed').layer, 'preset')
    assert.equal(byName.get('shadowed').shadows, 'profile')
    assert.equal(byName.get('mcp__notion__search').sent, false)
    assert.equal(byName.get('read').sent, true)
    assert.deepEqual(view.hidden.map(tool => tool.name), ['restricted_one'])
    assert.equal(view.sent.count, 3)
    assert.equal(view.total.count, 4)
    assert.ok(byName.get('read').tokens > 5)
    assert.equal(byName.get('mcp__notion__search').origin.kind, 'mcp')

    const detail = runtime.detail(agent, 'read')
    assert.deepEqual(detail.parameters, [{ name: 'q', type: 'string', required: true, description: 'query' }])
    assert.equal(runtime.detail(agent, 'nope'), undefined)

    const legacyTools = ctx.tools
    ctx.tools = {
      registrations: { getAll: legacyTools.definitions, get: legacyTools.get },
      getAll: () => [def('run_code')],
      get: name => name === 'run_code' ? def('run_code') : undefined,
    }
    const ptcView = await runtime.describe(agent)
    const ptcByName = new Map(ptcView.tools.map(tool => [tool.name, tool]))
    assert.equal(ptcView.tools.length, 5, 'PTC bindings stay in the catalog and run_code is included')
    assert.equal(ptcView.total.count, 5, 'the program entry counts as an available tool')
    assert.equal(ptcView.sent.count, 3, 'run_code was not in this request header')
    assert.equal(ptcByName.get('run_code').sent, false)
    assert.ok(ptcByName.get('run_code').tokens > 5)
    assert.deepEqual(ptcView.hidden.map(tool => tool.name), ['restricted_one'])
    for (const tool of view.tools) assert.deepEqual(ptcByName.get(tool.name), tool, 'registered bindings are unchanged')
    assert.deepEqual(runtime.detail(agent, 'read'), detail)
    assert.equal(runtime.detail(agent, 'restricted_one').description, 'restricted_one tool')
    assert.equal(runtime.detail(agent, 'run_code')?.description, 'run_code tool', 'the PTC program entry can be inspected')

    const mcp = await runtime.servers(agent)
    assert.equal(mcp.servers.length, 1)
    const notion = mcp.servers[0]
    assert.equal(notion.name, 'notion')
    assert.equal(notion.status.state, 'connected')
    assert.equal(notion.status.toolCount, 1)
    assert.equal(notion.toolLoading, 'eager')
    assert.equal(notion.url, 'https://mcp.example.com/mcp', 'credentials and query are dropped')
    assert.deepEqual(notion.headers, ['Authorization'], 'header values never leave the host')
    assert.equal(JSON.stringify(mcp).includes('secret'), false)
    assert.equal(notion.tools[0].raw, 'search')
  } finally {
    delete globalThis.__contextPanelTestScope
  }
  assert.equal(jsonTokens({ a: 'x'.repeat(34) }) > 10, true)
  assert.deepEqual(parameterRows({ properties: { mode: { enum: ['a', 'b'] }, list: { type: 'array', items: { type: 'object', properties: {} } } } }).map(row => row.type), ['"a" | "b"', 'object[]'])
  assert.equal(plainStatus({ state: 'failed', reason: 'gave-up', lastError: 'Authorization: Bearer abcdefghijkl failed' }).lastError.includes('abcdefghijkl'), false)
})

await test('MCP controls: on/off and connect through the owning service', async () => {
  const calls = []
  const restartFiber = { state: 2, restart: async () => { calls.push(['restart-entry']) }, config: { serverName: 'notion', transport: 'streamable-http', url: 'https://mcp.example.com/mcp', headers: { Authorization: 'bearer secret-value' } } }
  const entry = { id: 'include/panel-mcp-notion', options: { name: '@deepseek-ai/dsh-mcp-client', id: 'panel-mcp-notion', disabled: false }, get disabled() { return this.options.disabled }, fiber: restartFiber }
  const managerConfig = { servers: { linear: { transport: 'streamable-http', url: 'https://l.example/mcp', headers: {}, enabled: false, toolLoading: 'on-demand' } } }
  const managerRow = { options: { name: '@deepseek-ai/dsh-mcp-manager', config: managerConfig }, fiber: {} }
  const services = {
    loader: { entries: () => [entry] },
    pluginManager: {
      listPlugins: async () => [{ entryId: 'include/panel-mcp-notion', moduleName: '@deepseek-ai/dsh-mcp-client', patchId: 'panel-mcp-notion' }],
      setPluginEnabled: async (id, enabled) => { calls.push(['plugin', id, enabled]); entry.options.disabled = !enabled; return { application: 'applied', changed: true } },
    },
    mcpManager: {
      config: { servers: { get: () => managerConfig.servers } },
      list: () => [
        { name: 'linear', configured: true, status: managerConfig.servers.linear.enabled ? { state: 'connecting', attempt: 0 } : { state: 'disabled' } },
        { name: 'figma', configured: true, status: { state: 'failed', reason: 'gave-up' } },
      ],
      restart: async name => { calls.push(['manager-restart', name]) },
    },
    configEditor: {
      entries: () => [managerRow],
      edit: async (row, change) => { const next = change(structuredClone(row.options.config), {}); calls.push(['edit', next.servers.linear.enabled]); managerConfig.servers = next.servers },
    },
  }
  const ctx = { tools: { definitions: () => [], get: () => undefined }, get: name => services[name], logger: { warn() {}, debug() {} } }
  const sources = new SourceResolver({ home: '/u', env: {} })
  const runtime = new ToolsRuntime(ctx, { sources, origins: new ToolOrigins(ctx, sources, { candidates: () => [] }), mcpStatus: () => () => ({ current: () => ({ state: 'failed', reason: 'gave-up' }) }) })
  runtime.definedIn = () => ({ kind: 'profile', file: '~/p.yml' })
  const control = new McpControl(ctx, runtime)
  const state = await runtime.servers(undefined)
  await control.annotate(state.servers)
  const by = new Map(state.servers.map(server => [server.name, server.control]))
  assert.deepEqual(by.get('notion'), { enabled: true, toggle: true, connect: true })
  assert.deepEqual(by.get('linear'), { enabled: false, toggle: true, connect: false })
  assert.deepEqual(by.get('figma'), { enabled: true, toggle: false, connect: true, note: 'plugin' })
  assert.equal(state.servers.find(server => server.name === 'linear').toolLoading, 'on-demand', 'on-demand mode reaches the client')
  assert.equal(state.servers.find(server => server.name === 'notion').toolLoading, 'eager')
  assert.equal(JSON.stringify(state).includes('secret'), false)

  assert.deepEqual(await control.run('notion', 'connect'), { ok: true, pending: false })
  await control.run('notion', 'disable')
  assert.equal(entry.disabled, true)
  await assert.rejects(control.run('notion', 'connect'), /turned off/u)
  await control.run('notion', 'enable')
  await control.run('linear', 'enable')
  assert.equal(managerConfig.servers.linear.enabled, true)
  assert.equal(managerConfig.servers.linear.url, 'https://l.example/mcp', 'other fields are kept')
  await control.run('figma', 'connect')
  await assert.rejects(control.run('figma', 'disable'), /plugin/u)
  await assert.rejects(control.run('nope', 'connect'), /not found/u)
  await assert.rejects(control.run('notion', 'explode'), /Unknown action/u)
  assert.deepEqual(calls, [['restart-entry'], ['plugin', 'include/panel-mcp-notion', false], ['plugin', 'include/panel-mcp-notion', true], ['edit', true], ['manager-restart', 'figma']])

  services.pluginManager.setPluginEnabled = async () => ({ application: 'failed', error: { code: 'unaddressable' } })
  await assert.rejects(control.run('notion', 'disable'), /cannot be switched here/u)
})

console.log(`ok - ${passed} smoke tests passed`)
