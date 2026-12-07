/**
 * Where each tool comes from.
 *
 * The tool registry keeps no owner per tool: a definition is just a name, a
 * description and a JSON schema. This module works the owner out from what is
 * observable, in this order:
 *
 * 1. `mcp__<server>__<tool>` names belong to that MCP server (exact).
 * 2. A Loader entry whose config names the tool (`toolName: subagent_fork`)
 *    owns it (exact).
 * 3. Otherwise the plugin packages that are actually running — Host entries
 *    and the session's agent preset — are searched for the tool name in their
 *    code (`name: 'read'`, `TOOL_NAME = 'skillset'`, `.default('workflow')`).
 *    The best match wins; a package of a tool's own layer is preferred.
 * 4. A preset tool nothing claims is credited to the agent preset; anything
 *    else is `other`.
 *
 * Origins use the same shape as skill origins (`kind`, `key`, `title`,
 * `package`), plus `kind: 'mcp'` with `server`. Everything is read-only,
 * cached and best effort: a failure yields `other`, never an error.
 *
 * @module dsh-context-panel/tools/origins
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'

const MCP_PREFIX = /^mcp__([A-Za-z0-9_-]{1,32}?)__(.+)$/u
const SKIP_DIRS = new Set(['node_modules', '.git', 'test', 'tests', '__tests__', 'docs', 'data', 'assets', 'fixtures', 'coverage', 'scripts'])
const MAX_FILE_BYTES = 2_000_000
const MAX_PACKAGE_BYTES = 8_000_000
const CACHE_TTL_MS = 10_000

/** English titles for built-in packages whose own English title is a bare id. */
const BUILTIN_TITLES = {
  '@deepseek-ai/dsh-tool-ask-user': 'Ask the user',
  '@deepseek-ai/dsh-tool-bash': 'Bash',
  '@deepseek-ai/dsh-tool-bash-persistent': 'Persistent Bash',
  '@deepseek-ai/dsh-tool-cordis': 'Plugin API inspection',
  '@deepseek-ai/dsh-tool-fs': 'File read and write',
  '@deepseek-ai/dsh-tool-fs-search': 'File search',
  '@deepseek-ai/dsh-tool-goal': 'Goals',
  '@deepseek-ai/dsh-tool-jobs': 'Background jobs',
  '@deepseek-ai/dsh-tool-present': 'File delivery',
  '@deepseek-ai/dsh-tool-pwsh': 'PowerShell',
  '@deepseek-ai/dsh-tool-pwsh-persistent': 'Persistent PowerShell',
  '@deepseek-ai/dsh-tool-ralph': 'Ralph loop',
  '@deepseek-ai/dsh-tool-skill': 'Skill loading',
  '@deepseek-ai/dsh-tool-subagent': 'Subagents',
  '@deepseek-ai/dsh-tool-subagent-control': 'Subagent control',
  '@deepseek-ai/dsh-tool-todo': 'To-do list',
  '@deepseek-ai/dsh-tool-web': 'Web search and fetch',
  '@deepseek-ai/dsh-tool-workflow': 'Workflows',
  '@deepseek-ai/dsh-mcp-resources': 'MCP resources',
  '@deepseek-ai/dsh-plugin-manager': 'Plugin manager',
  '@deepseek-ai/dsh-plugin-market': 'Plugin indexes',
  '@deepseek-ai/dsh-goal': 'Goals',
  '@deepseek-ai/dsh-skill': 'Skills',
  '@deepseek-ai/dsh-plan-mode': 'Plan mode',
}

function escape(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
}

/** Split `mcp__server__tool` into its parts; undefined for other names. */
export function mcpParts(name, servers) {
  const match = MCP_PREFIX.exec(String(name))
  if (match === null) return undefined
  // Server names may contain "__"; prefer a known server that prefixes the name.
  if (servers !== undefined) {
    for (const server of [...servers].sort((a, b) => b.length - a.length)) {
      const prefix = `mcp__${server.replace(/[^A-Za-z0-9_-]/gu, '_')}__`
      if (name.startsWith(prefix)) return { server, raw: name.slice(prefix.length) }
    }
  }
  return { server: match[1], raw: match[2] }
}

