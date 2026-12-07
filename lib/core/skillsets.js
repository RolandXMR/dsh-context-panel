/**
 * Skillset definitions: validation and name matching. Pure functions only, so
 * the Host, the tests, and (by copy) the browser bundle agree on one meaning.
 *
 * A skillset is `{ id, title, enabled, rest, include }`:
 * - `id` is a lowercase name such as `bytedance`;
 * - `enabled` is whether new sessions start with it on;
 * - `include` lists skill names or globs (`*` matches any run of characters);
 * - `rest: true` makes it the catch-all ("General"): it also holds every skill
 *   that no other skillset includes. At most one skillset may be the rest.
 *
 * A skill is listed in a session when it belongs to an active skillset or to
 * no skillset at all. Every other skill is hidden.
 *
 * Session overrides map skillset ids to on/off. The key `*` is a preset:
 * `{ '*': true }` is "All" and `{ '*': false }` is "None"; an explicit id
 * still wins over `*`.
 *
 * @module dsh-context-panel/core/skillsets
 */

/** Built-in presets; these words cannot be skillset ids. */
export const PRESETS = Object.freeze(['all', 'none'])
export const ALL_KEY = '*'

export const SKILLSET_ID = /^[a-z0-9][a-z0-9_-]{0,47}$/u
const PATTERN = /^[a-z0-9*?][a-z0-9*?_-]{0,99}$/u

/**
 * Validate raw skillset definitions.
 * @param {unknown} raw - the `skillsets` config value.
 * @returns {{ skillsets: Array<{id: string, title: string, enabled: boolean, include: string[]}>, problems: string[] }}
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
    let rest = item.rest === true
    if (rest && skillsets.some(set => set.rest)) {
      problems.push(`skillset "${id}": only one skillset can hold the rest of the skills`)
      rest = false
    }
    const include = []
    for (const pattern of Array.isArray(item.include) ? item.include : []) {
      const value = typeof pattern === 'string' ? pattern.trim().toLowerCase() : ''
      if (!PATTERN.test(value)) {
        problems.push(`skillset "${id}": pattern "${String(pattern)}" is not a skill name or glob`)
        continue
      }
      if (!include.includes(value)) include.push(value)
    }
    skillsets.push(Object.freeze({
      id,
      title: typeof item.title === 'string' ? item.title.trim() : '',
      enabled: item.enabled !== false,
      rest,
      include: Object.freeze(include),
    }))
  })
  return { skillsets: Object.freeze(skillsets), problems }
}

const compiled = new Map()

/** Compile one name glob (`*` any run, `?` one character) to an anchored RegExp. */
export function patternRegExp(pattern) {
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

/**
 * Ids of the skillsets a skill belongs to, in definition order: the sets whose
 * patterns match it, or the rest set when no other set does.
 */
export function skillsetsOf(name, skillsets) {
  const ids = []
  let rest
  for (const set of skillsets) {
    if (set.rest) rest = set
    if (includes(set, name)) ids.push(set.id)
  }
  if (rest !== undefined && ids.length === 0) ids.push(rest.id)
  return ids
}

/**
 * Whether a skillset is active given a session's overrides.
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
 * Build a visibility predicate for one session, or `null` when nothing can be hidden.
 * @returns {((name: string) => boolean) | null} returns true for a hidden skill.
 */
export function hiddenPredicate(skillsets, overrides) {
  if (skillsets.every(set => isActive(set, overrides))) return null
  const active = new Set(skillsets.filter(set => isActive(set, overrides)).map(set => set.id))
  return name => {
    const ids = skillsetsOf(name, skillsets)
    return ids.length > 0 && !ids.some(id => active.has(id))
  }
}

/**
 * Which preset a session's state amounts to.
 * @returns {'default' | 'all' | 'none' | 'custom'}
 */
export function presetOf(skillsets, overrides) {
  if (Object.keys(overrides ?? {}).length === 0) return 'default'
  if (skillsets.length > 0 && skillsets.every(set => isActive(set, overrides))) return 'all'
  if (skillsets.length > 0 && skillsets.every(set => !isActive(set, overrides))) return 'none'
  return 'custom'
}
