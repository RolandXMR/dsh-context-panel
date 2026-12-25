/**
 * Where each skill comes from.
 *
 * The skill registry merges every provider into one catalog and keeps only a
 * coarse `source` label (`user-agents`, `bundled`, …) and the provider name
 * per skill. This module turns that into an origin a person recognises:
 *
 * - `builtin` — packaged with DSH (Office skills, the agent preset's dsh-doc, …).
 * - `plugin`  — an installed plugin, found from the skill file's package (or
 *               its provider name), with the plugin's title and version.
 * - `connector` — skills owned by a verified connector package, such as Feishu.
 * - `user`    — your skills folders: `~/.agents/skills` (also read by other
 *               agents when they link to it) and `~/.dsh/skills`.
 * - `project` — `<project>/.dsh/skills` and `<project>/.agents/skills` of the
 *               session's workspace.
 * - `custom`  — extra folders configured on the filesystem provider.
 * - `other`   — anything else (an unknown provider or a runtime registration).
 *
 * Everything here is read-only, cached, and best effort: a failure yields
 * `other` for that skill, never an error.
 *
 * @module dsh-context-panel/skills/sources
 */

import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve, sep } from 'node:path'

/** Registry `source` labels written by DSH's filesystem provider for folders. */
const FOLDER_SOURCES = {
  'project-dsh': { kind: 'project', rank: 1 },
  'project-agents': { kind: 'project', rank: 2 },
  custom: { kind: 'custom', rank: 3 },
  'user-dsh': { kind: 'user', rank: 4 },
  'user-agents': { kind: 'user', rank: 5 },
}

/** Built-in providers whose skill registrations may lack a package-owned path. */
const BUILTIN_PROVIDERS = {
  'dsh-office': { name: '@deepseek-ai/dsh-skill-office', title: { en: 'Office skills', zh: 'Office 技能' } },
  'dsh-official-plugins': { name: '@deepseek-ai/dsh-plugin-recommendations', title: { en: 'Plugin recommendations', zh: '插件推荐' } },
  'dsh-personalized-pages': { name: '@deepseek-ai/dsh-creation-recommendations', title: { en: 'Personalized pages', zh: '个性化页面' } },
  'dsh-badge': { name: '@deepseek-ai/dsh-skill-badge', title: { en: 'DSH badge', zh: 'DSH 徽章' } },
  'dsh-cua': { name: '@deepseek-ai/dsh-cua', title: { en: 'Computer Use', zh: '电脑操作' } },
  'dsh-windows-acl': { name: '@deepseek-ai/dsh-sandbox-windows-acl', title: { en: 'Windows Sandbox ACL', zh: 'Windows 沙箱 ACL' } },
}

/** Official connector providers may expose opaque guides and omit their package path. */
const CONNECTOR_PROVIDERS = { feishu: '@deepseek-ai/dsh-feishu' }
const CONNECTOR_PACKAGES = new Set(Object.values(CONNECTOR_PROVIDERS))

/** Better titles for built-in packages whose own title is a bare id. */
const BUILTIN_TITLES = {
  '@deepseek-ai/dsh-agent-preset': { en: 'Agent preset', zh: 'Agent 预设' },
  '@deepseek-ai/dsh-skill-badge': { en: 'DSH badge', zh: 'DSH 徽章' },
}

/** Other agents' skill folders that may be links to `~/.agents/skills`. */
const SHARED_FOLDERS = [
  ['.claude/skills', 'Claude Code'],
  ['.codex/skills', 'Codex'],
  ['.cursor/skills', 'Cursor'],
  ['.gemini/skills', 'Gemini CLI'],
  ['.config/opencode/skills', 'OpenCode'],
]

const PROFILE_TTL_MS = 5_000

function realpathOr(path) {
  try { return realpathSync(path) } catch { return resolve(path) }
}

function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return undefined }
}

