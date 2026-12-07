/**
 * Per-session state, derived from the session log only.
 *
 * The state is a set of skillset overrides on top of the profile defaults,
 * e.g. `{ bytedance: true }`; `{ '*': true }` is the "All" preset and
 * `{ '*': false }` is "None". Two kinds of logged events change it:
 *
 * - a `/skills on|off|all|none|reset …` command: `command/run` records the arguments,
 *   and the change applies when the paired `command/done` reports success;
 * - a successful `skillset` tool call: its `tool/result` (or PTC
 *   `tool/ptc-dispatch`) carries the complete post-change overrides in `meta`.
 *
 * Resume, replay, and forks therefore restore the same state without any
 * plugin-owned storage. Subagents start from their parent (see skills/runtime).
 *
 * @module dsh-context-panel/core/state
 */

import { ALL_KEY } from './skillsets.js'

export const PROJECTION_KEY = 'contextPanel'
export const STATE_VERSION = 1
export const COMMAND_NAME = 'skills'
export const META_KEY = 'contextPanel'

const EMPTY_OVERRIDES = Object.freeze({})
export const EMPTY_VIEW = Object.freeze({ overrides: EMPTY_OVERRIDES, touched: false })
const EMPTY_PENDING = Object.freeze({})
const CHANGES = new Set(['on', 'off', 'all', 'none', 'reset'])

/**
 * Parse `/skills` arguments.
 * @param {string} raw - text after `/skills`.
 * @returns {{ op: 'status' } | { op: 'reset' | 'all' | 'none' } | { op: 'on' | 'off', ids: string[] } | { op: 'invalid', text: string }}
 */
export function parseSkillsCommand(raw) {
  const words = String(raw ?? '').trim().split(/[\s,]+/u).filter(Boolean)
  if (words.length === 0) return { op: 'status' }
  const verb = words[0].toLowerCase()
  if (verb === 'status' || verb === 'list' || verb === 'ls') return { op: 'status' }
  if (verb === 'reset' || verb === 'default') return { op: 'reset' }
  if (verb === 'all' || verb === 'none') return { op: verb }
  if (verb === 'on' || verb === 'enable' || verb === 'off' || verb === 'disable') {
    const ids = [...new Set(words.slice(1).map(word => word.toLowerCase()))]
    if (ids.length === 0) return { op: 'invalid', text: `Name a skillset: /skills ${verb} <id>` }
    const on = verb === 'on' || verb === 'enable'
    if (ids.includes('all')) return { op: on ? 'all' : 'none' }
    return { op: on ? 'on' : 'off', ids }
  }
  return { op: 'invalid', text: `Unknown action "${words[0]}". Use /skills, /skills on <id>, /skills off <id>, /skills all, /skills none, or /skills reset.` }
}

/** Apply a parsed command to a view; returns the same view when nothing changes. */
export function applyCommand(view, parsed) {
  if (parsed.op === 'reset') {
    return view.touched && Object.keys(view.overrides).length === 0 ? view : Object.freeze({ overrides: EMPTY_OVERRIDES, touched: true })
  }
  if (parsed.op === 'all' || parsed.op === 'none') {
    return Object.freeze({ overrides: Object.freeze({ [ALL_KEY]: parsed.op === 'all' }), touched: true })
  }
  if (parsed.op !== 'on' && parsed.op !== 'off') return view
  const value = parsed.op === 'on'
  const overrides = { ...view.overrides }
  for (const id of parsed.ids) overrides[id] = value
  return Object.freeze({ overrides: Object.freeze(overrides), touched: true })
}

/** Normalize an untrusted overrides object to `{ [id]: boolean }`. */
export function cleanOverrides(raw) {
  const out = {}
  if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      if (typeof value === 'boolean' && (key === ALL_KEY || /^[a-z0-9][a-z0-9_-]{0,47}$/u.test(key))) out[key] = value
    }
  }
  return Object.freeze(out)
}

/** The meta a successful `skillset` enable/disable writes on its tool result. */
export function toolMeta(overrides) {
  return { [META_KEY]: { overrides: { ...overrides } } }
}

function isState(value) {
  return value !== null && typeof value === 'object'
    && value.v !== null && typeof value.v === 'object'
    && value.pending !== null && typeof value.pending === 'object'
}

/**
 * Pure fold over one session event.
 * @returns the same state reference for unrelated events.
 */
export function foldEvent(state, event) {
  const type = event?.type
  const data = event?.data
  if (data === null || typeof data !== 'object') return state
  switch (type) {
    case 'command/run': {
      if (data.name !== COMMAND_NAME || typeof data.commandId !== 'string') return state
      const parsed = parseSkillsCommand(data.args)
      if (!CHANGES.has(parsed.op)) return state
      return { v: state.v, pending: { ...state.pending, [data.commandId]: String(data.args ?? '') } }
    }
    case 'command/done': {
      if (typeof data.commandId !== 'string' || !Object.hasOwn(state.pending, data.commandId)) return state
      const { [data.commandId]: args, ...rest } = state.pending
      const pending = Object.keys(rest).length === 0 ? EMPTY_PENDING : rest
      const v = data.kind === 'success' ? applyCommand(state.v, parseSkillsCommand(args)) : state.v
      return { v, pending }
    }
    case 'tool/result':
    case 'tool/ptc-dispatch': {
      const carried = data.meta?.[META_KEY]
      if (carried === null || typeof carried !== 'object') return state
      if (data.isError === true || data.message?.isError === true) return state
      return { v: Object.freeze({ overrides: cleanOverrides(carried.overrides), touched: true }), pending: state.pending }
    }
    default:
      return state
  }
}

const passthrough = {
  parse(value) {
    if (!isState(value)) throw new TypeError('context-panel: invalid projection state')
    return {
      v: Object.freeze({ overrides: cleanOverrides(value.v.overrides), touched: value.v.touched === true }),
      pending: Object.fromEntries(Object.entries(value.pending).filter(([, args]) => typeof args === 'string')),
    }
  },
}

const viewSchema = {
  parse(value) {
    if (value === null || typeof value !== 'object') throw new TypeError('context-panel: invalid projection view')
    return value
  },
}

/** The session projection unit; its client view is `{ overrides, touched }`. */
export function projectionDefinition() {
  return {
    key: PROJECTION_KEY,
    stateSchema: passthrough,
    stateVersion: STATE_VERSION,
    init: () => ({ v: EMPTY_VIEW, pending: EMPTY_PENDING }),
    apply: foldEvent,
    wire: {
      viewSchema,
      view: state => state.v,
      summary: false,
    },
  }
}
