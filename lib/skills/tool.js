/**
 * Agent tool `skillset`: list skillsets, search and load hidden skills, and
 * switch a skillset for the calling session.
 *
 * The description names the defined skillsets, so it changes only when the
 * profile's definitions change; per-session state never enters the schema.
 * Enable and disable return the complete post-change overrides in the tool
 * result's `meta`, which the session projection folds (core/state.js).
 *
 * @module dsh-context-panel/skills/tool
 */

import { ALL_KEY } from '../core/skillsets.js'
import { toolMeta } from '../core/state.js'

export const TOOL_NAME = 'skillset'
const DEFAULT_LIMIT = 8
const MAX_LIMIT = 30

/** Compact token count: 950, 1.4k, 20k. */
function formatTokens(value) {
  const n = Number(value) || 0
  if (n < 1000) return String(n)
  if (n < 10000) return `${(n / 1000).toFixed(1)}k`
  return `${Math.round(n / 1000)}k`
}

/** One-line catalog summary. */
function summaryLine(view) {
  return `${view.listed.count} of ${view.total.count} skills listed (~${formatTokens(view.listed.tokens)} tokens); `
    + `${view.hidden.count} hidden (~${formatTokens(view.hidden.tokens)} tokens).`
}

/** Same `<skill_content>` frame the host `skill` tool renders. */
function renderSkill(skill) {
  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const attr = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  const base = skill.resourceBase
  let hint
  if (base?.kind === 'directory') {
    hint = [`Base directory for this skill: ${escape(base.path)}`, 'Resolve relative paths mentioned by this skill against the base directory before using them. Load referenced resources only as needed.']
  } else if (base?.kind === 'url') {
    hint = [`Base URL for this skill: ${escape(base.url)}`, 'Resolve relative URLs mentioned by this skill against the base URL before using them. Load referenced resources only as needed.']
  } else if (base?.kind === 'opaque') {
    hint = [`Resources for this skill: ${escape(base.description)}`, 'Load referenced resources only as needed.']
  } else {
    hint = [`Resources for this skill are managed by provider "${escape(skill.provider)}".`, 'Load referenced resources only as needed.']
  }
  return [
    `<skill_content name="${attr(skill.name)}">`,
    '<skill_resources>', ...hint, '</skill_resources>', '',
    '<skill_instructions>', skill.content, '</skill_instructions>',
    '</skill_content>',
  ].join('\n')
}

/** Rank skills against a free-text query. */
export function searchSkills(skills, query, limit) {
  const words = String(query ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 1)
  if (words.length === 0) return []
  const scored = []
  for (const skill of skills) {
    if (!skill.model) continue
    const name = skill.name.toLowerCase()
    const description = skill.description.toLowerCase()
    let score = 0
    for (const word of words) {
      if (name === word) score += 10
      else if (name.split('-').includes(word)) score += 5
      else if (name.includes(word)) score += 3
      if (description.includes(word)) score += 1
    }
    if (score > 0) scored.push({ skill, score: score + (skill.hidden ? 0.5 : 0) })
  }
  scored.sort((a, b) => b.score - a.score || a.skill.name.localeCompare(b.skill.name))
  return scored.slice(0, limit).map(({ skill }) => ({
    name: skill.name,
    listed: !skill.hidden,
    skillsets: skill.sets,
    description: skill.description.slice(0, 200),
  }))
}

function describeTool(runtime) {
  const sets = runtime.skillsets()
  const named = sets.map(set => `\`${set.id}\`${set.title ? ` (${set.title})` : ''}`).join(', ')
  return 'List skillsets, find and load skills hidden from this session\'s skill catalog, and switch a skillset on or off for this session. '
    + 'A hidden skill is not in the catalog and the `skill` tool refuses it; load it with action load. '
    + `Skillsets: ${named}. Skillset "all" switches every skillset at once. Selected skillsets combine; each skill is listed once.`
}