function isInside(path, dir) {
  return path === dir || path.startsWith(dir.endsWith(sep) ? dir : dir + sep)
}

/** Paths packaged inside the DSH application. */
export function isAppPath(path) {
  if (path.includes(`${sep}app.asar${sep}`) || path.includes(`${sep}app.asar.unpacked${sep}`)) return true
  const resources = process.resourcesPath
  return typeof resources === 'string' && resources !== '' && isInside(path, resources)
}

export class SourceResolver {
  /**
   * @param {{ profileDir?: () => string | undefined, home?: string, env?: Record<string, string | undefined> }} [options]
   */
  constructor(options = {}) {
    this.profileDirOf = options.profileDir ?? (() => undefined)
    this.home = options.home ?? homedir()
    this.env = options.env ?? process.env
    this.packageDirs = new Map()
    this.packageMeta = new Map()
    this.origins = new Map()
    this.profileCache = { at: 0, dir: undefined, value: [] }
    this.sharedCache = { at: 0, value: [] }
  }

  /** Shorten a path under the home directory to `~/…`. */
  display(path) {
    if (typeof path !== 'string' || path === '') return undefined
    return isInside(path, this.home) ? `~${path.slice(this.home.length)}` : path
  }

  /** `$DSH_AGENTS_HOME/skills` (default `~/.agents/skills`). */
  agentsRoot() {
    return join(this.env.DSH_AGENTS_HOME || join(this.home, '.agents'), 'skills')
  }

  /** `$DSH_HOME/skills` (default `~/.dsh/skills`). */
  dshRoot() {
    return join(this.env.DSH_HOME || join(this.home, '.dsh'), 'skills')
  }

  /** Nearest ancestor of `cwd` holding `.git`, else `cwd` itself (the filesystem provider's rule). */
  projectRoot(cwd) {
    if (typeof cwd !== 'string' || cwd === '') return undefined
    let current = resolve(cwd)
    for (let depth = 0; depth < 64; depth++) {
      if (existsSync(join(current, '.git'))) return current
      const parent = dirname(current)
      if (parent === current) break
      current = parent
    }
    return resolve(cwd)
  }

  /** Folders DSH reads skills from for a workspace, whether or not they exist. */
  folderRoots(cwd) {
    const roots = []
    const project = this.projectRoot(cwd)
    if (project !== undefined) {
      roots.push({ source: 'project-dsh', kind: 'project', path: join(project, '.dsh', 'skills') })
      roots.push({ source: 'project-agents', kind: 'project', path: join(project, '.agents', 'skills') })
    }
    roots.push({ source: 'user-dsh', kind: 'user', path: this.dshRoot() })
    roots.push({ source: 'user-agents', kind: 'user', path: this.agentsRoot() })
    return roots.map(({ path, ...root }) => ({
      ...root,
      key: `folder:${root.source}`,
      display: this.display(path),
      exists: existsSync(path),
      rank: FOLDER_SOURCES[root.source].rank,
      ...(root.source === 'user-agents' ? { sharedWith: this.sharedWith(path) } : {}),
    }))
  }

  /** Other agents whose skill folder is a link to `root`. */
  sharedWith(root) {
    const now = Date.now()
    if (now - this.sharedCache.at < PROFILE_TTL_MS && this.sharedCache.root === root) return this.sharedCache.value
    const target = realpathOr(root)
    const value = []
    for (const [relative, label] of SHARED_FOLDERS) {
      const path = join(this.home, relative)
      try {
        if (lstatSync(path).isSymbolicLink() && realpathOr(path) === target) value.push(label)
      } catch { /* absent */ }
    }
    this.sharedCache = { at: now, root, value }
    return value
  }

