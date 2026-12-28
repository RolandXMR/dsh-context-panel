/**
 * Per-session tool and skill usage, derived from the session log only.
 *
 * The `contextPanelUsage` projection counts which tools were called and which
 * skills were loaded in this session:
 * - a top-level `tool/call` and a `tool/ptc-dispatch` inside a `run_code`
 *   program each add one call for their tool name;
 * - a successful `skill` call, a successful `skillset` call with
 *   `action: 'load'`, and a user `/name` invocation (`user/message` with
 *   `source.kind = 'skill-invocation'`) each add one use for the named skill;
 *   a failed skill call never counts.
 *
 * `pending` remembers the skill a top-level call asked for until its
 * `tool/result` settles success, and is cleared at `turn/end`. The projection
 * is host-only: the Context side card reads it through `usage/state`.
 *
 * @module dsh-context-panel/usage/state
 */

export const USAGE_PROJECTION_KEY = 'contextPanelUsage'
const STATE_VERSION = 1
/** Bound the number of names a single session can keep in the projection state. */
const MAX_ENTRIES = 400
const TOOL_NAME = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/u
const SKILL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u

/** Arguments arrive as an object (PTC dispatch) or as a JSON string (tool/call). */
function parsedArgs(value) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) return value
  if (typeof value !== 'string' || value.length === 0 || value.length > 100_000) return undefined
  try {
    const parsed = JSON.parse(value)
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

/** The skill a successful call loads: `skill {name}` or `skillset {action:'load', name}`. */
function loadedSkill(tool, args) {
  if (tool !== 'skill' && tool !== 'skillset') return undefined
  const input = parsedArgs(args)
  if (input === undefined) return undefined
  if (tool === 'skillset' && input.action !== 'load') return undefined
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  return SKILL_NAME.test(name) ? name : undefined
}

function bump(counts, name) {
  const known = Object.hasOwn(counts, name)
  if (!known && Object.keys(counts).length >= MAX_ENTRIES) return counts
  return { ...counts, [name]: (known ? counts[name] : 0) + 1 }
}

/**
 * Pure fold over one session event.
 * @returns the same state reference for unrelated events.
 */
export function foldUsageEvent(state, event) {
  const type = event?.type
  const data = event?.data
  if (data === null || typeof data !== 'object') return state
  switch (type) {
    case 'tool/call': {
      const name = typeof data.name === 'string' ? data.name : ''
      if (!TOOL_NAME.test(name)) return state
      const tools = bump(state.tools, name)
      const skill = loadedSkill(name, data.arguments)
      const callId = typeof data.callId === 'string' && data.callId !== '' && data.callId.length <= 256 ? data.callId : undefined
      if (skill === undefined || callId === undefined || callId === '__proto__' || Object.hasOwn(state.pending, callId) || Object.keys(state.pending).length >= MAX_ENTRIES) {
        return tools === state.tools ? state : { ...state, tools }
      }
      return { ...state, tools, pending: { ...state.pending, [callId]: skill } }
    }
    case 'tool/result': {
      const message = data.message !== null && typeof data.message === 'object' ? data.message : undefined
      const callId = typeof message?.source?.callId === 'string' ? message.source.callId
        : typeof message?.toolCallId === 'string' ? message.toolCallId : undefined
      if (callId === undefined || !Object.hasOwn(state.pending, callId)) return state
      const skill = state.pending[callId]
      const pending = { ...state.pending }
      delete pending[callId]
      const failed = message?.isError === true || data.isError === true || data.error !== undefined
      if (failed) return { ...state, pending }
      return { ...state, pending, skills: bump(state.skills, skill) }
    }
    case 'tool/ptc-dispatch': {
      const name = typeof data.name === 'string' ? data.name : ''
      if (!TOOL_NAME.test(name)) return state
      const tools = bump(state.tools, name)
      const skill = data.isError === true ? undefined : loadedSkill(name, data.arguments)
      if (skill === undefined) return tools === state.tools ? state : { ...state, tools }
      return { ...state, tools, skills: bump(state.skills, skill) }
    }
    case 'user/message': {
      const source = data.source
      if (source?.kind !== 'skill-invocation' || typeof source.name !== 'string') return state
      const name = source.name.trim()
      if (!SKILL_NAME.test(name)) return state
      return { ...state, skills: bump(state.skills, name) }
    }
    case 'turn/end':
      return Object.keys(state.pending).length === 0 ? state : { ...state, pending: {} }
    default:
      return state
  }
}

function countMap(value, pattern) {
  const out = {}
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [name, count] of Object.entries(value)) {
      if (Object.keys(out).length >= MAX_ENTRIES) break
      if (!pattern.test(name) || !Number.isSafeInteger(count) || count <= 0) continue
      out[name] = count
    }
  }
  return out
}

const stateSchema = {
  parse(value) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)
      || value.tools === null || typeof value.tools !== 'object' || Array.isArray(value.tools)
      || value.skills === null || typeof value.skills !== 'object' || Array.isArray(value.skills)
      || value.pending === null || typeof value.pending !== 'object' || Array.isArray(value.pending)) {
      throw new TypeError('context-panel: invalid usage projection state')
    }
    const pending = {}
    for (const [callId, skill] of Object.entries(value.pending)) {
      if (callId === '' || callId.length > 256 || callId === '__proto__' || typeof skill !== 'string' || !SKILL_NAME.test(skill)) continue
      if (Object.keys(pending).length >= MAX_ENTRIES) break
      pending[callId] = skill
    }
    return { tools: countMap(value.tools, TOOL_NAME), skills: countMap(value.skills, SKILL_NAME), pending }
  },
}

/** The `contextPanelUsage` unit: host state only, no client wire view. */
export function usageProjectionDefinition() {
  return {
    key: USAGE_PROJECTION_KEY,
    stateSchema,
    stateVersion: STATE_VERSION,
    init: () => ({ tools: {}, skills: {}, pending: {} }),
    apply: foldUsageEvent,
  }
}

/** Ranked lists of used tools and skills, for the side card. */
export function usageLists(state) {
  const list = counts => Object.entries(counts ?? {})
    .map(([name, calls]) => ({ name, calls }))
    .sort((a, b) => b.calls - a.calls || a.name.localeCompare(b.name))
  const tools = list(state?.tools)
  const skills = list(state?.skills)
  return {
    tools: { distinct: tools.length, calls: tools.reduce((sum, item) => sum + item.calls, 0), used: tools },
    skills: { distinct: skills.length, calls: skills.reduce((sum, item) => sum + item.calls, 0), used: skills },
  }
}
