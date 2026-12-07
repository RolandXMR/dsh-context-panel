/**
 * Skillset definitions: validation and name matching. Pure functions only, so
 * the Host, the tests, and (by copy) the browser bundle agree on one meaning.
 *
 * A skillset is `{ id, title, enabled, include }`:
 * - `id` is a lowercase name such as `bytedance`;
 * - `enabled` is whether new sessions start with it on;
 * - `include` lists skill names or globs (`*` matches any run of characters).
 *
 * A skill is listed in a session when it matches an active skillset or when it
 * matches no skillset at all. Every other skill is hidden.
 *
 * @module dsh-context-panel/core/skillsets
 */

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
    skillsets.push(Object.freeze({
      id,
      title: typeof item.title === 'string' ? item.title.trim() : '',
      enabled: item.enabled !== false,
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

/** Ids of the skillsets whose patterns match a skill name, in definition order. */
export function skillsetsOf(name, skillsets) {
  const ids = []
  for (const set of skillsets) {
    if (set.include.some(pattern => matchesPattern(name, pattern))) ids.push(set.id)
  }
  return ids
}

/**
 * Whether a skillset is active given a session's overrides.
 * @param {{id: string, enabled: boolean}} set - the definition.
 * @param {Readonly<Record<string, boolean>>} overrides - session overrides by id.
 */
export function isActive(set, overrides) {
  const value = overrides?.[set.id]
  return typeof value === 'boolean' ? value : set.enabled
}

/**
 * Build a visibility predicate for one session, or `null` when nothing can be hidden.
 * @returns {((name: string) => boolean) | null} returns true for a hidden skill.
 */
export function hiddenPredicate(skillsets, overrides) {
  const inactive = skillsets.filter(set => !isActive(set, overrides))
  if (inactive.length === 0) return null
  const active = skillsets.filter(set => isActive(set, overrides))
  return name => {
    let member = false
    for (const set of inactive) {
      if (set.include.some(pattern => matchesPattern(name, pattern))) { member = true; break }
    }
    if (!member) return false
    for (const set of active) {
      if (set.include.some(pattern => matchesPattern(name, pattern))) return false
    }
    return true
  }
}