  /** Packages installed in the profile: `{ name, dir, real, bundle, linked }`. */
  profilePackages() {
    const dir = this.profileDirOf()
    const now = Date.now()
    if (dir === this.profileCache.dir && now - this.profileCache.at < PROFILE_TTL_MS) return this.profileCache.value
    const value = []
    if (typeof dir === 'string' && dir !== '') {
      const manifest = readJson(join(dir, 'package.json')) ?? {}
      const bundles = new Set(manifest?.dsh?.profile?.bundles ?? [])
      for (const [name, spec] of Object.entries(manifest.dependencies ?? {})) {
        const packageDir = join(dir, 'node_modules', name)
        if (!existsSync(packageDir)) continue
        const linked = typeof spec === 'string' && spec.startsWith('link:') ? spec.slice('link:'.length) : undefined
        value.push({ name, dir: packageDir, real: realpathOr(packageDir), bundle: bundles.has(name), ...(linked ? { linked } : {}) })
      }
      // Longest real path first, so nested packages win over their parents.
      value.sort((a, b) => b.real.length - a.real.length)
    }
    this.profileCache = { at: now, dir, value }
    return value
  }

  /** Nearest directory at or above `path` that holds a package.json. */
  packageDirOf(path) {
    let current = path
    try { if (!statSync(current).isDirectory()) current = dirname(current) } catch { current = dirname(current) }
    const visited = []
    let found
    for (let depth = 0; depth < 12; depth++) {
      if (this.packageDirs.has(current)) { found = this.packageDirs.get(current); break }
      visited.push(current)
      if (existsSync(join(current, 'package.json'))) { found = current; break }
      const parent = dirname(current)
      if (parent === current || basename(current) === 'node_modules') { found = null; break }
      current = parent
    }
    for (const dir of visited) this.packageDirs.set(dir, found ?? null)
    return found ?? undefined
  }