/**
 * Build the tool definition for the current profile definitions.
 * @param {import('./runtime.js').SkillsRuntime} runtime
 */
export function createTool(runtime) {
  return {
    name: TOOL_NAME,
    description: describeTool(runtime),
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['list', 'search', 'load', 'enable', 'disable'] },
        query: { type: 'string', description: 'search: words matched against skill names and descriptions.' },
        name: { type: 'string', description: 'load: exact skill name.' },
        skillset: { type: 'string', description: 'enable or disable: skillset id, or "all". Takes effect in this session from the next step.' },
        limit: { type: 'integer', description: `search: maximum results, default ${DEFAULT_LIMIT}.` },
      },
    },
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [{ type: 'text', text: value.text ?? JSON.stringify(value, null, 2) }],
      presentationMeta: (_args, value) => (value.overrides === undefined ? null : toolMeta(value.overrides)),
    },
    async execute(args, exec) {
      const agent = exec?.agent
      if (agent === undefined) throw new Error('skillset runs only inside a conversation.')
      const signal = exec.signal
      switch (args?.action) {
        case 'list': {
          const view = await runtime.describe(agent, signal)
          const lines = view.skillsets.map(set => `- \`${set.id}\`: ${set.active ? 'on' : 'off'}, ${set.count} skills, ~${formatTokens(set.tokens)} tokens${set.title ? ` — ${set.title}` : ''}`)
          if (view.ungrouped.count > 0) lines.push(`- (in no group): listed while any group is on, ${view.ungrouped.count} skills`)
          return { text: [summaryLine(view), ...lines].join('\n') }
        }
        case 'search': {
          const view = await runtime.describe(agent, signal)
          const limit = Math.min(MAX_LIMIT, Math.max(1, Number.isInteger(args.limit) ? args.limit : DEFAULT_LIMIT))
          const results = searchSkills(view.skills, args.query, limit)
          if (results.length === 0) return { text: `No skill matches "${String(args.query ?? '')}".` }
          const lines = results.map(item => `- \`${item.name}\`${item.listed ? ' (listed)' : ''}${item.skillsets.length ? ` [${item.skillsets.join(', ')}]` : ''}: ${item.description}`)
          return { text: [`${results.length} matching skills. Load one with action load.`, ...lines].join('\n') }
        }
        case 'load': {
          const name = String(args.name ?? '').trim()
          if (name === '') throw new Error('load needs name.')
          const skill = await runtime.loadSkill(agent, name, signal)
          if (skill === undefined) throw new Error(`Skill "${name}" is unknown in this session.`)
          return { text: renderSkill(skill) }
        }
        case 'enable':
        case 'disable': {
          const id = String(args.skillset ?? '').trim().toLowerCase()
          const sets = runtime.skillsets()
          const on = args.action === 'enable'
          if (id === 'all') {
            const overrides = { [ALL_KEY]: on }
            const view = await runtime.describe(agent, signal, { overrides })
            return {
              text: `Every skillset is ${on ? 'on' : 'off'} for this session. ${summaryLine(view)} The skill catalog updates at the next step.`,
              overrides,
            }
          }
          if (!sets.some(set => set.id === id)) {
            throw new Error(`Unknown skillset "${id}". Skillsets: ${sets.map(set => set.id).join(', ') || 'none defined'}.`)
          }
          const overrides = { ...runtime.overridesFor(agent), [id]: on }
          const view = await runtime.describe(agent, signal, { overrides })
          const set = view.skillsets.find(item => item.id === id)
          return {
            text: `\`${id}\` is ${set.active ? 'on' : 'off'} for this session (${set.count} skills, ~${formatTokens(set.tokens)} tokens). ${summaryLine(view)} The skill catalog updates at the next step.`,
            overrides,
          }
        }
        default:
          throw new Error('action must be list, search, load, enable, or disable.')
      }
    },
  }
}
