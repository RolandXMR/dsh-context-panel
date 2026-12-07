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
  { id: 'bytedance', title: 'Bytedance', include: ['bytedance-*', 'bytedcli'] },
  { id: 'research', title: 'Papers', include: ['paper-reading-workflow'] },
  { id: 'default', title: 'Default', include: ['dsh-doc', 'office*', 'paper-reading-workflow'] },
]

await test('parse and match', () => {
  const { skillsets, problems } = parseSkillsets([...RAW, { id: 'Bad Id' }, { id: 'default' }, { id: 'none' }])
  assert.equal(skillsets.length, 3)
  assert.equal(problems.length, 3, 'bad id, duplicate, reserved')
  assert.deepEqual(skillsets.map(set => set.enabled), [false, false, true], 'only default starts on')
  assert.equal(parseSkillsets([{ id: 'a' }, { id: 'b' }]).skillsets.every(set => set.enabled), true, 'no default group: all start on')
  assert.ok(matchesPattern('bytedance-tce', 'bytedance-*'))
  assert.ok(!matchesPattern('bytedcli-x', 'bytedcli'))
  assert.deepEqual(skillsetsOf('office-docx', skillsets), ['default'])
  assert.deepEqual(skillsetsOf('paper-reading-workflow', skillsets), ['research', 'default'], 'a skill may be in several groups')
  assert.deepEqual(skillsetsOf('new-skill', skillsets), [], 'no catch-all')
  const hidden = hiddenPredicate(skillsets, {})
  assert.equal(hidden('bytedance-tce'), true)
  assert.equal(hidden('dsh-doc'), false)
  assert.equal(hidden('paper-reading-workflow'), false, 'listed through any selected group')
  assert.equal(hidden('new-skill'), false, 'a skill in no group is listed while a group is on')
  assert.equal(hiddenPredicate(skillsets, { '*': true }), null, 'All lists everything')
  const none = hiddenPredicate(skillsets, { '*': false })
  assert.equal(none('dsh-doc'), true)
  assert.equal(none('new-skill'), true, 'None lists nothing')
  assert.equal(hiddenPredicate(skillsets, { default: false })('new-skill'), true, 'no group selected lists nothing')
  const mixed = hiddenPredicate(skillsets, { bytedance: true })
  assert.equal(mixed('bytedance-tce'), false)
  assert.equal(mixed('office'), false, 'selections combine')
  assert.equal(presetOf(skillsets, {}), 'default')
  assert.equal(presetOf(skillsets, { '*': true }), 'all')
  assert.equal(presetOf(skillsets, { bytedance: true, research: true }), 'all')
  assert.equal(presetOf(skillsets, { '*': false }), 'none')
  assert.equal(presetOf(skillsets, { default: false }), 'none')
  assert.equal(presetOf(skillsets, { bytedance: true }), 'custom')
  assert.equal(presetOf(skillsets, { '*': false, default: true }), 'default')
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
  assert.match(statusText(described), /\| `bytedance` \| on \(this session\) \| 3 \|/u)

  const tool = createTool(ctx, runtime)
  assert.match(tool.description, /`bytedance` \(Bytedance\)/u)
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
    write(path.join(profile, 'package.json'), JSON.stringify({ dependencies: { plug: `link:${plugin}` }, dsh: { profile: { bundles: ['plug'] } } }))
    fs.mkdirSync(path.join(profile, 'node_modules'), { recursive: true })
    fs.symlinkSync(plugin, path.join(profile, 'node_modules/plug'))
    const project = path.join(root, 'repo')
    fs.mkdirSync(path.join(project, '.git'), { recursive: true })
    fs.mkdirSync(path.join(project, 'sub'), { recursive: true })

    const r = new SourceResolver({ profileDir: () => profile, home, env: {} })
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
    assert.equal(r.originOf({ name: 'x', source: 'runtime', provider: 'mystery' }).kind, 'other')
    const proj = r.originOf({ name: 'p', source: 'project-dsh', provider: 'filesystem', path: path.join(project, '.dsh/skills/p/SKILL.md') }, { cwd })
    assert.equal(proj.kind, 'project')
    assert.equal(proj.root, path.join(project, '.dsh/skills'), 'project root is the nearest .git ancestor')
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

console.log(`ok - ${passed} smoke tests passed`)