  /** Name, version and localized title of a package directory. */
  metaOf(dir) {
    if (this.packageMeta.has(dir)) return this.packageMeta.get(dir)
    const manifest = readJson(join(dir, 'package.json')) ?? {}
    const name = typeof manifest.name === 'string' ? manifest.name : basename(dir)
    const titles = {}
    for (const lang of ['en', 'zh']) {
      const title = readJson(join(dir, 'locale', `${lang}.json`))?.meta?.title
      if (typeof title === 'string' && title.trim() !== '') titles[lang] = title.trim()
    }
    const fallback = name.replace(/^@[^/]+\//u, '')
    const override = BUILTIN_TITLES[name]
    const meta = {
      name,
      version: typeof manifest.version === 'string' ? manifest.version : undefined,
      title: {
        en: override?.en ?? titles.en ?? fallback,
        zh: override?.zh ?? titles.zh ?? titles.en ?? fallback,
      },
    }
    this.packageMeta.set(dir, meta)
    return meta
  }

  /** The profile package that owns a file, by real path. */
  profilePackageOf(file) {
    const real = realpathOr(file)
    return this.profilePackages().find(entry => isInside(real, entry.real) || isInside(file, entry.dir))
  }

  /**
   * Describe where one registry summary comes from.
   * @param {any} skill - `{ name, source, provider, path?, resourceBase? }`.
   * @param {{ cwd?: string }} [where]
   */
  originOf(skill, where = {}) {
    const key = [skill.provider, skill.source, skill.resourceBase?.path, skill.path, where.cwd].join('\u0000')
    const now = Date.now()
    const cached = this.origins.get(key)
    if (cached !== undefined && now - cached.at < PROFILE_TTL_MS) return cached.value
    let value
    try {
      value = this.classify(skill, where)
      // Skill-only presentation category: pluginOrigin remains unchanged for Tools callers.
      if (['plugin', 'builtin'].includes(value.kind) && CONNECTOR_PACKAGES.has(value.package?.name)) {
        value = { ...value, kind: 'connector', key: `connector:${value.package.name}` }
      }
    } catch {
      value = this.other(skill)
    }
    if (this.origins.size > 2000) this.origins.clear()
    this.origins.set(key, { at: now, value })
    return value
  }

  classify(skill, where) {
    const source = String(skill.source ?? '')
    const provider = String(skill.provider ?? '')
    const dir = skill.resourceBase?.kind === 'directory' ? skill.resourceBase.path : undefined
    const file = typeof skill.path === 'string' ? skill.path : undefined
    const folder = FOLDER_SOURCES[source]
    if (folder !== undefined) {
      // The skill's own folder (or single file); its parent is the folder DSH reads.
      const entryPath = dir ?? (file !== undefined && basename(file) === 'SKILL.md' ? dirname(file) : file)
      let root
      if (source === 'user-agents') root = this.agentsRoot()
      else if (source === 'user-dsh') root = this.dshRoot()
      else if (source === 'custom') root = entryPath === undefined ? undefined : dirname(entryPath)
      else {
        const project = this.projectRoot(where.cwd)
        root = project === undefined ? undefined : join(project, source === 'project-dsh' ? '.dsh' : '.agents', 'skills')
      }
      let linkedTo
      if (entryPath !== undefined) {
        try {
          if (lstatSync(entryPath).isSymbolicLink()) linkedTo = this.display(realpathOr(entryPath))
        } catch { /* gone */ }
      }
      return {
        kind: folder.kind,
        key: source === 'custom' ? `folder:custom:${root ?? ''}` : `folder:${source}`,
        root: this.display(root),
        ...(linkedTo !== undefined ? { linkedTo } : {}),
        ...(source === 'user-agents' ? { sharedWith: this.sharedWith(this.agentsRoot()) } : {}),
      }
    }

    // A skill can use a downloaded or temporary resource directory outside its package.
    for (const anchor of new Set([file, dir])) {
      if (anchor === undefined) continue
      const owner = this.profilePackageOf(anchor)
      if (owner !== undefined) return this.pluginOrigin(owner, owner.real)
      const packageDir = this.packageDirOf(anchor)
      if (packageDir !== undefined) {
        const meta = this.metaOf(packageDir)
        if (isAppPath(anchor) || meta.name.startsWith('@deepseek-ai/')) {
          return { kind: 'builtin', key: `builtin:${meta.name}`, title: meta.title, package: { name: meta.name, version: meta.version } }
        }
        return {
          kind: 'plugin',
          key: `plugin:${meta.name}`,
          title: meta.title,
          package: { name: meta.name, version: meta.version, dir: this.display(packageDir) },
        }
      }
      if (isAppPath(anchor)) return { kind: 'builtin', key: `builtin:${provider}`, title: { en: provider, zh: provider } }
    }

    const builtin = Object.hasOwn(BUILTIN_PROVIDERS, provider) ? BUILTIN_PROVIDERS[provider] : undefined
    if (builtin !== undefined) {
      return { kind: 'builtin', key: `builtin:${builtin.name}`, title: builtin.title, package: { name: builtin.name } }
    }
    const connectorPackage = source === 'bundled' && Object.hasOwn(CONNECTOR_PROVIDERS, provider)
      ? CONNECTOR_PROVIDERS[provider] : undefined
    const byName = this.profilePackages().find(entry => entry.name === provider || entry.name.endsWith(`/${provider}`) || entry.name === connectorPackage)
    if (byName !== undefined) return this.pluginOrigin(byName, byName.dir)
    return this.other(skill)
  }

  pluginOrigin(entry, packageDir) {
    const meta = this.metaOf(packageDir)
    return {
      kind: 'plugin',
      key: `plugin:${entry.name}`,
      title: meta.title,
      package: {
        name: entry.name,
        version: meta.version,
        bundle: entry.bundle,
        ...(entry.linked !== undefined ? { linked: this.display(resolve(this.profileDirOf() ?? '.', entry.linked)) ?? entry.linked } : {}),
      },
    }
  }

  other(skill) {
    const provider = String(skill.provider ?? '') || 'unknown'
    return { kind: 'other', key: `other:${provider}`, title: { en: provider, zh: provider } }
  }
}
