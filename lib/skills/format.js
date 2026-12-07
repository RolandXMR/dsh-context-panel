/**
 * Text shared by the `/skills` command and the `skillset` tool.
 * @module dsh-context-panel/skills/format
 */

/** Compact token count: 950, 1.4k, 20k. */
export function formatTokens(value) {
  const n = Number(value) || 0
  if (n < 1000) return String(n)
  if (n < 10000) return `${(n / 1000).toFixed(1)}k`
  return `${Math.round(n / 1000)}k`
}

/** One-line catalog summary. */
export function summaryLine(view) {
  return `${view.listed.count} of ${view.total.count} skills listed (~${formatTokens(view.listed.tokens)} tokens); `
    + `${view.hidden.count} hidden (~${formatTokens(view.hidden.tokens)} tokens).`
}

/** Markdown status table for `/skills`. */
export function statusText(view) {
  if (view.skillsets.length === 0) {
    return [
      'No skillsets are defined, so every skill is listed.',
      'Define skillsets on the Context Panel page (left sidebar) or in the `context-panel` row of cordis.patch.yml.',
    ].join('\n')
  }
  const rows = view.skillsets.map(set => {
    const state = set.active ? 'on' : 'off'
    const origin = set.overridden ? 'this session' : 'default'
    const title = [set.title, set.rest ? 'every other skill' : ''].filter(Boolean).join(' — ')
    return `| \`${set.id}\` | ${state} (${origin}) | ${set.count} | ~${formatTokens(set.tokens)} | ${title} |`
  })
  return [
    summaryLine(view),
    view.inherited ? 'This session follows its parent session\'s skillsets until it changes its own.' : '',
    '',
    '| Skillset | State | Skills | Tokens | Title |',
    '|---|---|---|---|---|',
    ...rows,
    ...(view.ungrouped.count > 0 || !view.skillsets.some(set => set.rest)
      ? [`| (ungrouped) | always on | ${view.ungrouped.count} | ~${formatTokens(view.ungrouped.tokens)} | |`]
      : []),
    '',
    'Change this session: `/skills on <id>`, `/skills off <id>`, `/skills all`, `/skills none`, `/skills reset`.',
  ].filter((line, index, lines) => line !== '' || lines[index - 1] !== '').join('\n')
}
