/**
 * Skill group definitions: validation and name matching. Pure functions only,
 * so the Host, the tests, and (by copy) the browser bundle agree on one meaning.
 *
 * A group ("skillset") is `{ id, title, include, enabled }`:
 * - `id` is a lowercase name such as `bytedance`;
 * - `include` lists skill names or globs (`*` matches any run of characters).
 * - `enabled` chooses whether new sessions start with the group on. When a
 *   config omits it, the legacy rule applies: the `default` group starts on,
 *   or every group when no `default` group exists.
 * Membership is only what `include` says; a skill may be in several groups.
 *
 * Selection: a session selects any number of groups. Its catalog is the union
 * of the selected groups' skills, each skill once. The built-in Ungrouped
 * group contains skills that match no configured group and always starts on.
 *
 * Session overrides map group ids to on/off. The key `*` is a preset:
 * `{ '*': true }` is "All" and `{ '*': false }` is "None"; an explicit id
 * still wins over `*`.
 *
 * @module dsh-context-panel/core/skillsets
 */

/** Built-in presets; these words cannot be group ids. */
const PRESETS = Object.freeze(['all', 'none'])
export const ALL_KEY = '*'
// Use an id outside the configurable namespace so existing groups keep their ids.
export const UNGROUPED = Object.freeze({ id: '@ungrouped', title: 'Ungrouped', enabled: true, include: Object.freeze([]) })
/** The group new sessions start with. */
const DEFAULT_ID = 'default'

export const SKILLSET_ID = /^[a-z0-9][a-z0-9_-]{0,47}$/u
const PATTERN = /^[a-z0-9*?][a-z0-9*?_-]{0,99}$/u

/**
 * Validate raw skillset definitions.
 * @param {unknown} raw - the `skillsets` config value.
 * @returns {{ skillsets: Array<{id: string, title: string, enabled: boolean, include: string[]}>, problems: string[] }}
 *   `enabled` is the resolved new-session selection: explicit when configured,
 *   otherwise the legacy default-group rule.
 */
export function parseSkillsets(raw) {
  const skillsets = []
  const problems = []
  if (raw === undefined || raw === null) return { skillsets, problems }
  if (!Array.isArray(raw)) return { skillsets, problems: ['skillsets must be a list'] }
  const seen = new Set()
  raw.forEach((item, index) => {
    if (item === null || typeof item !== 'object') {
      problems.push(`skillsets[${index}] is not an object`)
      return
    }
    const id = typeof item.id === 'string' ? item.id.trim() : ''
    if (!SKILLSET_ID.test(id)) {
      problems.push(`skillsets[${index}].id "${id}" must be lowercase letters, digits, "-" or "_"`)
      return
    }
    if (PRESETS.includes(id)) {
      problems.push(`skillset id "${id}" is reserved for the built-in preset`)
      return
    }
    if (seen.has(id)) {
      problems.push(`skillset "${id}" is defined twice`)
      return
    }
    seen.add(id)
    const include = []
    for (const pattern of Array.isArray(item.include) ? item.include : []) {
      const value = typeof pattern === 'string' ? pattern.trim().toLowerCase() : ''
      if (!PATTERN.test(value)) {
        problems.push(`skillset "${id}": pattern "${String(pattern)}" is not a skill name or glob`)
        continue
      }
      if (!include.includes(value)) include.push(value)
    }
    const enabled = typeof item.enabled === 'boolean' ? item.enabled : undefined
    if (item.enabled !== undefined && enabled === undefined) {
      problems.push(`skillset "${id}": enabled must be true or false`)
    }
    skillsets.push({
      id,
      title: typeof item.title === 'string' ? item.title.trim() : '',
      include: Object.freeze(include),
      enabled,
    })
  })
  const hasDefault = skillsets.some(set => set.id === DEFAULT_ID)
  return {
    skillsets: Object.freeze(skillsets.map(set => Object.freeze({
      id: set.id,
      title: set.title,
      include: set.include,
      enabled: typeof set.enabled === 'boolean' ? set.enabled : (hasDefault ? set.id === DEFAULT_ID : true),
    }))),
    problems,
  }
}

const compiled = new Map()

/** Compile one name glob (`*` any run, `?` one character) to an anchored RegExp. */
function patternRegExp(pattern) {
  let regex = compiled.get(pattern)
  if (regex === undefined) {
    const source = pattern.replace(/[.+^${}()|[\]\\]/gu, '\\$&').replaceAll('*', '.*').replaceAll('?', '.')
    regex = new RegExp(`^${source}$`, 'u')
    if (compiled.size > 2000) compiled.clear()
    compiled.set(pattern, regex)
  }
  return regex
}

/** Whether a skill name matches one pattern. */
export function matchesPattern(name, pattern) {
  return pattern.includes('*') || pattern.includes('?') ? patternRegExp(pattern).test(name) : name === pattern
}

function includes(set, name) {
  return set.include.some(pattern => matchesPattern(name, pattern))
}

/** Matching group ids in definition order, or the built-in group if none match. */
export function skillsetsOf(name, skillsets) {
  const ids = []
  for (const set of skillsets) {
    if (includes(set, name)) ids.push(set.id)
  }
  return ids.length === 0 ? [UNGROUPED.id] : ids
}

/**
 * Whether a group is selected given a session's overrides.
 * @param {{id: string, enabled: boolean}} set - the definition.
 * @param {Readonly<Record<string, boolean>>} overrides - session overrides by id, plus `*`.
 */
export function isActive(set, overrides) {
  const value = overrides?.[set.id]
  if (typeof value === 'boolean') return value
  const all = overrides?.[ALL_KEY]
  return typeof all === 'boolean' ? all : set.enabled
}

/**
 * Build a visibility predicate for one session, or `null` when nothing is hidden.
 * The catalog is the union of the selected groups (each skill once).
 * @returns {((name: string) => boolean) | null} returns true for a hidden skill.
 */
export function hiddenPredicate(skillsets, overrides) {
  if (skillsets.length === 0) return null
  const active = new Set(skillsets.filter(set => isActive(set, overrides)).map(set => set.id))
  if (active.size === skillsets.length) return null
  if (active.size === 0) return () => true
  return name => !skillsetsOf(name, skillsets).some(id => active.has(id))
}

/**
 * What a session's selection amounts to: every group, no group, the
 * new-session selection, or something else.
 * @returns {'all' | 'none' | 'default' | 'custom'}
 */
export function presetOf(skillsets, overrides) {
  if (skillsets.length === 0) return 'all'
  if (skillsets.every(set => isActive(set, overrides))) return 'all'
  if (skillsets.every(set => !isActive(set, overrides))) return 'none'
  if (skillsets.every(set => isActive(set, overrides) === set.enabled)) return 'default'
  return 'custom'
}
