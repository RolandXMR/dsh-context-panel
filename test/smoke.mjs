// Smoke tests for the pure parts and the skills runtime against fakes.
// Run: node test/smoke.mjs
import assert from 'node:assert/strict'
import { hiddenPredicate, matchesPattern, parseSkillsets, presetOf, skillsetsOf } from '../lib/core/skillsets.js'
import { EMPTY_VIEW, foldEvent, parseSkillsCommand, projectionDefinition, toolMeta } from '../lib/core/state.js'
import { catalogEntryTokens, estimateTokens } from '../lib/core/tokens.js'
import { SkillsRuntime } from '../lib/skills/runtime.js'
import { installMask } from '../lib/skills/mask.js'
import { createTool, searchSkills } from '../lib/skills/tool.js'
import { statusText } from '../lib/skills/format.js'

let passed = 0
const test = async (name, fn) => {
  try { await fn(); passed += 1 } catch (error) { console.error(`FAIL ${name}`); throw error }
}

const RAW = [
  { id: 'bytedance', title: 'ByteDance', enabled: false, include: ['bytedance-*', 'bytedcli'] },
  { id: 'research', title: 'Papers', enabled: false, include: ['paper-reading-workflow'] },
  { id: 'office', enabled: true, include: ['office*'] },
]

await test('parse and match', () => {
  const { skillsets, problems } = parseSkillsets([...RAW, { id: 'Bad Id' }, { id: 'office' }])
  assert.equal(skillsets.length, 3)
  assert.equal(problems.length, 2)
  assert.ok(matchesPattern('bytedance-tce', 'bytedance-*'))
  assert.ok(!matchesPattern('bytedcli-x', 'bytedcli'))
  assert.deepEqual(skillsetsOf('office-docx', skillsets), ['office'])
  const hidden = hiddenPredicate(skillsets, {})
  assert.equal(hidden('bytedance-tce'), true)
  assert.equal(hidden('dsh-doc'), false)
  assert.equal(hidden('office'), false)
  assert.equal(hiddenPredicate(skillsets, { bytedance: true, research: true }), null)
  const both = parseSkillsets([{ id: 'a', enabled: false, include: ['x-*'] }, { id: 'b', enabled: true, include: ['x-1'] }]).skillsets
  assert.equal(hiddenPredicate(both, {})('x-1'), false, 'a skill in any active set stays listed')
  assert.equal(hiddenPredicate(both, {})('x-2'), true)
})

await test('rest skillset and presets', () => {
  const { skillsets, problems } = parseSkillsets([
    { id: 'bytedance', enabled: false, include: ['bytedance-*'] },
    { id: 'general', enabled: true, rest: true, include: [] },
    { id: 'extra', rest: true, include: ['x'] },
    { id: 'all', include: [] },
  ])
  assert.equal(problems.length, 2, 'second rest set and reserved id are reported')
  assert.equal(skillsets.find(set => set.id === 'extra').rest, false)
  assert.deepEqual(skillsetsOf('bytedance-tce', skillsets), ['bytedance'])
  assert.deepEqual(skillsetsOf('dsh-doc', skillsets), ['general'])
  assert.deepEqual(skillsetsOf('x', skillsets), ['extra'], 'a skill in another set is not in the rest')
  const hidden = hiddenPredicate(skillsets, {})
  assert.equal(hidden('bytedance-tce'), true)
  assert.equal(hidden('dsh-doc'), false)
  assert.equal(hiddenPredicate(skillsets, { '*': true }), null, 'All lists everything')
  const none = hiddenPredicate(skillsets, { '*': false })
  assert.equal(none('dsh-doc'), true)
  assert.equal(none('x'), true)
  assert.equal(hiddenPredicate(skillsets, { '*': false, general: true })('dsh-doc'), false, 'an explicit id beats *')
  assert.equal(presetOf(skillsets, {}), 'default')
  assert.equal(presetOf(skillsets, { '*': true }), 'all')
  assert.equal(presetOf(skillsets, { '*': false }), 'none')
  assert.equal(presetOf(skillsets, { bytedance: true }), 'all', 'switching the off set on reaches All')
  assert.equal(presetOf(skillsets, { bytedance: false, extra: false, general: false }), 'none')
  assert.equal(presetOf(skillsets, { '*': false, general: true }), 'custom')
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
  assert.deepEqual(parseSkillsCommand('default'), { op: 'reset' })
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
  assert.ok(catalogEntryTokens({ name: 'x', description: 'y'.repeat(2000) }) < 140, 'description is cut at 500')
})

// ---- runtime + mask against a fake registry --------------------------------

const PRESET = { preset: true }
const SKILLS = ['bytedance-tce', 'bytedance-argos', 'bytedcli', 'dsh-doc', 'office-docx', 'paper-reading-workflow', 'manual-only']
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

await test('runtime, mask, command text, tool', async () => {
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
  assert.deepEqual(hiddenNames, ['bytedance-argos', 'bytedance-tce', 'bytedcli', 'manual-only', 'paper-reading-workflow'])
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
  assert.equal(described.total.count, 6)
  assert.equal(described.hidden.count, 1)
  assert.equal(described.skillsets.find(set => set.id === 'bytedance').count, 3)
  assert.equal(described.ungrouped.count, 1)
  assert.match(statusText(described), /\| `bytedance` \| on \(this session\) \| 3 \|/u)

  const tool = createTool(ctx, runtime)
  assert.match(tool.description, /`bytedance` \(ByteDance\)/u)
  const exec = { agent: parent, signal: new AbortController().signal }
  const off = await tool.execute({ action: 'disable', skillset: 'bytedance' }, exec)
  assert.deepEqual(tool.output.presentationMeta({}, off), toolMeta({ bytedance: false }))
  const listed = await tool.execute({ action: 'list' }, exec)
  assert.equal(tool.output.presentationMeta({}, listed), null)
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

console.log(`ok - ${passed} smoke tests passed`)
