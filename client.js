/**
 * dsh-context-panel — browser half.
 *
 * - Right-sidebar tab "Context Panel": this session's context budget, the
 *   All / Default / None presets, and one card per skill group with its switch
 *   and the skills behind it.
 * - Left-sidebar entry and main page "Context Panel": define skill groups for
 *   the whole profile, with a live preview of what each pattern matches.
 * - Composer button (next to the permission chip): the session's groups and
 *   presets in a popover, switchable while chatting.
 * - Bare `/skills` opens a searchable picker of presets and groups; argued
 *   `/skills on <id>` etc. still run directly.
 *
 * Data comes from the Host routes under /api/context-panel/ and the session
 * projection `contextPanel` (re-fetch trigger). Plain React without JSX, so
 * the bundle needs no build step. Styles use the host's --dsw-alias-* tokens
 * and container queries, so both views rescale to the width they are given.
 */
window.__ModuleLoader__.load({
  id: 'dsh-context-panel',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { useState, useEffect, useMemo, useCallback, useRef } = React

    const NS = 'contextPanel'
    const PANEL_ID = 'dsh-context-panel'
    const TAB_ID = 'dsh-context-panel'
    const PROJECTION_KEY = 'contextPanel'
    const SKILL_LIMIT = 80

    const DICT = {
      en: {
        'title': 'Context Panel',
        'guide.description': 'Choose which skill groups this session lists',
        'section.skills': 'Skills',
        'section.tools': 'Tools',
        'section.prompt': 'Prompt',
        'section.soon': 'Coming soon',
        'noSession': 'Open a session to manage its skills.',
        'loading': 'Loading…',
        'retry': 'Retry',
        'budget.title': 'Skill catalog',
        'budget.listed': '{listed} of {total} listed',
        'budget.tokens': '~{tokens} tokens',
        'budget.saved': '{count} hidden · ~{tokens} tokens kept out of context',
        'budget.all': 'Every skill is listed.',
        'preset.label': 'Preset',
        'preset.all': 'All',
        'preset.none': 'None',
        'preset.all.hint': 'Every skill',
        'preset.none.hint': 'No skills',
        'preset.reset': 'Reset',
        'preset.reset.hint': 'Back to the new-session selection',
        'select.label': 'Select',
        'preset.custom': 'Custom',
        'groups': 'Skill groups',
        'group.meta': '{count} skills · ~{tokens} tokens',
        'group.start': 'new sessions',
        'session.changed': 'changed here',
        'ungrouped': 'In no group',
        'ungrouped.note': 'listed while any group is on',
        'inherited': 'Following the parent session until this session changes its own groups.',
        'noMask': 'Skill hiding is unavailable in this DSH version; every skill stays listed.',
        'incomplete': 'Some skill sources could not be read; counts may be incomplete.',
        'search': 'Search skills',
        'search.none': 'No skill matches.',
        'showAll': 'Show all {count}',
        'footnote': 'Selected groups combine and each skill is listed once. A change adds one updated skill list to this conversation. Hidden skills stay available through the skillset tool and as /name.',
        'edit': 'Edit groups',
        'empty.title': 'No skill groups yet',
        'empty.body': 'Every skill is listed in every session. Group skills to hide the ones a task does not need.',
        'empty.action': 'Create groups',
        'page.subtitle': 'Group skills to keep each session\'s context small. A session lists the groups it selects, each skill once. New sessions start with the Default group; switch groups from the skills button next to the message box or with /skills.',
        'page.groups': 'Groups',
        'page.presets': 'Built-in presets',
        'page.builtin': 'built-in',
        'page.new': 'New group',
        'page.select': 'Select a group or create one.',
        'page.id': 'Id',
        'page.id.hint': 'Used by /skills on <id>.',
        'page.titleField': 'Title',
        'page.start': 'New sessions start with this group. Choose others from the skills button next to the message box.',
        'page.startNone': 'No group has the id "default", so new sessions start with every group.',
        'page.addLoose': 'Add skills in no group ({count})',
        'page.patterns': 'Skill names and globs',
        'page.patterns.hint': 'For example bytedance-*. Press Enter to add.',
        'page.patterns.add': 'Add a name or glob…',
        'page.patterns.none': 'No patterns yet.',
        'page.matches': 'Matches {count} skills · ~{tokens} tokens',
        'page.unmatched': 'Matches nothing: {patterns}',
        'page.shared': '{count} of these are also in another group.',
        'page.filter': 'Filter',
        'page.footer': 'New sessions list {listed} of {total} skills · ~{tokens} of ~{all} tokens',
        'page.save': 'Save',
        'page.saving': 'Saving…',
        'page.saved': 'Saved. Open sessions use it from their next step.',
        'page.revert': 'Revert',
        'page.delete': 'Delete group',
        'page.readOnly': 'This profile cannot save plugin settings from here.',
        'page.invalidId': 'Use lowercase letters, digits, "-" or "_"; ids must be unique and not "all" or "none".',
        'page.unsaved': 'Unsaved changes',
        'page.preset.all': 'Every group on: a session lists all {total} skills (~{tokens} tokens).',
        'page.preset.none': 'No group on: a session lists no skills.',
        'page.preset.use': 'Pick it from the skills button next to the message box or with {command}. Reset returns to the Default group.',
        'chip.label': 'Skills',
        'chip.all': 'All skills',
        'chip.none': 'No skills',
        'chip.groups': '{count} groups',
        'chip.reset': 'Reset',
        'chip.tip': 'Skill groups: {listed} of {total} skills listed (~{tokens} tokens)',
        'chip.manage': 'Manage groups',
        'cmd.search': 'Search presets and groups',
        'cmd.empty': 'No skill groups are defined.',
        'cmd.noResults': 'No preset or group matches.',
        'cmd.on': 'on',
        'cmd.off': 'off',
        'cmd.turnOn': 'Select to turn on',
        'cmd.turnOff': 'Select to turn off',
      },
      zh: {
        'title': '上下文面板',
        'guide.description': '选择本会话列出哪些技能分组',
        'section.skills': '技能',
        'section.tools': '工具',
        'section.prompt': '提示词',
        'section.soon': '即将推出',
        'noSession': '打开一个会话来管理它的技能。',
        'loading': '加载中…',
        'retry': '重试',
        'budget.title': '技能目录',
        'budget.listed': '已列出 {listed}/{total}',
        'budget.tokens': '约 {tokens} tokens',
        'budget.saved': '已隐藏 {count} 个 · 约 {tokens} tokens 不进入上下文',
        'budget.all': '所有技能均已列出。',
        'preset.label': '预设',
        'preset.all': '全部',
        'preset.none': '无',
        'preset.all.hint': '所有技能',
        'preset.none.hint': '不加载技能',
        'preset.reset': '重置',
        'preset.reset.hint': '恢复新会话的默认选择',
        'select.label': '选择',
        'preset.custom': '自定义',
        'groups': '技能分组',
        'group.meta': '{count} 个技能 · 约 {tokens} tokens',
        'group.start': '新会话',
        'session.changed': '本会话已修改',
        'ungrouped': '不在任何分组',
        'ungrouped.note': '任一分组开启时列出',
        'inherited': '本会话沿用父会话的分组设置，直到它自己修改。',
        'noMask': '当前 DSH 版本不支持隐藏技能，所有技能仍会列出。',
        'incomplete': '部分技能来源无法读取，数量可能不完整。',
        'search': '搜索技能',
        'search.none': '没有匹配的技能。',
        'showAll': '显示全部 {count} 个',
        'footnote': '选中的分组会合并，每个技能只列出一次。每次切换会在本对话中追加一份更新后的技能列表。隐藏的技能仍可通过 skillset 工具或 /技能名 使用。',
        'edit': '编辑分组',
        'empty.title': '还没有技能分组',
        'empty.body': '目前每个会话都会列出所有技能。把技能分组后，可以隐藏任务用不到的技能。',
        'empty.action': '创建分组',
        'page.subtitle': '把技能分组，让每个会话的上下文保持精简。会话列出它选中的分组，每个技能只加载一次。新会话默认使用 Default 分组；可在输入框旁的技能按钮或用 /skills 切换。',
        'page.groups': '分组',
        'page.presets': '内置预设',
        'page.builtin': '内置',
        'page.new': '新建分组',
        'page.select': '选择一个分组，或新建一个。',
        'page.id': 'Id',
        'page.id.hint': '用于 /skills on <id>。',
        'page.titleField': '标题',
        'page.start': '新会话默认使用这个分组。可在输入框旁的技能按钮中选择其他分组。',
        'page.startNone': '没有 Id 为 "default" 的分组，新会话会开启所有分组。',
        'page.addLoose': '添加不在任何分组的技能（{count}）',
        'page.patterns': '技能名和通配符',
        'page.patterns.hint': '例如 bytedance-*。按回车添加。',
        'page.patterns.add': '添加技能名或通配符…',
        'page.patterns.none': '还没有规则。',
        'page.matches': '匹配 {count} 个技能 · 约 {tokens} tokens',
        'page.unmatched': '未匹配任何技能：{patterns}',
        'page.shared': '其中 {count} 个同时属于其他分组。',
        'page.filter': '筛选',
        'page.footer': '新会话列出 {listed}/{total} 个技能 · 约 {tokens}/{all} tokens',
        'page.save': '保存',
        'page.saving': '保存中…',
        'page.saved': '已保存。已打开的会话从下一步开始生效。',
        'page.revert': '还原',
        'page.delete': '删除分组',
        'page.readOnly': '此配置档无法在这里保存插件设置。',
        'page.invalidId': '只能使用小写字母、数字、"-" 或 "_"；Id 不能重复，也不能是 "all" 或 "none"。',
        'page.unsaved': '有未保存的修改',
        'page.preset.all': '开启所有分组：会话列出全部 {total} 个技能（约 {tokens} tokens）。',
        'page.preset.none': '不开启任何分组：会话不列出任何技能。',
        'page.preset.use': '在输入框旁的技能按钮中选择，或使用 {command}。「重置」会恢复为 Default 分组。',
        'chip.label': '技能',
        'chip.all': '全部技能',
        'chip.none': '无技能',
        'chip.groups': '{count} 个分组',
        'chip.reset': '重置',
        'chip.tip': '技能分组：已列出 {listed}/{total} 个技能（约 {tokens} tokens）',
        'chip.manage': '管理分组',
        'cmd.search': '搜索预设和分组',
        'cmd.empty': '还没有定义技能分组。',
        'cmd.noResults': '没有匹配的预设或分组。',
        'cmd.on': '开',
        'cmd.off': '关',
        'cmd.turnOn': '选择以开启',
        'cmd.turnOff': '选择以关闭',
      },
    }

    // ---- shared helpers (same meaning as lib/core/skillsets.js) ------------

    const SKILLSET_ID = /^[a-z0-9][a-z0-9_-]{0,47}$/u
    const RESERVED = ['all', 'none']
    const compiled = new Map()
    function matchesPattern(name, pattern) {
      if (!pattern.includes('*') && !pattern.includes('?')) return name === pattern
      let regex = compiled.get(pattern)
      if (regex === undefined) {
        const source = pattern.replace(/[.+^${}()|[\]\\]/gu, '\\$&').replaceAll('*', '.*').replaceAll('?', '.')
        regex = new RegExp(`^${source}$`, 'u')
        compiled.set(pattern, regex)
      }
      return regex.test(name)
    }
    /** Ids of the groups whose patterns match a skill name. */
    function skillsetsOf(name, sets) {
      return sets.filter(set => set.include.some(pattern => matchesPattern(name, pattern))).map(set => set.id)
    }
    const DEFAULT_ID = 'default'
    /** Whether new sessions start with a group on: the `default` group, or every group when none is named so. */
    function startsOn(set, sets) {
      return sets.some(item => item.id === DEFAULT_ID) ? set.id === DEFAULT_ID : true
    }
    function formatTokens(value) {
      const n = Number(value) || 0
      if (n < 1000) return String(n)
      if (n < 10000) return `${(n / 1000).toFixed(1)}k`
      return `${Math.round(n / 1000)}k`
    }
    function percent(part, whole) {
      return whole > 0 ? Math.max(0, Math.min(100, (part / whole) * 100)) : 0
    }
    function groupTitle(set) {
      return set.title || set.id
    }

    async function call(route, body) {
      const response = await fetch(`api/context-panel/${route}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body ?? {}),
      })
      let parsed
      try { parsed = await response.json() } catch { throw new Error(`HTTP ${response.status}`) }
      if (parsed?.ok !== true) throw new Error(parsed?.error?.message ?? `HTTP ${response.status}`)
      return parsed.value
    }

    const BORDER = 'var(--dsw-alias-border-l2,rgba(127,127,127,.2))'
    const CSS = `
.dcp-root{container-type:inline-size;container-name:dcp;min-height:100%;font-size:13px;line-height:1.45;color:var(--dsw-alias-label-primary,inherit);box-sizing:border-box;-webkit-font-smoothing:antialiased}
.dcp-root *,.dcp-root *::before,.dcp-root *::after{box-sizing:border-box}
.dcp-root button{font:inherit;color:inherit}
.dcp-tab{display:flex;flex-direction:column;gap:14px;padding:12px 12px 20px}
.dcp-muted{color:var(--dsw-alias-label-secondary,inherit)}
.dcp-faint{color:var(--dsw-alias-label-tertiary,inherit);font-size:12px}
.dcp-mono{font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px}
.dcp-error{color:var(--dsw-alias-state-error-primary,#d33);font-size:12px}
.dcp-icon{flex:none;display:block}
.dcp-callout{display:flex;gap:8px;align-items:flex-start;font-size:12px;padding:8px 10px;border-radius:8px;background:var(--dsw-alias-card-fill,rgba(127,127,127,.08));color:var(--dsw-alias-label-secondary,inherit)}
.dcp-callout[data-tone="warn"]{background:var(--dsw-alias-state-warn-tertiary,rgba(220,160,0,.12));color:var(--dsw-alias-state-warn-label,inherit)}
.dcp-callout[data-tone="error"]{background:var(--dsw-alias-state-error-secondary,rgba(220,50,50,.1));color:var(--dsw-alias-state-error-primary,#d33)}
.dcp-callout .dcp-icon{margin-top:1px}
.dcp-callout-body{flex:1;min-width:0}

/* section switcher: Skills | Tools | Prompt */
.dcp-sections{display:flex;gap:2px;padding:2px;border-radius:9px;background:var(--dsw-alias-card-fill,rgba(127,127,127,.08));width:max-content;max-width:100%}
.dcp-section{border:0;background:transparent;padding:3px 10px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:500;color:var(--dsw-alias-label-secondary,inherit);white-space:nowrap}
.dcp-section[aria-selected="true"]{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,inherit);box-shadow:0 0 0 1px ${BORDER},0 1px 2px rgba(0,0,0,.06)}
.dcp-section:disabled{cursor:default;color:var(--dsw-alias-label-tertiary,inherit)}

/* budget */
.dcp-budget{display:flex;flex-direction:column;gap:6px}
.dcp-budget-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.dcp-budget-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-budget-value{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.dcp-budget-tokens{margin-left:auto;font-size:12px;color:var(--dsw-alias-label-secondary,inherit);font-variant-numeric:tabular-nums}
.dcp-meter{position:relative;height:6px;border-radius:3px;background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.16));overflow:hidden}
.dcp-meter>span{position:absolute;inset:0 auto 0 0;border-radius:3px;background:var(--dsw-alias-brand-primary,#3b82f6);transition:width .25s ease}

/* presets */
.dcp-presets{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dcp-seg{display:inline-flex;flex:1;min-width:0;max-width:280px;padding:2px;gap:2px;border-radius:9px;background:var(--dsw-alias-card-fill,rgba(127,127,127,.08))}
.dcp-seg button{flex:1;min-width:0;border:0;background:transparent;padding:4px 8px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:500;color:var(--dsw-alias-label-secondary,inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .12s,color .12s}
.dcp-seg button:hover:not(:disabled){color:var(--dsw-alias-label-primary,inherit)}
.dcp-seg button[aria-checked="true"]{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,inherit);box-shadow:0 0 0 1px ${BORDER},0 1px 2px rgba(0,0,0,.06)}
.dcp-seg button:disabled{cursor:default;opacity:.6}

/* headings + search */
.dcp-head{display:flex;align-items:center;gap:8px;min-height:24px}
.dcp-head-title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,inherit);flex:1}
.dcp-search{position:relative;display:flex;align-items:center}
.dcp-search .dcp-icon{position:absolute;left:9px;color:var(--dsw-alias-label-tertiary,inherit);pointer-events:none}
.dcp-input{width:100%;font:inherit;font-size:13px;color:inherit;background:var(--dsw-alias-bg-layer-1,transparent);border:1px solid var(--dsw-alias-border-l3,rgba(127,127,127,.3));border-radius:8px;padding:5px 9px;outline:none;transition:border-color .12s,box-shadow .12s}
.dcp-search .dcp-input{padding-left:30px}
.dcp-input:focus{border-color:var(--dsw-alias-brand-primary,#3b82f6);box-shadow:0 0 0 3px var(--dsw-alias-interactive-bg-active,rgba(59,130,246,.15))}
.dcp-input::placeholder{color:var(--dsw-alias-label-tertiary,#999)}

/* group cards */
.dcp-groups{display:flex;flex-direction:column;gap:8px}
.dcp-group{border:1px solid ${BORDER};border-radius:10px;background:var(--dsw-alias-bg-layer-1,transparent);overflow:hidden;transition:border-color .15s}
.dcp-group[data-active="true"]{border-color:var(--dsw-alias-border-l3,rgba(127,127,127,.35))}
.dcp-group-row{display:flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;min-height:52px}
.dcp-group-toggle{flex:1;min-width:0;display:flex;align-items:center;gap:6px;border:0;background:transparent;text-align:left;padding:6px 6px;border-radius:7px;cursor:pointer}
.dcp-group-toggle:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dcp-group-toggle:disabled{cursor:default;background:transparent}
.dcp-chev{color:var(--dsw-alias-label-tertiary,inherit);transition:transform .15s}
.dcp-chev[data-open="true"]{transform:rotate(90deg)}
.dcp-group-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.dcp-group-title{display:flex;align-items:center;gap:6px;min-width:0;font-weight:600}
.dcp-group-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-group-sub{font-size:12px;color:var(--dsw-alias-label-secondary,inherit);font-variant-numeric:tabular-nums;text-wrap:pretty}
.dcp-group[data-active="false"] .dcp-group-title{color:var(--dsw-alias-label-secondary,inherit)}
.dcp-tag{flex:none;font-size:11px;font-weight:500;line-height:16px;padding:0 6px;border-radius:5px;background:var(--dsw-alias-card-fill,rgba(127,127,127,.1));color:var(--dsw-alias-label-secondary,inherit);white-space:nowrap}
.dcp-tag[data-tone="accent"]{background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.16));color:var(--dsw-alias-label-primary,inherit)}
.dcp-skills{list-style:none;margin:0;padding:4px 0 6px;border-top:1px solid ${BORDER};max-height:320px;overflow:auto}
.dcp-skill{display:flex;align-items:baseline;gap:8px;padding:3px 12px 3px 34px}
.dcp-skill:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.06))}
.dcp-skill[data-hidden="true"] .dcp-skill-name{color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-skill-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-skill-tokens{flex:none;font-size:11px;color:var(--dsw-alias-label-tertiary,inherit);font-variant-numeric:tabular-nums}
.dcp-more{display:block;width:100%;border:0;background:transparent;text-align:left;padding:4px 12px 2px 34px;font-size:12px;color:var(--dsw-alias-link,var(--dsw-alias-label-secondary,inherit));cursor:pointer}

/* switch */
.dcp-switch{position:relative;flex:none;width:30px;height:18px;border-radius:9px;border:0;padding:0;cursor:pointer;background:var(--dsw-alias-border-l3,rgba(127,127,127,.35));transition:background .15s}
.dcp-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary,#3b82f6)}
.dcp-switch::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--dsw-alias-switch-thumb,#fff);transition:transform .15s,background .15s;box-shadow:0 1px 2px rgba(0,0,0,.2)}
.dcp-switch[aria-checked="true"]::after{transform:translateX(12px);background:var(--dsw-alias-label-primary-foreground,#fff)}
.dcp-switch:disabled{opacity:.45;cursor:default}
.dcp-switch[aria-busy="true"]{opacity:.7}

/* buttons + links */
.dcp-btn{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;border:1px solid var(--dsw-alias-border-l3,rgba(127,127,127,.3));background:transparent;border-radius:8px;padding:5px 12px;cursor:pointer;white-space:nowrap;transition:background .12s}
.dcp-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}
.dcp-btn:disabled{opacity:.45;cursor:default}
.dcp-btn-primary{background:var(--dsw-alias-button-primary-fill,#3b82f6);border-color:transparent;color:var(--dsw-alias-label-primary-foreground,#fff)!important}
.dcp-btn-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover,#2f6fe0)}
.dcp-btn-ghost{border-color:transparent;color:var(--dsw-alias-label-secondary,inherit)!important}
.dcp-btn-danger{border-color:transparent;color:var(--dsw-alias-state-error-primary,#d33)!important}
.dcp-btn-danger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-danger,rgba(220,50,50,.08))}
.dcp-link{display:inline-flex;align-items:center;gap:4px;border:0;background:transparent;font-size:12px;font-weight:500;padding:2px 0;cursor:pointer;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-link:hover{color:var(--dsw-alias-label-primary,inherit)}
.dcp-root :is(button,input):focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#3b82f6);outline-offset:1px}
.dcp-foot{display:flex;flex-direction:column;gap:8px;padding-top:2px}
.dcp-empty{display:flex;flex-direction:column;gap:8px;align-items:flex-start;padding:16px;border:1px dashed var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:10px}

/* ---- page ---- */
.dcp-page{display:flex;flex-direction:column;height:100%;min-height:0}
.dcp-page-head{flex:none;display:flex;flex-direction:column;gap:12px;padding:24px 32px 0;max-width:1120px;width:100%;margin:0 auto}
.dcp-page-titlebar{display:flex;align-items:center;gap:10px}
.dcp-page-title{font-size:20px;font-weight:600;margin:0;letter-spacing:-.01em}
.dcp-page-sub{max-width:760px;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-page-body{flex:1;min-height:0;overflow:auto}
.dcp-page-inner{max-width:1120px;margin:0 auto;padding:16px 32px 24px}
.dcp-cols{display:grid;grid-template-columns:minmax(220px,280px) minmax(0,1fr);gap:20px;align-items:start}
.dcp-nav{display:flex;flex-direction:column;gap:2px;position:sticky;top:0}
.dcp-nav-label{font-size:11px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,inherit);padding:10px 10px 4px}
.dcp-nav-label:first-child{padding-top:0}
.dcp-nav-item{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;text-align:left;padding:7px 10px;border-radius:8px;cursor:pointer}
.dcp-nav-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dcp-nav-item[aria-current="true"]{background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.16))}
.dcp-nav-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.dcp-nav-title{display:flex;align-items:center;gap:6px;font-weight:500;min-width:0}
.dcp-nav-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-nav-sub{font-size:12px;color:var(--dsw-alias-label-secondary,inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.dcp-dot{flex:none;width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-border-l3,rgba(127,127,127,.4))}
.dcp-dot[data-preset]{background:transparent;box-shadow:inset 0 0 0 1.5px var(--dsw-alias-label-tertiary,#999)}
.dcp-dot[data-preset="all"]{background:var(--dsw-alias-label-tertiary,#999);box-shadow:none}
.dcp-dot[data-on="true"]{background:var(--dsw-alias-state-success-primary,#2a7)}
.dcp-nav-new{color:var(--dsw-alias-label-secondary,inherit)}
.dcp-card{border:1px solid ${BORDER};border-radius:12px;background:var(--dsw-alias-bg-layer-1,transparent);display:flex;flex-direction:column}
.dcp-card-head{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid ${BORDER}}
.dcp-card-title{font-size:15px;font-weight:600;flex:1;min-width:0;display:flex;align-items:center;gap:8px}
.dcp-card-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-card-body{display:flex;flex-direction:column;gap:18px;padding:18px}
.dcp-grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.dcp-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.dcp-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-toggles{display:flex;flex-direction:column;border:1px solid ${BORDER};border-radius:10px}
.dcp-toggle{display:flex;align-items:center;gap:12px;padding:10px 12px}
.dcp-toggle+.dcp-toggle{border-top:1px solid ${BORDER}}
.dcp-toggle-text{flex:1;min-width:0}
.dcp-toggle-title{font-weight:500}
.dcp-tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px;border:1px solid var(--dsw-alias-border-l3,rgba(127,127,127,.3));border-radius:8px;background:var(--dsw-alias-bg-layer-1,transparent);cursor:text;transition:border-color .12s,box-shadow .12s}
.dcp-tags:focus-within{border-color:var(--dsw-alias-brand-primary,#3b82f6);box-shadow:0 0 0 3px var(--dsw-alias-interactive-bg-active,rgba(59,130,246,.15))}
.dcp-chip{display:inline-flex;align-items:center;gap:2px;height:24px;padding:0 2px 0 8px;border-radius:6px;background:var(--dsw-alias-card-fill,rgba(127,127,127,.12));border:1px solid ${BORDER}}
.dcp-chip[data-unmatched="true"]{border-style:dashed;color:var(--dsw-alias-state-warn-label,inherit)}
.dcp-chip button{display:inline-flex;border:0;background:transparent;color:var(--dsw-alias-label-tertiary,inherit);cursor:pointer;padding:3px;border-radius:4px}
.dcp-chip button:hover{color:var(--dsw-alias-label-primary,inherit);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}
.dcp-tags input{flex:1;min-width:140px;border:0;outline:none;background:transparent;font:inherit;font-size:12px;color:inherit;padding:3px 4px;font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace)}
.dcp-tags input::placeholder{color:var(--dsw-alias-label-tertiary,#999)}
.dcp-matches-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dcp-matches-head .dcp-label{flex:1}
.dcp-matches-head .dcp-search{width:200px}
.dcp-preview{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:0 12px;max-height:340px;overflow:auto;border:1px solid ${BORDER};border-radius:10px;padding:6px 4px}
.dcp-preview .dcp-skill{padding:3px 8px;border-radius:6px}
.dcp-preset-body{display:flex;flex-direction:column;gap:10px;padding:18px}
.dcp-page-foot{flex:none;border-top:1px solid ${BORDER};background:var(--dsw-alias-bg-layer-1,transparent)}
.dcp-page-foot-inner{max-width:1120px;margin:0 auto;padding:12px 32px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.dcp-page-budget{flex:1;min-width:240px;display:flex;flex-direction:column;gap:6px}
.dcp-page-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}

/* rescale to the width each view gets */
@container dcp (max-width:300px){
  .dcp-tab{padding:10px 8px 16px;gap:12px}
  .dcp-presets .dcp-head-title{display:none}
  .dcp-seg{max-width:none}
  .dcp-group-row{padding-right:8px}
  .dcp-skill{padding-left:28px}
}
@container dcp (min-width:460px){
  .dcp-tab{padding:16px 18px 24px;gap:16px}
}
@container dcp (max-width:820px){
  .dcp-cols{grid-template-columns:1fr}
  .dcp-nav{position:static;flex-direction:row;flex-wrap:wrap;gap:6px}
  .dcp-nav-label,.dcp-nav-sub{display:none}
  .dcp-nav-item{width:auto;padding:5px 10px;border:1px solid ${BORDER};border-radius:999px;gap:7px}
  .dcp-nav-item[aria-current="true"]{border-color:var(--dsw-alias-border-l3,rgba(127,127,127,.35))}
  .dcp-page-head{padding:16px 16px 0}
  .dcp-page-inner{padding:12px 16px 20px}
  .dcp-page-foot-inner{padding:10px 16px}
}
@container dcp (max-width:560px){
  .dcp-grid2{grid-template-columns:1fr}
  .dcp-matches-head .dcp-search{width:100%}
}
/* ---- composer chip + popover ---- */
.dcp-chip-btn{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:200px;height:28px;padding:0 4px 0 8px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary,inherit);font:inherit;font-size:13px;line-height:20px;font-weight:500;cursor:pointer}
@media (hover:hover){.dcp-chip-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}}
.dcp-chip-btn[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}
.dcp-chip-btn:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3b82f6))}
.dcp-chip-btn:disabled{color:var(--dsw-alias-label-dimmed,#999);cursor:default}
.dcp-chip-icon{display:inline-flex;flex:none}
.dcp-chip-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-chip-chev{display:inline-flex;flex:none;color:var(--dsw-alias-label-caption,#999);transition:transform 120ms ease}
.dcp-chip-btn[aria-expanded="true"] .dcp-chip-chev{transform:rotate(180deg)}
@container (max-width:460px){.dcp-chip-text{display:none}}
.dcp-pop{position:fixed;z-index:1200;width:304px;max-width:calc(100vw - 16px);display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:12px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-1,#fff)));border:1px solid ${BORDER};box-shadow:var(--dsw-elevation-prominent,0 12px 32px rgba(0,0,0,.18));color:var(--dsw-alias-label-primary,inherit);font-size:13px;line-height:1.45;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);animation:dcp-pop-in 120ms ease-out}
@keyframes dcp-pop-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.dcp-pop *,.dcp-pop *::before,.dcp-pop *::after{box-sizing:border-box}
.dcp-pop button{font:inherit;color:inherit}
.dcp-pop-head{display:flex;align-items:baseline;gap:8px}
.dcp-pop-title{flex:1;font-weight:600}
.dcp-pop-stat{font-size:12px;color:var(--dsw-alias-label-secondary,inherit);font-variant-numeric:tabular-nums}
.dcp-pop .dcp-seg{max-width:none;flex:none}
.dcp-pop-list{display:flex;flex-direction:column;gap:2px;margin:0 -4px}
.dcp-pop-row{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;text-align:left;padding:7px 8px;border-radius:8px;cursor:pointer}
.dcp-pop-row:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dcp-pop-row:disabled{cursor:default;opacity:.6}
.dcp-pop-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#3b82f6);outline-offset:-2px}
.dcp-check{flex:none;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:4px;border:1.5px solid var(--dsw-alias-border-l4,var(--dsw-alias-label-tertiary,#999));color:transparent;transition:background .12s,border-color .12s}
.dcp-check[data-checked="true"]{background:var(--dsw-alias-brand-primary,#3b82f6);border-color:var(--dsw-alias-brand-primary,#3b82f6);color:var(--dsw-alias-label-primary-foreground,#fff)}
.dcp-check[aria-busy="true"]{opacity:.5}
.dcp-pop-row[data-kind="preset"] .dcp-check{border-radius:50%}
.dcp-pop-row[data-kind="preset"]+.dcp-pop-row[data-kind="set"],.dcp-pop-row[data-kind="set"]+.dcp-pop-row[data-kind="preset"]{margin-top:5px;position:relative}
.dcp-pop-row[data-kind="preset"]+.dcp-pop-row[data-kind="set"]::before,.dcp-pop-row[data-kind="set"]+.dcp-pop-row[data-kind="preset"]::before{content:"";position:absolute;left:8px;right:8px;top:-3px;border-top:1px solid ${BORDER}}
.dcp-pill{border:1px solid var(--dsw-alias-border-l3,rgba(127,127,127,.3));background:transparent;border-radius:999px;padding:2px 12px;font-size:12px;font-weight:500;cursor:pointer;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-pill:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08));color:var(--dsw-alias-label-primary,inherit)}
.dcp-pill[aria-pressed="true"]{background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.16));color:var(--dsw-alias-label-primary,inherit);border-color:transparent}
.dcp-pill:disabled{opacity:.5;cursor:default}
.dcp-pop-row-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.dcp-pop-row-title{display:flex;align-items:center;gap:6px;font-weight:500;min-width:0}
.dcp-pop-row-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-pop-row-sub{font-size:12px;color:var(--dsw-alias-label-secondary,inherit);font-variant-numeric:tabular-nums}
.dcp-pop-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid ${BORDER};padding-top:8px;margin:0 -12px -4px;padding-left:12px;padding-right:12px}
.dcp-pop .dcp-meter{height:4px}
@media (prefers-reduced-motion:reduce){.dcp-root *,.dcp-pop,.dcp-pop *{transition:none!important;animation:none!important}}
`

    /** Styles are installed once per document by apply(); views render nothing for them. */
    function Style() {
      return null
    }

    // ---- icons (16px line icons, currentColor) --------------------------------

    function Icon({ d, size = 16, children, ...rest }) {
      return h('svg', { className: 'dcp-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, ...rest },
        d ? h('path', { d }) : null, children)
    }
    const Chevron = props => h(Icon, { size: 14, d: 'm9 6 6 6-6 6', ...props })
    const SearchIcon = () => h(Icon, { size: 14 }, h('circle', { cx: 11, cy: 11, r: 6.5 }), h('path', { d: 'm20 20-4-4' }))
    const PlusIcon = () => h(Icon, { size: 14, d: 'M12 5v14M5 12h14' })
    const CloseIcon = () => h(Icon, { size: 12, d: 'M6 6l12 12M18 6 6 18' })
    const TrashIcon = () => h(Icon, { size: 14, d: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3' })
    const ArrowIcon = () => h(Icon, { size: 14, d: 'M5 12h14m-6-6 6 6-6 6' })
    const InfoIcon = () => h(Icon, { size: 14 }, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M12 11v5M12 8h.01' }))

    function PanelIcon({ size }) {
      const s = typeof size === 'number' ? size : 16
      return h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: 'M12 3 3 7.5 12 12l9-4.5L12 3Z' }),
        h('path', { d: 'm3 12 9 4.5 9-4.5' }),
        h('path', { d: 'm3 16.5 9 4.5 9-4.5', opacity: 0.55 }))
    }

    // ---- small components ------------------------------------------------------

    function Switch({ checked, onChange, disabled, label, busy }) {
      return h('button', {
        type: 'button',
        role: 'switch',
        className: 'dcp-switch',
        'aria-checked': checked ? 'true' : 'false',
        'aria-label': label,
        'aria-busy': busy ? 'true' : undefined,
        disabled,
        onClick: () => onChange(!checked),
      })
    }

    function Callout({ tone, children }) {
      return h('div', { className: 'dcp-callout', 'data-tone': tone },
        h(InfoIcon), h('div', { className: 'dcp-callout-body' }, children))
    }

    function SearchBox({ value, onChange, placeholder }) {
      return h('label', { className: 'dcp-search' },
        h(SearchIcon),
        h('input', { className: 'dcp-input', type: 'search', placeholder, 'aria-label': placeholder, value, onChange: event => onChange(event.target.value) }))
    }

    function SectionTabs({ t }) {
      const soon = key => h('button', { type: 'button', className: 'dcp-section', role: 'tab', 'aria-selected': 'false', 'aria-disabled': 'true', disabled: true, title: t('section.soon'), key },
        t(`section.${key}`))
      return h('div', { className: 'dcp-sections', role: 'tablist' },
        h('button', { type: 'button', className: 'dcp-section', role: 'tab', 'aria-selected': 'true' }, t('section.skills')),
        soon('tools'), soon('prompt'))
    }

    function Meter({ part, whole, label }) {
      return h('div', { className: 'dcp-meter', role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(percent(part, whole)), 'aria-label': label },
        h('span', { style: { width: `${percent(part, whole)}%` } }))
    }

    function SkillRows({ skills, t, limit, onMore, dim = true }) {
      const shown = limit === undefined ? skills : skills.slice(0, limit)
      return [
        ...shown.map(skill => h('li', { key: skill.name, className: 'dcp-skill', 'data-hidden': dim && skill.hidden ? 'true' : 'false', title: skill.description },
          h('span', { className: 'dcp-skill-name dcp-mono' }, skill.name),
          h('span', { className: 'dcp-skill-tokens' }, `~${formatTokens(skill.tokens)}`))),
        shown.length < skills.length
          ? h('li', { key: '__more' }, h('button', { type: 'button', className: 'dcp-more', onClick: onMore }, t('showAll', { count: skills.length })))
          : null,
      ]
    }

    // ---- session tab ------------------------------------------------------------

    function useTranslate(props, bound) {
      return typeof props.t === 'function' ? props.t : bound
    }

    function GroupCard({ group, t, open, onToggle, onSwitch, busy, disabled, limit, onMore, filtering }) {
      const sub = [t('group.meta', { count: group.count, tokens: formatTokens(group.tokens) })]
      if (group.ungrouped) sub.push(t('ungrouped.note'))
      else if (group.overridden) sub.push(t('session.changed'))
      const expandable = group.skills.length > 0
      return h('div', { className: 'dcp-group', 'data-active': group.active ? 'true' : 'false' },
        h('div', { className: 'dcp-group-row' },
          h('button', { type: 'button', className: 'dcp-group-toggle', 'aria-expanded': open ? 'true' : 'false', disabled: !expandable || filtering, onClick: onToggle },
            h(Chevron, { 'data-open': open ? 'true' : 'false', className: 'dcp-icon dcp-chev', style: expandable ? undefined : { visibility: 'hidden' } }),
            h('span', { className: 'dcp-group-text' },
              h('span', { className: 'dcp-group-title' },
                h('span', null, group.ungrouped ? t('ungrouped') : groupTitle(group)),
                group.enabled && !group.ungrouped ? h('span', { className: 'dcp-tag' }, t('group.start')) : null),
              h('span', { className: 'dcp-group-sub' }, sub.join(' · ')))),
          group.ungrouped ? null : h(Switch, {
            checked: group.active,
            disabled,
            busy: busy === group.id,
            label: groupTitle(group),
            onChange: on => onSwitch(group.id, on),
          })),
        open && expandable ? h('ul', { className: 'dcp-skills' }, h(SkillRows, { skills: group.skills, t, limit, onMore })) : null)
    }

    function makeSessionTab(ctx, bound) {
      const openPage = () => {
        try { ctx.get('layout')?.selectPanel(PANEL_ID) } catch { /* page not registered */ }
      }
      return function SessionTab(props) {
        const t = useTranslate(props, bound)
        const sessionId = typeof props.sessionId === 'string' ? props.sessionId : ''
        const useProjection = typeof props.useProjection === 'function' ? props.useProjection : () => undefined
        const logged = useProjection(PROJECTION_KEY)
        const [data, setData] = useState(null)
        const [error, setError] = useState(null)
        const [busy, setBusy] = useState(null)
        const [query, setQuery] = useState('')
        const [open, setOpen] = useState({})
        const [full, setFull] = useState({})
        const [tick, setTick] = useState(0)

        useEffect(() => {
          if (sessionId === '') return undefined
          let live = true
          call('skills/state', { sessionId }).then(value => { if (live) { setData(value); setError(null) } }, err => { if (live) setError(err.message) })
          return () => { live = false }
        }, [sessionId, logged, tick])

        const run = useCallback(async (route, body, key) => {
          setBusy(key)
          try {
            setData(await call(route, { sessionId, ...body }))
            setError(null)
          } catch (err) {
            setError(err.message)
          } finally {
            setBusy(null)
          }
        }, [sessionId])

        const groups = useMemo(() => {
          if (data === null) return []
          const needle = query.trim().toLowerCase()
          const pick = skill => skill.model && (needle === '' || skill.name.includes(needle) || skill.description.toLowerCase().includes(needle))
          const sorted = [...data.skills].sort((x, y) => x.name.localeCompare(y.name))
          const list = data.skillsets.map(set => ({ ...set, skills: sorted.filter(skill => skill.sets.includes(set.id) && pick(skill)) }))
          if (data.ungrouped.count > 0) {
            list.push({ id: '__ungrouped', ungrouped: true, active: data.preset !== 'none', count: data.ungrouped.count, tokens: data.ungrouped.tokens, skills: sorted.filter(skill => skill.sets.length === 0 && pick(skill)) })
          }
          return list
        }, [data, query])

        const root = children => h('div', { className: 'dcp-root' }, h(Style), h('div', { className: 'dcp-tab' }, ...children))
        const top = [h(SectionTabs, { key: 'tabs', t })]
        if (sessionId === '') return root([...top, h('div', { key: 'none', className: 'dcp-muted' }, t('noSession'))])
        if (error !== null) {
          top.push(h(Callout, { key: 'err', tone: 'error' }, error, ' ',
            h('button', { type: 'button', className: 'dcp-link', onClick: () => setTick(n => n + 1) }, t('retry'))))
        }
        if (data === null) return root(error === null ? [...top, h('div', { key: 'loading', className: 'dcp-faint' }, t('loading'))] : top)

        const body = [...top]
        body.push(h('section', { key: 'budget', className: 'dcp-budget', 'aria-label': t('budget.title') },
          h('div', { className: 'dcp-budget-head' },
            h('span', { className: 'dcp-budget-value' }, t('budget.listed', { listed: data.listed.count, total: data.total.count })),
            h('span', { className: 'dcp-budget-tokens' }, t('budget.tokens', { tokens: formatTokens(data.listed.tokens) }))),
          h(Meter, { part: data.listed.tokens, whole: data.total.tokens, label: t('budget.title') }),
          h('div', { className: 'dcp-faint' }, data.hidden.count > 0
            ? t('budget.saved', { count: data.hidden.count, tokens: formatTokens(data.hidden.tokens) })
            : t('budget.all'))))

        if (!data.masking) body.push(h(Callout, { key: 'nomask', tone: 'warn' }, t('noMask')))
        if (!data.complete) body.push(h(Callout, { key: 'inc', tone: 'warn' }, t('incomplete')))
        if (data.inherited) body.push(h(Callout, { key: 'inh' }, t('inherited')))

        if (data.skillsets.length === 0) {
          body.push(h('div', { key: 'empty', className: 'dcp-empty' },
            h('strong', null, t('empty.title')),
            h('div', { className: 'dcp-muted' }, t('empty.body')),
            h('button', { type: 'button', className: 'dcp-btn dcp-btn-primary', onClick: openPage }, h(PlusIcon), t('empty.action'))))
          return root(body)
        }

        const locked = busy !== null || !data.masking
        body.push(h('div', { key: 'presets', className: 'dcp-presets' },
          h('span', { className: 'dcp-head-title', style: { flex: 'none' } }, t('select.label')),
          ...['all', 'none'].map(preset => h('button', {
            key: preset,
            type: 'button',
            className: 'dcp-pill',
            'aria-pressed': data.preset === preset ? 'true' : 'false',
            title: t(`preset.${preset}.hint`),
            disabled: locked,
            onClick: () => { if (data.preset !== preset) run('skills/preset', { preset }, `preset:${preset}`) },
          }, t(`preset.${preset}`))),
          data.preset !== 'default' ? h('button', {
            type: 'button', className: 'dcp-link', title: t('preset.reset.hint'), disabled: locked,
            onClick: () => run('skills/preset', { preset: 'default' }, 'preset:default'),
          }, t('preset.reset')) : null))

        const filtering = query.trim() !== ''
        const shown = groups.filter(group => !filtering || group.skills.length > 0)
        body.push(h('div', { key: 'groups-head', className: 'dcp-head' }, h('span', { className: 'dcp-head-title' }, t('groups'))))
        body.push(h(SearchBox, { key: 'search', value: query, onChange: setQuery, placeholder: t('search') }))
        body.push(shown.length === 0
          ? h('div', { key: 'nomatch', className: 'dcp-faint' }, t('search.none'))
          : h('div', { key: 'groups', className: 'dcp-groups' }, shown.map(group => h(GroupCard, {
            key: group.id,
            group,
            t,
            open: filtering || open[group.id] === true,
            filtering,
            onToggle: () => setOpen(state => ({ ...state, [group.id]: !state[group.id] })),
            onSwitch: (id, on) => run('skills/switch', { skillset: id, on }, id),
            busy,
            disabled: locked,
            limit: full[group.id] ? undefined : SKILL_LIMIT,
            onMore: () => setFull(state => ({ ...state, [group.id]: true })),
          }))))
        body.push(h('div', { key: 'foot', className: 'dcp-foot' },
          h('div', { className: 'dcp-faint' }, t('footnote')),
          h('div', null, h('button', { type: 'button', className: 'dcp-link', onClick: openPage }, t('edit'), h(ArrowIcon)))))
        return root(body)
      }
    }

    // ---- main page ----------------------------------------------------------------

    function cloneSets(sets) {
      return sets.map(set => ({ id: set.id, title: set.title ?? '', include: [...set.include] }))
    }

    function sameSets(a, b) {
      return JSON.stringify(a) === JSON.stringify(b)
    }

    function idValid(id, sets) {
      return SKILLSET_ID.test(id) && !RESERVED.includes(id) && sets.filter(set => set.id === id).length === 1
    }

    function makePage(ctx, bound) {
      return function Page(props) {
        const t = useTranslate(props, bound)
        const [data, setData] = useState(null)
        const [error, setError] = useState(null)
        const [draft, setDraft] = useState([])
        const [selected, setSelected] = useState(null)
        const [pattern, setPattern] = useState('')
        const [filter, setFilter] = useState('')
        const [saving, setSaving] = useState(false)
        const [notice, setNotice] = useState(null)
        const [tick, setTick] = useState(0)
        const savedRef = useRef([])
        const patternRef = useRef(null)

        useEffect(() => {
          let live = true
          call('skills/state', { profile: true }).then(value => {
            if (!live) return
            const sets = cloneSets(value.skillsets)
            savedRef.current = sets
            setData(value)
            setDraft(sets)
            setSelected(current => current ?? sets[0]?.id ?? 'preset:all')
            setError(null)
          }, err => { if (live) setError(err.message) })
          return () => { live = false }
        }, [tick])

        const index = draft.findIndex(set => set.id === selected)
        const current = index >= 0 ? draft[index] : null
        const dirty = !sameSets(draft, savedRef.current)
        const skills = useMemo(() => (data?.skills?.filter(skill => skill.model) ?? []).sort((x, y) => x.name.localeCompare(y.name)), [data])

        const update = patch => {
          setNotice(null)
          setDraft(sets => sets.map((set, i) => (i === index ? { ...set, ...patch } : set)))
          if (patch.id !== undefined) setSelected(patch.id)
        }

        const stats = useMemo(() => {
          const counts = new Map(draft.map(set => [set.id, { count: 0, tokens: 0 }]))
          const members = new Map()
          let listed = 0
          let listedTokens = 0
          let all = 0
          let ungrouped = 0
          let ungroupedTokens = 0
          const startOn = new Set(draft.filter(set => startsOn(set, draft)).map(set => set.id))
          for (const skill of skills) {
            all += skill.tokens
            const ids = skillsetsOf(skill.name, draft)
            members.set(skill.name, ids)
            for (const id of ids) {
              const entry = counts.get(id)
              if (entry === undefined) continue
              entry.count += 1
              entry.tokens += skill.tokens
            }
            if (ids.length === 0) { ungrouped += 1; ungroupedTokens += skill.tokens }
            if (ids.length === 0 ? startOn.size > 0 : ids.some(id => startOn.has(id))) { listed += 1; listedTokens += skill.tokens }
          }
          return { counts, members, listed, listedTokens, all, ungrouped, ungroupedTokens }
        }, [draft, skills])

        const matched = useMemo(() => (current === null ? [] : skills.filter(skill => (stats.members.get(skill.name) ?? []).includes(current.id))), [current, skills, stats])
        const visible = useMemo(() => {
          const needle = filter.trim().toLowerCase()
          return needle === '' ? matched : matched.filter(skill => skill.name.includes(needle))
        }, [matched, filter])
        const unmatched = current === null ? [] : current.include.filter(p => !skills.some(skill => matchesPattern(skill.name, p)))
        const shared = current === null ? 0 : matched.filter(skill => (stats.members.get(skill.name) ?? []).length > 1).length
        const allValid = draft.every(set => idValid(set.id, draft))
        const loose = useMemo(() => skills.filter(skill => (stats.members.get(skill.name) ?? []).length === 0).map(skill => skill.name), [skills, stats])
        const hasDefault = draft.some(set => set.id === DEFAULT_ID)

        const addPattern = () => {
          const value = pattern.trim().toLowerCase()
          if (value === '' || current === null) return
          const values = value.split(/[\s,]+/u).filter(item => /^[a-z0-9*?][a-z0-9*?_-]*$/u.test(item) && !current.include.includes(item))
          if (values.length > 0) update({ include: [...current.include, ...values] })
          setPattern('')
        }

        const createSet = () => {
          let n = draft.length + 1
          while (draft.some(set => set.id === `group-${n}`)) n += 1
          const id = `group-${n}`
          setDraft(sets => [...sets, { id, title: '', include: [] }])
          setSelected(id)
          setNotice(null)
          setFilter('')
        }

        const removeSet = () => {
          if (current === null) return
          const next = draft.filter((_, i) => i !== index)
          setDraft(next)
          setSelected(next[Math.max(0, index - 1)]?.id ?? 'preset:all')
          setNotice(null)
        }

        const save = async () => {
          setSaving(true)
          setNotice(null)
          try {
            const value = await call('skills/save', { skillsets: draft })
            const sets = cloneSets(value.skillsets)
            savedRef.current = sets
            setData(value)
            setDraft(sets)
            setNotice({ tone: 'ok', text: t('page.saved') })
          } catch (err) {
            setNotice({ tone: 'error', text: err.message })
          } finally {
            setSaving(false)
          }
        }

        const head = h('header', { className: 'dcp-page-head' },
          h('div', { className: 'dcp-page-titlebar' }, h(PanelIcon, { size: 22 }), h('h1', { className: 'dcp-page-title' }, t('title'))),
          h('div', { className: 'dcp-page-sub' }, t('page.subtitle')),
          h(SectionTabs, { t }))
        const shell = (inner, foot) => h('div', { className: 'dcp-root dcp-page' }, h(Style), head,
          h('div', { className: 'dcp-page-body' }, h('div', { className: 'dcp-page-inner' }, inner)), foot ?? null)

        if (data === null) {
          return shell(error !== null
            ? h(Callout, { tone: 'error' }, error, ' ', h('button', { type: 'button', className: 'dcp-link', onClick: () => setTick(n => n + 1) }, t('retry')))
            : h('div', { className: 'dcp-faint' }, t('loading')))
        }

        const navItem = (key, isCurrent, onClick, title, sub, extra) => h('button', { key, type: 'button', className: 'dcp-nav-item', 'aria-current': isCurrent ? 'true' : 'false', onClick },
          extra,
          h('span', { className: 'dcp-nav-main' },
            h('span', { className: 'dcp-nav-title' }, ...title),
            sub ? h('span', { className: 'dcp-nav-sub' }, sub) : null))

        const nav = h('nav', { className: 'dcp-nav', 'aria-label': t('page.groups') },
          h('div', { className: 'dcp-nav-label' }, t('page.groups')),
          ...draft.map(set => {
            const info = stats.counts.get(set.id) ?? { count: 0, tokens: 0 }
            return navItem(`set:${set.id}`, set.id === selected, () => { setSelected(set.id); setFilter('') },
              [h('span', { key: 't' }, groupTitle(set)), startsOn(set, draft) && hasDefault ? h('span', { key: 'r', className: 'dcp-tag' }, t('group.start')) : null],
              t('group.meta', { count: info.count, tokens: formatTokens(info.tokens) }),
              h('span', { className: 'dcp-dot', 'data-on': startsOn(set, draft) ? 'true' : 'false', 'aria-hidden': true }))
          }),
          h('button', { key: '__new', type: 'button', className: 'dcp-nav-item dcp-nav-new', onClick: createSet }, h(PlusIcon), t('page.new')),
          !hasDefault && draft.length > 0 ? h('div', { key: '__nodefault', className: 'dcp-faint', style: { padding: '4px 10px' } }, t('page.startNone')) : null,
          h('div', { className: 'dcp-nav-label' }, t('page.presets')),
          ...['all', 'none'].map(preset => navItem(`preset:${preset}`, selected === `preset:${preset}`, () => setSelected(`preset:${preset}`),
            [h('span', { key: 't' }, t(`preset.${preset}`)), h('span', { key: 'b', className: 'dcp-tag' }, t('page.builtin'))],
            t(`preset.${preset}.hint`),
            h('span', { className: 'dcp-dot', 'data-preset': preset, 'aria-hidden': true }))))

        let editor
        if (selected === 'preset:all' || selected === 'preset:none') {
          const preset = selected.slice('preset:'.length)
          editor = h('section', { className: 'dcp-card' },
            h('div', { className: 'dcp-card-head' },
              h('div', { className: 'dcp-card-title' }, h('span', null, t(`preset.${preset}`)), h('span', { className: 'dcp-tag' }, t('page.builtin')))),
            h('div', { className: 'dcp-preset-body' },
              h('div', null, preset === 'all'
                ? t('page.preset.all', { total: skills.length, tokens: formatTokens(stats.all) })
                : t('page.preset.none')),
              h(Meter, { part: preset === 'all' ? stats.all : 0, whole: stats.all, label: t(`preset.${preset}`) }),
              h('div', { className: 'dcp-faint' }, t('page.preset.use', { command: `/skills ${preset}` }))))
        } else if (current === null) {
          editor = h('section', { className: 'dcp-card' }, h('div', { className: 'dcp-preset-body dcp-muted' }, draft.length === 0 ? t('empty.body') : t('page.select')))
        } else {
          const info = stats.counts.get(current.id) ?? { count: 0, tokens: 0 }
          const ok = idValid(current.id, draft)
          editor = h('section', { className: 'dcp-card', 'aria-label': groupTitle(current) },
            h('div', { className: 'dcp-card-head' },
              h('div', { className: 'dcp-card-title' }, h('span', null, groupTitle(current)), h('span', { className: 'dcp-mono dcp-faint' }, current.id)),
              h('button', { type: 'button', className: 'dcp-btn dcp-btn-danger', onClick: removeSet }, h(TrashIcon), t('page.delete'))),
            h('div', { className: 'dcp-card-body' },
              h('div', { className: 'dcp-grid2' },
                h('div', { className: 'dcp-field' },
                  h('label', { className: 'dcp-label', htmlFor: 'dcp-title' }, t('page.titleField')),
                  h('input', { id: 'dcp-title', className: 'dcp-input', value: current.title, placeholder: current.id, onChange: event => update({ title: event.target.value }) })),
                h('div', { className: 'dcp-field' },
                  h('label', { className: 'dcp-label', htmlFor: 'dcp-id' }, t('page.id')),
                  h('input', { id: 'dcp-id', className: 'dcp-input dcp-mono', value: current.id, 'aria-invalid': ok ? undefined : 'true', onChange: event => update({ id: event.target.value.trim().toLowerCase() }) }),
                  h('div', { className: ok ? 'dcp-faint' : 'dcp-error' }, ok ? t('page.id.hint') : t('page.invalidId')))),
              current.id === DEFAULT_ID ? h(Callout, null, t('page.start')) : null,
              h('div', { className: 'dcp-field' },
                h('div', { className: 'dcp-label' }, t('page.patterns')),
                h('div', { className: 'dcp-tags', onClick: () => patternRef.current?.focus() },
                  ...current.include.map(item => h('span', { key: item, className: 'dcp-chip dcp-mono', 'data-unmatched': unmatched.includes(item) ? 'true' : 'false' }, item,
                    h('button', { type: 'button', 'aria-label': `remove ${item}`, onClick: () => update({ include: current.include.filter(value => value !== item) }) }, h(CloseIcon)))),
                  h('input', {
                    ref: patternRef,
                    list: 'dcp-skill-names',
                    'aria-label': t('page.patterns.add'),
                    placeholder: t('page.patterns.add'),
                    value: pattern,
                    onChange: event => setPattern(event.target.value),
                    onKeyDown: event => {
                      if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addPattern() }
                      if (event.key === 'Backspace' && pattern === '' && current.include.length > 0) update({ include: current.include.slice(0, -1) })
                    },
                    onBlur: addPattern,
                  })),
                h('datalist', { id: 'dcp-skill-names' }, skills.filter(skill => !current.include.includes(skill.name)).map(skill => h('option', { key: skill.name, value: skill.name }))),
                h('div', { className: 'dcp-faint' }, t('page.patterns.hint')),
                loose.length > 0 ? h('div', null, h('button', {
                  type: 'button', className: 'dcp-btn',
                  onClick: () => update({ include: [...current.include, ...loose.filter(name => !current.include.includes(name))] }),
                }, h(PlusIcon), t('page.addLoose', { count: loose.length }))) : null,
                unmatched.length > 0 ? h('div', { className: 'dcp-error' }, t('page.unmatched', { patterns: unmatched.join(', ') })) : null),
              h('div', { className: 'dcp-field' },
                h('div', { className: 'dcp-matches-head' },
                  h('div', { className: 'dcp-label' }, t('page.matches', { count: info.count, tokens: formatTokens(info.tokens) })),
                  matched.length > 12 ? h(SearchBox, { value: filter, onChange: setFilter, placeholder: t('page.filter') }) : null),
                shared > 0 ? h('div', { className: 'dcp-faint' }, t('page.shared', { count: shared })) : null,
                visible.length > 0
                  ? h('ul', { className: 'dcp-preview', style: { listStyle: 'none', margin: 0 } }, h(SkillRows, { skills: visible, t, dim: false }))
                  : null)))
        }

        const foot = h('footer', { className: 'dcp-page-foot' },
          h('div', { className: 'dcp-page-foot-inner' },
            h('div', { className: 'dcp-page-budget' },
              h('div', { className: 'dcp-muted', style: { fontSize: 12 } }, t('page.footer', {
                listed: stats.listed, total: skills.length, tokens: formatTokens(stats.listedTokens), all: formatTokens(stats.all),
              })),
              h(Meter, { part: stats.listedTokens, whole: stats.all, label: t('budget.title') })),
            h('div', { className: 'dcp-page-actions' },
              notice !== null
                ? h('span', { className: notice.tone === 'error' ? 'dcp-error' : 'dcp-faint' }, notice.text)
                : (dirty ? h('span', { className: 'dcp-faint' }, t('page.unsaved')) : null),
              !data.configWritable ? h('span', { className: 'dcp-error' }, t('page.readOnly')) : null,
              h('button', { type: 'button', className: 'dcp-btn dcp-btn-ghost', disabled: !dirty || saving, onClick: () => { setDraft(cloneSets(savedRef.current)); setNotice(null) } }, t('page.revert')),
              h('button', { type: 'button', className: 'dcp-btn dcp-btn-primary', disabled: !dirty || saving || !allValid || !data.configWritable, onClick: save }, saving ? t('page.saving') : t('page.save')))))

        return shell(h('div', { className: 'dcp-cols' }, nav, editor), foot)
      }
    }

    // ---- composer button ------------------------------------------------------------

    const CheckIcon = () => h(Icon, { size: 12, d: 'm5 12.5 4.5 4.5L19 7.5', strokeWidth: 2.4 })

    /** One multi-select list: All, every group, None. */
    function selectionRows(data, t) {
      return [
        { key: 'preset:all', kind: 'preset', id: 'all', title: t('preset.all'), sub: t('preset.all.hint'), checked: data.preset === 'all' },
        ...data.skillsets.map(set => ({
          key: `set:${set.id}`,
          kind: 'set',
          id: set.id,
          title: groupTitle(set),
          sub: t('group.meta', { count: set.count, tokens: formatTokens(set.tokens) }),
          tag: set.enabled && data.skillsets.some(item => !item.enabled) ? t('group.start') : undefined,
          checked: set.active,
        })),
        { key: 'preset:none', kind: 'preset', id: 'none', title: t('preset.none'), sub: t('preset.none.hint'), checked: data.preset === 'none' },
      ]
    }

    const ChipChevron = () => h(Icon, { size: 14, d: 'm6 9 6 6 6-6' })

    /** Short label for the session's state: active group titles, or All / None. */
    function chipLabel(data, t) {
      if (data === null || data.skillsets.length === 0) return t('chip.label')
      const active = data.skillsets.filter(set => set.active)
      if (data.preset === 'all') return t('chip.all')
      if (data.preset === 'none') return t('chip.none')
      if (active.length > 2) return t('chip.groups', { count: active.length })
      return active.map(groupTitle).join(' + ')
    }

    function makeComposerChip(ctx, bound) {
      const openPage = () => {
        try { ctx.get('layout')?.selectPanel(PANEL_ID) } catch { /* page not registered */ }
      }
      return function ComposerSkills(props) {
        const t = useTranslate(props, bound)
        const sessionId = [props.contextPanelSessionId, props.sessionId].find(value => typeof value === 'string' && value !== '') ?? ''
        const useProjection = typeof props.useProjection === 'function' ? props.useProjection : () => undefined
        const logged = useProjection(PROJECTION_KEY)
        const [data, setData] = useState(null)
        const [error, setError] = useState(null)
        const [open, setOpen] = useState(false)
        const [busy, setBusy] = useState(null)
        const [pos, setPos] = useState(null)
        const anchorRef = useRef(null)
        const popRef = useRef(null)

        useEffect(() => {
          if (sessionId === '') return undefined
          let live = true
          call('skills/state', { sessionId, brief: true }).then(value => { if (live) { setData(value); setError(null) } }, err => { if (live) setError(err.message) })
          return () => { live = false }
        }, [sessionId, logged, open])

        const place = useCallback(() => {
          const rect = anchorRef.current?.getBoundingClientRect()
          if (rect === undefined) return
          const width = Math.min(304, window.innerWidth - 16)
          setPos({ left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)), bottom: window.innerHeight - rect.top + 8 })
        }, [])

        useEffect(() => {
          if (!open) return undefined
          place()
          const onDown = event => {
            if (popRef.current?.contains(event.target) || anchorRef.current?.contains(event.target)) return
            setOpen(false)
          }
          const onKey = event => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            event.stopPropagation()
            setOpen(false)
            anchorRef.current?.focus()
          }
          window.addEventListener('mousedown', onDown, true)
          window.addEventListener('keydown', onKey, true)
          window.addEventListener('resize', place)
          requestAnimationFrame(() => popRef.current?.querySelector('button:not(:disabled)')?.focus())
          return () => {
            window.removeEventListener('mousedown', onDown, true)
            window.removeEventListener('keydown', onKey, true)
            window.removeEventListener('resize', place)
          }
        }, [open, place])

        const run = useCallback(async (route, body, key) => {
          setBusy(key)
          try {
            setData(await call(route, { sessionId, brief: true, ...body }))
            setError(null)
          } catch (err) {
            setError(err.message)
          } finally {
            setBusy(null)
          }
        }, [sessionId])

        if (sessionId === '' || (data !== null && data.skillsets.length === 0 && !open)) return null
        const label = chipLabel(data, t)
        const tip = data === null ? t('chip.label') : t('chip.tip', { listed: data.listed.count, total: data.total.count, tokens: formatTokens(data.listed.tokens) })
        const locked = busy !== null || data === null || !data.masking

        const trigger = h('button', {
          ref: anchorRef,
          type: 'button',
          className: 'dcp-chip-btn',
          'aria-haspopup': 'dialog',
          'aria-expanded': open ? 'true' : 'false',
          'aria-label': tip,
          title: tip,
          onClick: () => setOpen(value => !value),
        },
        h('span', { className: 'dcp-chip-icon', 'aria-hidden': true }, h(PanelIcon, { size: 14 })),
        h('span', { className: 'dcp-chip-text' }, label),
        h('span', { className: 'dcp-chip-chev', 'aria-hidden': true }, h(ChipChevron)))

        if (!open || pos === null) return trigger
        const popover = h('div', {
          ref: popRef,
          className: 'dcp-pop',
          role: 'dialog',
          'aria-label': t('groups'),
          style: { left: pos.left, bottom: pos.bottom },
        },
        h('div', { className: 'dcp-pop-head' },
          h('span', { className: 'dcp-pop-title' }, t('groups')),
          data !== null ? h('span', { className: 'dcp-pop-stat' }, `${data.listed.count}/${data.total.count} · ${t('budget.tokens', { tokens: formatTokens(data.listed.tokens) })}`) : null),
        data !== null ? h(Meter, { part: data.listed.tokens, whole: data.total.tokens, label: t('budget.title') }) : h('div', { className: 'dcp-faint' }, t('loading')),
        error !== null ? h('div', { className: 'dcp-error' }, error) : null,
        data !== null ? h('div', { className: 'dcp-pop-list', role: 'group', 'aria-label': t('groups') },
          ...selectionRows(data, t).map(row => h('button', {
            key: row.key,
            type: 'button',
            role: 'menuitemcheckbox',
            'aria-checked': row.checked ? 'true' : 'false',
            'aria-label': row.sub ? `${row.title}, ${row.sub}` : row.title,
            className: 'dcp-pop-row',
            'data-kind': row.kind,
            disabled: locked,
            onClick: () => {
              if (row.kind === 'set') run('skills/switch', { skillset: row.id, on: !row.checked }, row.key)
              else if (!row.checked) run('skills/preset', { preset: row.id }, row.key)
            },
          },
          h('span', { className: 'dcp-check', 'data-checked': row.checked ? 'true' : 'false', 'aria-busy': busy === row.key ? 'true' : undefined, 'aria-hidden': true }, h(CheckIcon)),
          h('span', { className: 'dcp-pop-row-main' },
            h('span', { className: 'dcp-pop-row-title' },
              h('span', null, row.title),
              row.tag ? h('span', { className: 'dcp-tag' }, row.tag) : null),
            row.sub ? h('span', { className: 'dcp-pop-row-sub' }, row.sub) : null)))) : null,
        h('div', { className: 'dcp-pop-foot' },
          data !== null && data.preset !== 'default'
            ? h('button', { type: 'button', className: 'dcp-link', title: t('preset.reset.hint'), disabled: locked, onClick: () => run('skills/preset', { preset: 'default' }, 'preset:default') }, t('chip.reset'))
            : h('span', { className: 'dcp-faint' }, '/skills'),
          h('button', { type: 'button', className: 'dcp-link', onClick: () => { setOpen(false); openPage() } }, t('chip.manage'), h(ArrowIcon))))
        return h(React.Fragment, null, trigger, ReactDOM.createPortal(popover, document.body))
      }
    }

    // ---- bare /skills picker ------------------------------------------------------------

    function commandOptions(data, t) {
      return selectionRows(data, t).map(row => ({
        id: row.kind === 'set' ? `set:${row.checked ? 'off' : 'on'}:${row.id}` : `preset:${row.id}`,
        label: row.title,
        ...(row.kind === 'set' ? { badge: t(row.checked ? 'cmd.on' : 'cmd.off') } : {}),
        detail: row.kind === 'set' ? `${t(row.checked ? 'cmd.turnOff' : 'cmd.turnOn')} · ${row.sub}` : row.sub,
        ...(row.kind === 'preset' && row.checked ? { active: true } : {}),
      }))
    }

    async function onCommandPick(option, sessionId) {
      const [kind, a, b] = String(option.id).split(':')
      if (kind === 'preset') await call('skills/preset', { sessionId, preset: a, brief: true })
      else if (kind === 'set') await call('skills/switch', { sessionId, skillset: b, on: a === 'on', brief: true })
    }

    // ---- registration ---------------------------------------------------------------

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'context-panel: dictionaries')
        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.dataset.contextPanel = ''
          tag.textContent = CSS
          document.head.appendChild(tag)
          return () => { tag.remove() }
        }, 'context-panel: styles')
        const t = ctx.locale.bind(NS)
        const SessionTab = makeSessionTab(ctx, t)
        const Page = makePage(ctx, t)
        const ComposerSkills = makeComposerChip(ctx, t)

        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'dsh-context-panel',
          order: 50,
          locale: NS,
          inject: sessionId => ({ contextPanelSessionId: sessionId }),
        }, ComposerSkills))

        ctx.inject(['commandUi'], scoped => {
          const ui = scoped.commandUi
          if (ui === undefined || typeof ui.decorate !== 'function') return
          scoped.effect(() => ui.decorate({
            name: 'skills',
            available: () => true,
            ui: {
              kind: 'popupSelect',
              searchLabels: () => ({ placeholder: t('cmd.search'), empty: t('cmd.empty'), noResults: t('cmd.noResults') }),
              options: async session => commandOptions(await call('skills/state', { sessionId: session.sessionId, brief: true }), t),
              onSelect: (option, session) => onCommandPick(option, session.sessionId),
            },
          }), 'context-panel: /skills picker')
        })

        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, Page))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 30, label: () => t('title'), locale: NS,
        }, props => h(PanelIcon, { size: typeof props?.size === 'number' ? props.size : undefined })))

        ctx.inject(['sidebarRightTabs'], scoped => {
          const tabs = scoped.sidebarRightTabs
          if (tabs === undefined || typeof tabs.register !== 'function') return
          scoped.effect(() => tabs.register({
            id: TAB_ID,
            kind: TAB_ID,
            title: () => t('title'),
            guide: [{ id: TAB_ID, order: 30, title: () => t('title'), description: () => t('guide.description'), icon: PanelIcon }],
          }), 'context-panel: right tab type')
          scoped.slots.inject('sidebar.right.pane.tab', () => scoped.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID, locale: NS }, SessionTab))
        })
      },
    }
  },
})