/** Score of one quoted literal from the code just before it. */
function contextScore(before) {
  if (/\bname\s*:\s*$|"name"\s*:\s*$/u.test(before)) return 10
  if (/\btoolName\s*:\s*$|\.default\(\s*$/u.test(before)) return 8
  if (/\w*name\w*\s*=\s*$/iu.test(before)) return 6
  return 1
}

/**
 * Index every quoted identifier-like literal of a package's code with how
 * strongly it looks like a tool name: 10 for a `name: 'x'` property, 8 for a
 * `toolName: 'x'` / `.default('x')` config default, 6 for a `…NAME = 'x'`
 * constant, 1 for any other mention.
 * @returns {Map<string, number>}
 */
export function literalIndex(text) {
  const index = new Map()
  const pattern = /(['"`])([A-Za-z][A-Za-z0-9_.:-]{1,63})\1/gu
  for (const match of text.matchAll(pattern)) {
    const literal = match[2]
    const current = index.get(literal) ?? 0
    if (current >= 10) continue
    const score = contextScore(text.slice(Math.max(0, match.index - 40), match.index))
    if (score > current) index.set(literal, score)
  }
  return index
}

/** How strongly a package's code claims a tool name (see {@link literalIndex}). */
export function claimScore(text, name) {
  return literalIndex(text).get(name) ?? 0
}

/** Small preference for packages that look like they own a tool. */
function packageBonus(packageName, toolName) {
  const bare = packageName.replace(/^@[^/]+\//u, '')
  let bonus = 0
  if (/^dsh-tool-|tools?$/u.test(bare)) bonus += 2
  if (/experimental|import|^dsh-api-|^dsh-client-/u.test(bare)) bonus -= 3
  for (const part of toolName.split(/[_-]/u)) {
    if (part.length >= 3 && bare.includes(part)) { bonus += 1; break }
  }
  return bonus
}

/** All JS sources of a package directory, bounded. */
function packageText(dir) {
  const parts = []
  let total = 0
  const walk = (current, depth) => {
    if (depth > 6 || total > MAX_PACKAGE_BYTES) return
    let entries
    try { entries = readdirSync(current, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (total > MAX_PACKAGE_BYTES) return
      const path = join(current, entry.name)
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) walk(path, depth + 1)
      } else if (/\.(?:m|c)?js$/u.test(entry.name) && !entry.name.endsWith('.d.ts')) {
        try {
          const size = statSync(path).size
          if (size > MAX_FILE_BYTES) continue
          parts.push(readFileSync(path, 'utf8'))
          total += size
        } catch { /* unreadable */ }
      }
    }
  }
  walk(dir, 0)
  return parts.join('\n')
}

export class ToolOrigins {
  /**
   * @param {any} ctx - plugin context (reads `loader`, `pluginPackages`, `agentPresets`).
   * @param {import('../skills/sources.js').SourceResolver} sources - shared package metadata.
   * @param {{ candidates?: (agent: any) => Candidate[] }} [options] - test hook.
   */
  constructor(ctx, sources, options = {}) {
    this.ctx = ctx
    this.sources = sources
    this.candidatesOf = options.candidates ?? (agent => this.liveCandidates(agent))
    /** dir → { stamp, index: Map(literal → score) }; rebuilt when the package changes. */
    this.scores = new Map()
    this.cache = { at: 0, key: '', value: new Map() }
  }

  /** Directory of a module specifier as resolved from `baseUrl`. */
  packageDir(moduleName, baseUrl) {
    const packages = this.ctx.get?.('pluginPackages')
    if (packages !== undefined && typeof packages.packageOf === 'function' && typeof baseUrl === 'string') {
      try {
        const found = packages.packageOf(moduleName, baseUrl)
        if (found?.dir) return found.dir
      } catch { /* fall back */ }
    }
    const bare = moduleName.startsWith('@') ? moduleName.split('/').slice(0, 2).join('/') : moduleName.split('/')[0]
    return this.sources.profilePackages().find(entry => entry.name === bare)?.dir
  }

  /**
   * Packages running for an agent: Host Loader entries (`layer: 'profile'`)
   * and the modules of its agent preset (`layer: 'preset'`).
   * @typedef {{ name: string, dir: string, layer: 'profile' | 'preset', toolName?: string }} Candidate
   */
  liveCandidates(agent) {
    const list = []
    const seen = new Set()
    const add = (moduleName, baseUrl, layer, config) => {
      if (typeof moduleName !== 'string' || moduleName === '' || moduleName.startsWith('cordis:')) return
      const dir = this.packageDir(moduleName, baseUrl)
      if (dir === undefined) return
      const toolName = typeof config?.toolName === 'string' ? config.toolName : undefined
      const key = `${layer}\u0000${dir}\u0000${toolName ?? ''}`
      if (seen.has(key)) return
      seen.add(key)
      list.push({ name: moduleName, dir, layer, ...(toolName ? { toolName } : {}) })
    }
    try {
      const loader = this.ctx.get?.('loader')
      for (const entry of loader?.entries?.() ?? []) {
        try {
          if (entry.options?.group || entry.disabled) continue
          if (entry.fiber === undefined || entry.fiber.state !== 2) continue
          add(entry.options?.name, entry.parent?.tree?.ctx?.baseUrl, 'profile', entry.fiber.config ?? entry.options?.config)
        } catch { /* skip this entry */ }
      }
    } catch { /* no loader */ }
    try {
      const presets = this.ctx.get?.('agentPresets')
      const inspected = agent?.ctx !== undefined ? presets?.inspectCompositions?.(agent.ctx) : presets?.inspectCompositions?.()
      for (const inspection of inspected ?? []) {
        for (const module of inspection.modules ?? []) add(module.moduleName, module.baseUrl, 'preset')
      }
    } catch { /* no presets */ }
    if (list.length === 0) {
      for (const entry of this.sources.profilePackages()) list.push({ name: entry.name, dir: entry.dir, layer: 'profile' })
    }
    return list
  }

  /** Claim score of one package for one tool name; the package index is cached until it changes. */
  score(dir, name) {
    let stamp
    try { stamp = statSync(join(dir, 'package.json')).mtimeMs } catch { stamp = 0 }
    let cached = this.scores.get(dir)
    if (cached === undefined || cached.stamp !== stamp) {
      cached = { stamp, index: literalIndex(packageText(dir)) }
      this.scores.set(dir, cached)
    }
    return cached.index.get(name) ?? 0
  }

  /**
   * Origins for a set of tools seen by one agent.
   * @param {{ name: string, layer: string }[]} tools
   * @param {{ agent?: any, servers?: string[], preset?: string | null }} [where]
   * @returns {Map<string, object>} name → origin
   */
  originsOf(tools, where = {}) {
    const key = `${where.agent?.id ?? ''}\u0000${where.preset ?? ''}\u0000${tools.map(tool => `${tool.name}:${tool.layer}`).join(',')}`
    const now = Date.now()
    if (this.cache.key === key && now - this.cache.at < CACHE_TTL_MS) return this.cache.value
    const result = new Map()
    let candidates = []
    try { candidates = this.candidatesOf(where.agent) } catch { candidates = [] }
    for (const tool of tools) {
      let origin
      try {
        origin = this.classify(tool, candidates, where)
      } catch {
        origin = undefined
      }
      result.set(tool.name, origin ?? { kind: 'other', key: 'other:unknown', title: { en: 'Unknown', zh: '未知' } })
    }
    this.cache = { at: now, key, value: result }
    return result
  }

  classify(tool, candidates, where) {
    const mcp = mcpParts(tool.name, where.servers)
    if (mcp !== undefined) {
      return { kind: 'mcp', key: `mcp:${mcp.server}`, server: mcp.server, raw: mcp.raw, title: { en: mcp.server, zh: mcp.server } }
    }
    const exact = candidates.find(candidate => candidate.toolName === tool.name)
    if (exact !== undefined) return this.packageOrigin(exact.dir)

    let best
    for (const candidate of candidates) {
      if (candidate.toolName !== undefined) continue
      const claim = this.score(candidate.dir, tool.name)
      if (claim === 0) continue
      const meta = this.sources.metaOf(candidate.dir)
      const sameLayer = (tool.layer === 'profile') === (candidate.layer === 'profile')
      const total = claim + packageBonus(meta.name, tool.name) + (sameLayer ? 3 : 0)
      if (best === undefined || total > best.total) best = { total, candidate }
    }
    if (best !== undefined && best.total >= 4) return this.packageOrigin(best.candidate.dir)
    if (tool.layer !== 'profile') {
      const preset = where.preset ?? 'default'
      return { kind: 'builtin', key: `builtin:preset:${preset}`, title: { en: `Agent preset (${preset})`, zh: `Agent 预设（${preset}）` } }
    }
    if (best !== undefined) return this.packageOrigin(best.candidate.dir)
    return undefined
  }

  /** Origin of a package directory: an installed plugin, or part of DSH. */
  packageOrigin(dir) {
    const owner = this.sources.profilePackages().find(entry => entry.dir === dir || entry.real === dir || dir.startsWith(entry.real + sep))
    const meta = this.sources.metaOf(dir)
    if (owner !== undefined) return this.sources.pluginOrigin(owner, owner.real)
    if (meta.name.startsWith('@deepseek-ai/') || isApp(dir)) {
      const en = BUILTIN_TITLES[meta.name] ?? (meta.title.en === meta.name.replace(/^@[^/]+\/(?:dsh-)?/u, '') ? humanize(meta.name) : meta.title.en)
      return { kind: 'builtin', key: `builtin:${meta.name}`, title: { en, zh: meta.title.zh ?? en }, package: { name: meta.name, version: meta.version } }
    }
    return { kind: 'plugin', key: `plugin:${meta.name}`, title: meta.title, package: { name: meta.name, version: meta.version, dir: this.sources.display(dir) } }
  }
}

function isApp(path) {
  return path.includes(`${sep}app.asar${sep}`) || path.includes(`${sep}app.asar.unpacked${sep}`)
    || (typeof process.resourcesPath === 'string' && process.resourcesPath !== '' && path.startsWith(process.resourcesPath + sep))
}

function humanize(packageName) {
  const bare = packageName.replace(/^@[^/]+\//u, '').replace(/^dsh-(?:tool-)?/u, '').replaceAll('-', ' ')
  return bare.charAt(0).toUpperCase() + bare.slice(1)
}
