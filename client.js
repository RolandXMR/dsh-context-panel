/**
 * dsh-context-panel — browser half.
 *
 * - Right-sidebar tab "Context Panel": this session's skillsets (switches),
 *   catalog size, and the skills behind each skillset.
 * - Left-sidebar entry and main page "Context Panel": define skillsets for the
 *   whole profile, with a live preview of what each pattern matches.
 *
 * Data comes from the Host routes under /api/context-panel/ and the session
 * projection `contextPanel` (re-fetch trigger). Plain React without JSX, so
 * the bundle needs no build step. Styles use the host's --dsw-alias-* tokens.
 */
window.__ModuleLoader__.load({
  id: 'dsh-context-panel',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useCallback, useRef } = React

    const NS = 'contextPanel'
    const PANEL_ID = 'dsh-context-panel'
    const TAB_ID = 'dsh-context-panel'
    const PROJECTION_KEY = 'contextPanel'

    const DICT = {
      en: {
        'title': 'Context panel',
        'guide.description': 'Choose which skillsets this session lists',
        'section.skills': 'Skills',
        'section.tools': 'Tools',
        'section.prompt': 'System prompt',
        'section.soon': 'soon',
        'noSession': 'Open a session to manage its skills.',
        'loading': 'Loading…',
        'retry': 'Retry',
        'listed': 'Listed',
        'hidden': 'Hidden',
        'skills': '{count} skills',
        'tokens': '~{tokens} tokens',
        'skillsets': 'Skillsets',
        'ungrouped': 'Ungrouped',
        'ungrouped.note': 'always listed',
        'default.on': 'on by default',
        'default.off': 'off by default',
        'session.changed': 'changed in this session',
        'inherited': 'Following the parent session until this session changes its own skillsets.',
        'noMask': 'Skill hiding is unavailable in this DSH version; every skill stays listed.',
        'incomplete': 'Some skill sources could not be read; counts may be incomplete.',
        'reset': 'Reset to defaults',
        'filter': 'Filter skills…',
        'filter.none': 'No skill matches the filter.',
        'state.hidden': 'hidden',
        'state.listed': 'listed',
        'state.userOnly': '/ only',
        'footnote': 'Turning a skillset on adds one updated skill list to this conversation. Hidden skills stay available through the skillset tool and as /name.',
        'edit': 'Edit skillsets',
        'empty.title': 'No skillsets yet',
        'empty.body': 'Every skill is listed in every session. Group skills into skillsets to hide the ones a task does not need.',
        'empty.action': 'Define skillsets',
        'page.subtitle': 'Group skills into skillsets. Skills in a skillset that is off are hidden from new sessions; a session can switch skillsets in its Context panel tab or with /skills.',
        'page.new': 'New skillset',
        'page.select': 'Select a skillset or create one.',
        'page.id': 'Id',
        'page.id.hint': 'Used by /skills on <id>. Lowercase letters, digits, "-" and "_".',
        'page.titleField': 'Title',
        'page.enabled': 'On in new sessions',
        'page.patterns': 'Skills',
        'page.patterns.hint': 'Skill names or globs such as bytedance-*. Press Enter to add.',
        'page.patterns.add': 'Add name or glob',
        'page.matches': 'Matches {count} skills · ~{tokens} tokens',
        'page.unmatched': 'Matches nothing: {patterns}',
        'page.shared': 'Also in another skillset: {count}',
        'page.footer': 'New sessions list {listed} of {total} skills · ~{tokens} tokens (all skills: ~{all})',
        'page.save': 'Save',
        'page.saving': 'Saving…',
        'page.saved': 'Saved. New and open sessions use it from their next step.',
        'page.revert': 'Revert',
        'page.delete': 'Delete skillset',
        'page.readOnly': 'This profile cannot save plugin settings from here.',
        'page.invalidId': 'Id must be lowercase letters, digits, "-" or "_", and unique.',
        'page.more': '… and {count} more',
        'page.unsaved': 'Unsaved changes',
      },
      zh: {
        'title': '上下文面板',
        'guide.description': '选择本会话列出哪些技能组',
        'section.skills': '技能',
        'section.tools': '工具',
        'section.prompt': '系统提示词',
        'section.soon': '即将推出',
        'noSession': '打开一个会话来管理它的技能。',
        'loading': '加载中…',
        'retry': '重试',
        'listed': '已列出',
        'hidden': '已隐藏',
        'skills': '{count} 个技能',
        'tokens': '约 {tokens} tokens',
        'skillsets': '技能组',
        'ungrouped': '未分组',
        'ungrouped.note': '始终列出',
        'default.on': '默认开启',
        'default.off': '默认关闭',
        'session.changed': '本会话已修改',
        'inherited': '本会话沿用父会话的技能组，直到它自己修改。',
        'noMask': '当前 DSH 版本不支持隐藏技能，所有技能仍会列出。',
        'incomplete': '部分技能来源无法读取，数量可能不完整。',
        'reset': '恢复默认',
        'filter': '筛选技能…',
        'filter.none': '没有匹配的技能。',
        'state.hidden': '已隐藏',
        'state.listed': '已列出',
        'state.userOnly': '仅 /',
        'footnote': '开启一个技能组会在本对话中追加一份更新后的技能列表。隐藏的技能仍可通过 skillset 工具或 /技能名 使用。',
        'edit': '编辑技能组',
        'empty.title': '还没有技能组',
        'empty.body': '目前每个会话都会列出所有技能。把技能分组后，可以隐藏任务用不到的技能。',
        'empty.action': '定义技能组',
        'page.subtitle': '把技能分成技能组。关闭的技能组中的技能在新会话里隐藏；每个会话可在右侧「上下文面板」标签页或用 /skills 切换。',
        'page.new': '新建技能组',
        'page.select': '选择一个技能组，或新建一个。',
        'page.id': 'Id',
        'page.id.hint': '用于 /skills on <id>。只能包含小写字母、数字、"-" 和 "_"。',
        'page.titleField': '标题',
        'page.enabled': '新会话中开启',
        'page.patterns': '技能',
        'page.patterns.hint': '技能名或通配符，如 bytedance-*。按回车添加。',
        'page.patterns.add': '添加技能名或通配符',
        'page.matches': '匹配 {count} 个技能 · 约 {tokens} tokens',
        'page.unmatched': '未匹配任何技能：{patterns}',
        'page.shared': '同时属于其他技能组：{count}',
        'page.footer': '新会话列出 {listed}/{total} 个技能 · 约 {tokens} tokens（全部技能：约 {all}）',
        'page.save': '保存',
        'page.saving': '保存中…',
        'page.saved': '已保存。新会话和已打开的会话从下一步开始生效。',
        'page.revert': '还原',
        'page.delete': '删除技能组',
        'page.readOnly': '此配置档无法在这里保存插件设置。',
        'page.invalidId': 'Id 只能包含小写字母、数字、"-" 或 "_"，且不能重复。',
        'page.more': '… 还有 {count} 个',
        'page.unsaved': '有未保存的修改',
      },
    }

    // ---- shared helpers -------------------------------------------------

    const SKILLSET_ID = /^[a-z0-9][a-z0-9_-]{0,47}$/u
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
    function matchesSet(name, set) {
      return set.include.some(pattern => matchesPattern(name, pattern))
    }
    function formatTokens(value) {
      const n = Number(value) || 0
      if (n < 1000) return String(n)
      if (n < 10000) return `${(n / 1000).toFixed(1)}k`
      return `${Math.round(n / 1000)}k`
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

    const CSS = `
.dcp-root{display:flex;flex-direction:column;gap:12px;padding:12px 14px 20px;font-size:13px;line-height:1.45;color:var(--dsw-alias-label-primary,inherit);box-sizing:border-box;min-height:100%}
.dcp-root *{box-sizing:border-box}
.dcp-sections{display:flex;gap:4px;border-bottom:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));padding-bottom:8px}
.dcp-section{border:0;background:transparent;color:var(--dsw-alias-label-secondary,inherit);padding:4px 10px;border-radius:8px;font:inherit;cursor:pointer}
.dcp-section[aria-selected="true"]{background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.16));color:var(--dsw-alias-label-primary,inherit);font-weight:600}
.dcp-section:disabled{cursor:default;color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-soon{font-size:11px;margin-left:4px;color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-muted{color:var(--dsw-alias-label-secondary,inherit)}
.dcp-faint{color:var(--dsw-alias-label-tertiary,inherit);font-size:12px}
.dcp-error{color:var(--dsw-alias-state-error-primary,#d33)}
.dcp-warn{color:var(--dsw-alias-state-warn-primary,#b80);font-size:12px}
.dcp-summary{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.dcp-stat{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));border-radius:10px;padding:8px 10px;background:var(--dsw-alias-bg-layer-2,transparent)}
.dcp-stat-label{font-size:12px;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-stat-value{font-size:18px;font-weight:600}
.dcp-h{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,inherit);text-transform:none;margin:4px 0 0}
.dcp-list{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));border-radius:10px;overflow:hidden}
.dcp-row{display:flex;align-items:center;gap:10px;padding:8px 10px;min-height:44px}
.dcp-row+.dcp-row{border-top:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2))}
.dcp-row-main{flex:1;min-width:0}
.dcp-row-title{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-row-sub{font-size:12px;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-code{font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px}
.dcp-switch{position:relative;flex:none;width:32px;height:18px;border-radius:9px;border:0;padding:0;cursor:pointer;background:var(--dsw-alias-border-l3,rgba(127,127,127,.35));transition:background .15s}
.dcp-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary,#3b82f6)}
.dcp-switch::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.25)}
.dcp-switch[aria-checked="true"]::after{transform:translateX(14px)}
.dcp-switch:disabled{opacity:.5;cursor:default}
.dcp-switch:focus-visible,.dcp-btn:focus-visible,.dcp-section:focus-visible,.dcp-group-head:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#3b82f6);outline-offset:2px}
.dcp-input{width:100%;font:inherit;color:inherit;background:var(--dsw-alias-bg-layer-1,transparent);border:1px solid var(--dsw-alias-border-l3,rgba(127,127,127,.3));border-radius:8px;padding:6px 9px;outline:none}
.dcp-input:focus{border-color:var(--dsw-alias-brand-primary,#3b82f6)}
.dcp-btn{font:inherit;font-size:12px;border:1px solid var(--dsw-alias-border-l3,rgba(127,127,127,.3));background:transparent;color:inherit;border-radius:8px;padding:5px 10px;cursor:pointer}
.dcp-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}
.dcp-btn:disabled{opacity:.5;cursor:default}
.dcp-btn-primary{background:var(--dsw-alias-button-primary-fill,#3b82f6);border-color:transparent;color:var(--dsw-alias-label-primary-foreground,#fff)}
.dcp-btn-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover,#2f6fe0)}
.dcp-btn-danger{color:var(--dsw-alias-state-error-primary,#d33)}
.dcp-link{border:0;background:transparent;color:var(--dsw-alias-brand-primary,#3b82f6);font:inherit;padding:0;cursor:pointer}
.dcp-group{border-top:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2))}
.dcp-group:first-child{border-top:0}
.dcp-group-head{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;color:inherit;font:inherit;padding:7px 10px;cursor:pointer;text-align:left}
.dcp-group-head:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dcp-chev{display:inline-block;width:10px;transition:transform .15s;color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-chev[data-open="true"]{transform:rotate(90deg)}
.dcp-badge{font-size:11px;padding:1px 6px;border-radius:6px;background:var(--dsw-alias-bg-layer-3,rgba(127,127,127,.12));color:var(--dsw-alias-label-secondary,inherit);white-space:nowrap}
.dcp-badge[data-tone="off"]{color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-badge[data-tone="on"]{color:var(--dsw-alias-state-success-primary,#2a7)}
.dcp-skill{display:flex;align-items:baseline;gap:8px;padding:3px 10px 3px 28px}
.dcp-skill[data-hidden="true"] .dcp-skill-name{color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-skill-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.dcp-page{padding:24px 32px;max-width:1080px;margin:0 auto;width:100%}
.dcp-page-title{font-size:20px;font-weight:600;margin:0}
.dcp-cols{display:grid;grid-template-columns:240px 1fr;gap:16px;align-items:start}
.dcp-nav{display:flex;flex-direction:column;gap:2px}
.dcp-nav-item{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;color:inherit;font:inherit;text-align:left;padding:7px 10px;border-radius:8px;cursor:pointer}
.dcp-nav-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dcp-nav-item[aria-current="true"]{background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.16));font-weight:600}
.dcp-nav-item:disabled{cursor:default}
.dcp-card{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:14px;background:var(--dsw-alias-bg-layer-1,transparent)}
.dcp-field{display:flex;flex-direction:column;gap:5px}
.dcp-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-chips{display:flex;flex-wrap:wrap;gap:6px}
.dcp-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 4px 2px 8px;border-radius:7px;background:var(--dsw-alias-bg-layer-3,rgba(127,127,127,.12))}
.dcp-chip button{border:0;background:transparent;color:var(--dsw-alias-label-tertiary,inherit);cursor:pointer;font:inherit;padding:0 4px;border-radius:4px}
.dcp-chip button:hover{color:var(--dsw-alias-label-primary,inherit)}
.dcp-preview{max-height:320px;overflow:auto;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));border-radius:8px;padding:4px 0}
.dcp-preview .dcp-skill{padding-left:10px}
.dcp-footer{border-top:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2));padding-top:12px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
@media (max-width:760px){.dcp-cols{grid-template-columns:1fr}.dcp-page{padding:16px}}
`

    function Style() {
      return h('style', null, CSS)
    }

    function Switch({ checked, onChange, disabled, label }) {
      return h('button', {
        type: 'button',
        role: 'switch',
        className: 'dcp-switch',
        'aria-checked': checked ? 'true' : 'false',
        'aria-label': label,
        disabled,
        onClick: () => onChange(!checked),
      })
    }

    function PanelIcon({ size }) {
      const s = typeof size === 'number' ? size : 16
      return h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: 'M12 3 3 7.5 12 12l9-4.5L12 3Z' }),
        h('path', { d: 'm3 12 9 4.5 9-4.5' }),
        h('path', { d: 'm3 16.5 9 4.5 9-4.5', opacity: 0.55 }))
    }

    function SectionTabs({ t }) {
      const soon = key => h('button', { type: 'button', className: 'dcp-section', role: 'tab', 'aria-selected': 'false', disabled: true, key },
        t(`section.${key}`), h('span', { className: 'dcp-soon' }, t('section.soon')))
      return h('div', { className: 'dcp-sections', role: 'tablist' },
        h('button', { type: 'button', className: 'dcp-section', role: 'tab', 'aria-selected': 'true' }, t('section.skills')),
        soon('tools'), soon('prompt'))
    }

    // ---- session tab ------------------------------------------------------

    function useTranslate(props, bound) {
      return typeof props.t === 'function' ? props.t : bound
    }

    function SkillGroup({ title, badge, tone, skills, open, onToggle, t }) {
      return h('div', { className: 'dcp-group' },
        h('button', { type: 'button', className: 'dcp-group-head', 'aria-expanded': open ? 'true' : 'false', onClick: onToggle },
          h('span', { className: 'dcp-chev', 'data-open': open ? 'true' : 'false' }, '›'),
          h('span', { className: 'dcp-row-main dcp-row-title' }, title),
          h('span', { className: 'dcp-badge', 'data-tone': tone }, badge),
          h('span', { className: 'dcp-faint' }, String(skills.length))),
        open ? skills.map(skill => h('div', { key: skill.name, className: 'dcp-skill', 'data-hidden': skill.hidden ? 'true' : 'false', title: skill.description },
          h('span', { className: 'dcp-skill-name dcp-code' }, skill.name),
          !skill.model ? h('span', { className: 'dcp-faint' }, t('state.userOnly')) : null,
          h('span', { className: 'dcp-faint' }, `~${formatTokens(skill.tokens)}`))) : null)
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
        const [filter, setFilter] = useState('')
        const [open, setOpen] = useState({})
        const [tick, setTick] = useState(0)

        useEffect(() => {
          if (sessionId === '') return undefined
          let live = true
          call('skills/state', { sessionId }).then(value => { if (live) { setData(value); setError(null) } }, err => { if (live) setError(err.message) })
          return () => { live = false }
        }, [sessionId, logged, tick])

        const toggle = useCallback(async (id, on) => {
          setBusy(id)
          try {
            const value = await call('skills/switch', { sessionId, skillset: id, on })
            setData(value)
            setError(null)
          } catch (err) {
            setError(err.message)
          } finally {
            setBusy(null)
          }
        }, [sessionId])

        const reset = useCallback(async () => {
          setBusy('*')
          try { setData(await call('skills/reset', { sessionId })) } catch (err) { setError(err.message) } finally { setBusy(null) }
        }, [sessionId])

        const groups = useMemo(() => {
          if (data === null) return []
          const query = filter.trim().toLowerCase()
          const pick = skill => query === '' || skill.name.includes(query) || skill.description.toLowerCase().includes(query)
          const list = data.skillsets.map(set => ({
            id: set.id,
            title: set.title ? `${set.id} · ${set.title}` : set.id,
            active: set.active,
            skills: data.skills.filter(skill => skill.sets.includes(set.id) && pick(skill)),
          }))
          list.push({ id: '', title: t('ungrouped'), active: true, ungrouped: true, skills: data.skills.filter(skill => skill.sets.length === 0 && pick(skill)) })
          return list
        }, [data, filter, t])

        const children = [h(Style, { key: 'style' }), h(SectionTabs, { key: 'tabs', t })]
        if (sessionId === '') {
          children.push(h('div', { key: 'none', className: 'dcp-muted' }, t('noSession')))
          return h('div', { className: 'dcp-root' }, children)
        }
        if (error !== null) {
          children.push(h('div', { key: 'err', className: 'dcp-actions' },
            h('span', { className: 'dcp-error' }, error),
            h('button', { type: 'button', className: 'dcp-btn', onClick: () => setTick(n => n + 1) }, t('retry'))))
        }
        if (data === null) {
          if (error === null) children.push(h('div', { key: 'loading', className: 'dcp-muted' }, t('loading')))
          return h('div', { className: 'dcp-root' }, children)
        }

        children.push(h('div', { key: 'summary', className: 'dcp-summary' },
          h('div', { className: 'dcp-stat' },
            h('div', { className: 'dcp-stat-label' }, t('listed')),
            h('div', { className: 'dcp-stat-value' }, `${data.listed.count}/${data.total.count}`),
            h('div', { className: 'dcp-faint' }, t('tokens', { tokens: formatTokens(data.listed.tokens) }))),
          h('div', { className: 'dcp-stat' },
            h('div', { className: 'dcp-stat-label' }, t('hidden')),
            h('div', { className: 'dcp-stat-value' }, String(data.hidden.count)),
            h('div', { className: 'dcp-faint' }, t('tokens', { tokens: formatTokens(data.hidden.tokens) })))))
        if (!data.masking) children.push(h('div', { key: 'nomask', className: 'dcp-warn' }, t('noMask')))
        if (!data.complete) children.push(h('div', { key: 'inc', className: 'dcp-warn' }, t('incomplete')))
        if (data.inherited) children.push(h('div', { key: 'inh', className: 'dcp-faint' }, t('inherited')))

        if (data.skillsets.length === 0) {
          children.push(h('div', { key: 'empty', className: 'dcp-card' },
            h('div', { className: 'dcp-row-title' }, t('empty.title')),
            h('div', { className: 'dcp-muted' }, t('empty.body')),
            h('div', null, h('button', { type: 'button', className: 'dcp-btn dcp-btn-primary', onClick: openPage }, t('empty.action')))))
        } else {
          const anyOverride = data.skillsets.some(set => set.overridden)
          children.push(h('div', { key: 'sets-h', className: 'dcp-actions' },
            h('div', { className: 'dcp-h', style: { flex: 1 } }, t('skillsets')),
            anyOverride ? h('button', { type: 'button', className: 'dcp-link', disabled: busy !== null, onClick: reset }, t('reset')) : null))
          children.push(h('div', { key: 'sets', className: 'dcp-list' },
            ...data.skillsets.map(set => h('div', { key: set.id, className: 'dcp-row' },
              h('div', { className: 'dcp-row-main' },
                h('div', { className: 'dcp-row-title' }, h('span', { className: 'dcp-code' }, set.id), set.title ? h('span', { className: 'dcp-muted' }, ` · ${set.title}`) : null),
                h('div', { className: 'dcp-row-sub' },
                  `${t('skills', { count: set.count })} · ${t('tokens', { tokens: formatTokens(set.tokens) })} · ${set.overridden ? t('session.changed') : t(set.enabled ? 'default.on' : 'default.off')}`)),
              h(Switch, { checked: set.active, disabled: busy !== null || !data.masking, label: set.id, onChange: on => toggle(set.id, on) }))),
            h('div', { key: '__ungrouped', className: 'dcp-row' },
              h('div', { className: 'dcp-row-main' },
                h('div', { className: 'dcp-row-title' }, t('ungrouped')),
                h('div', { className: 'dcp-row-sub' }, `${t('skills', { count: data.ungrouped.count })} · ${t('tokens', { tokens: formatTokens(data.ungrouped.tokens) })} · ${t('ungrouped.note')}`)))))
        }

        children.push(h('input', { key: 'filter', className: 'dcp-input', type: 'search', placeholder: t('filter'), value: filter, onChange: event => setFilter(event.target.value) }))
        const filtering = filter.trim() !== ''
        const shown = groups.filter(group => !filtering || group.skills.length > 0)
        children.push(shown.length === 0
          ? h('div', { key: 'nomatch', className: 'dcp-faint' }, t('filter.none'))
          : h('div', { key: 'groups', className: 'dcp-list' }, shown.map(group => {
            const hiddenGroup = !group.ungrouped && !group.active
            const key = group.id || '__ungrouped'
            const isOpen = filtering || open[key] === true
            return h(SkillGroup, {
              key,
              title: group.title,
              badge: t(hiddenGroup ? 'state.hidden' : 'state.listed'),
              tone: hiddenGroup ? 'off' : 'on',
              skills: group.skills,
              open: isOpen,
              onToggle: () => setOpen(state => ({ ...state, [key]: !isOpen })),
              t,
            })
          })))
        children.push(h('div', { key: 'foot', className: 'dcp-faint' }, t('footnote')))
        children.push(h('div', { key: 'edit' }, h('button', { type: 'button', className: 'dcp-link', onClick: openPage }, `${t('edit')} →`)))
        return h('div', { className: 'dcp-root' }, children)
      }
    }

    // ---- main page --------------------------------------------------------

    function cloneSets(sets) {
      return sets.map(set => ({ id: set.id, title: set.title ?? '', enabled: set.enabled !== false, include: [...set.include] }))
    }

    function sameSets(a, b) {
      return JSON.stringify(a) === JSON.stringify(b)
    }

    function makePage(ctx, bound) {
      return function Page(props) {
        const t = useTranslate(props, bound)
        const [data, setData] = useState(null)
        const [error, setError] = useState(null)
        const [draft, setDraft] = useState([])
        const [selected, setSelected] = useState(null)
        const [pattern, setPattern] = useState('')
        const [saving, setSaving] = useState(false)
        const [notice, setNotice] = useState(null)
        const [tick, setTick] = useState(0)
        const savedRef = useRef([])

        useEffect(() => {
          let live = true
          call('skills/state', { profile: true }).then(value => {
            if (!live) return
            const sets = cloneSets(value.skillsets)
            savedRef.current = sets
            setData(value)
            setDraft(sets)
            setSelected(current => current ?? sets[0]?.id ?? null)
            setError(null)
          }, err => { if (live) setError(err.message) })
          return () => { live = false }
        }, [tick])

        const index = draft.findIndex(set => set.id === selected)
        const current = index >= 0 ? draft[index] : null
        const dirty = !sameSets(draft, savedRef.current)
        const skills = data?.skills?.filter(skill => skill.model) ?? []

        const update = patch => {
          setNotice(null)
          setDraft(sets => sets.map((set, i) => (i === index ? { ...set, ...patch } : set)))
          if (patch.id !== undefined) setSelected(patch.id)
        }

        const stats = useMemo(() => {
          const counts = new Map(draft.map(set => [set.id, { count: 0, tokens: 0 }]))
          let listed = 0
          let listedTokens = 0
          let all = 0
          for (const skill of skills) {
            all += skill.tokens
            const member = draft.filter(set => matchesSet(skill.name, set))
            for (const set of member) {
              const entry = counts.get(set.id)
              entry.count += 1
              entry.tokens += skill.tokens
            }
            if (member.length === 0 || member.some(set => set.enabled)) { listed += 1; listedTokens += skill.tokens }
          }
          const ungrouped = skills.filter(skill => !draft.some(set => matchesSet(skill.name, set))).length
          return { counts, listed, listedTokens, all, ungrouped }
        }, [draft, skills])

        const matched = useMemo(() => (current === null ? [] : skills.filter(skill => matchesSet(skill.name, current))), [current, skills])
        const unmatched = current === null ? [] : current.include.filter(p => !skills.some(skill => matchesPattern(skill.name, p)))
        const shared = current === null ? 0 : matched.filter(skill => draft.some(set => set !== current && matchesSet(skill.name, set))).length
        const idValid = current === null || (SKILLSET_ID.test(current.id) && draft.filter(set => set.id === current.id).length === 1)
        const allValid = draft.every(set => SKILLSET_ID.test(set.id)) && new Set(draft.map(set => set.id)).size === draft.length

        const addPattern = () => {
          const value = pattern.trim().toLowerCase()
          if (value === '' || current === null) return
          const values = value.split(/[\s,]+/u).filter(item => /^[a-z0-9*?][a-z0-9*?_-]*$/u.test(item) && !current.include.includes(item))
          if (values.length > 0) update({ include: [...current.include, ...values] })
          setPattern('')
        }

        const createSet = () => {
          let n = draft.length + 1
          while (draft.some(set => set.id === `skillset-${n}`)) n += 1
          const id = `skillset-${n}`
          setDraft(sets => [...sets, { id, title: '', enabled: false, include: [] }])
          setSelected(id)
          setNotice(null)
        }

        const removeSet = () => {
          if (current === null) return
          const next = draft.filter((_, i) => i !== index)
          setDraft(next)
          setSelected(next[Math.max(0, index - 1)]?.id ?? null)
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

        const header = h('div', { className: 'dcp-field', key: 'head' },
          h('div', { className: 'dcp-actions' }, h(PanelIcon, { size: 20 }), h('h1', { className: 'dcp-page-title' }, t('title'))),
          h('div', { className: 'dcp-muted' }, t('page.subtitle')))
        const children = [h(Style, { key: 'style' }), header, h(SectionTabs, { key: 'tabs', t })]
        if (error !== null) {
          children.push(h('div', { key: 'err', className: 'dcp-actions' },
            h('span', { className: 'dcp-error' }, error),
            h('button', { type: 'button', className: 'dcp-btn', onClick: () => setTick(n => n + 1) }, t('retry'))))
        }
        if (data === null) {
          if (error === null) children.push(h('div', { key: 'loading', className: 'dcp-muted' }, t('loading')))
          return h('div', { className: 'dcp-root dcp-page' }, children)
        }

        const nav = h('div', { className: 'dcp-nav', key: 'nav' },
          ...draft.map(set => {
            const info = stats.counts.get(set.id) ?? { count: 0 }
            return h('button', { key: set.id, type: 'button', className: 'dcp-nav-item', 'aria-current': set.id === selected ? 'true' : 'false', onClick: () => setSelected(set.id) },
              h('span', { className: 'dcp-row-main dcp-code', style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, set.id),
              h('span', { className: 'dcp-badge', 'data-tone': set.enabled ? 'on' : 'off' }, set.enabled ? t('default.on') : t('default.off')),
              h('span', { className: 'dcp-faint' }, String(info.count)))
          }),
          h('button', { key: '__new', type: 'button', className: 'dcp-nav-item dcp-muted', onClick: createSet }, `+ ${t('page.new')}`),
          h('div', { key: '__sep', style: { borderTop: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.2))', margin: '6px 0' } }),
          h('button', { key: '__ungrouped', type: 'button', className: 'dcp-nav-item', disabled: true },
            h('span', { className: 'dcp-row-main' }, t('ungrouped')),
            h('span', { className: 'dcp-faint' }, String(stats.ungrouped))))

        let editor
        if (current === null) {
          editor = h('div', { className: 'dcp-card dcp-muted', key: 'editor' }, draft.length === 0 ? t('empty.body') : t('page.select'))
        } else {
          const info = stats.counts.get(current.id) ?? { count: 0, tokens: 0 }
          const preview = matched.slice(0, 200)
          editor = h('div', { className: 'dcp-card', key: 'editor' },
            h('div', { className: 'dcp-field' },
              h('label', { className: 'dcp-label', htmlFor: 'dcp-id' }, t('page.id')),
              h('input', { id: 'dcp-id', className: 'dcp-input dcp-code', value: current.id, onChange: event => update({ id: event.target.value.trim().toLowerCase() }) }),
              h('div', { className: idValid ? 'dcp-faint' : 'dcp-error' }, idValid ? t('page.id.hint') : t('page.invalidId'))),
            h('div', { className: 'dcp-field' },
              h('label', { className: 'dcp-label', htmlFor: 'dcp-title' }, t('page.titleField')),
              h('input', { id: 'dcp-title', className: 'dcp-input', value: current.title, onChange: event => update({ title: event.target.value }) })),
            h('div', { className: 'dcp-actions' },
              h(Switch, { checked: current.enabled, label: t('page.enabled'), onChange: enabled => update({ enabled }) }),
              h('span', null, t('page.enabled'))),
            h('div', { className: 'dcp-field' },
              h('div', { className: 'dcp-label' }, t('page.patterns')),
              h('div', { className: 'dcp-chips' }, current.include.map(item => h('span', { key: item, className: 'dcp-chip dcp-code' }, item,
                h('button', { type: 'button', 'aria-label': `remove ${item}`, onClick: () => update({ include: current.include.filter(value => value !== item) }) }, '×')))),
              h('input', {
                className: 'dcp-input dcp-code',
                placeholder: t('page.patterns.add'),
                value: pattern,
                onChange: event => setPattern(event.target.value),
                onKeyDown: event => { if (event.key === 'Enter') { event.preventDefault(); addPattern() } },
                onBlur: addPattern,
              }),
              h('div', { className: 'dcp-faint' }, t('page.patterns.hint'))),
            h('div', { className: 'dcp-field' },
              h('div', { className: 'dcp-label' }, t('page.matches', { count: info.count, tokens: formatTokens(info.tokens) })),
              unmatched.length > 0 ? h('div', { className: 'dcp-warn' }, t('page.unmatched', { patterns: unmatched.join(', ') })) : null,
              shared > 0 ? h('div', { className: 'dcp-faint' }, t('page.shared', { count: shared })) : null,
              preview.length > 0 ? h('div', { className: 'dcp-preview' },
                preview.map(skill => h('div', { key: skill.name, className: 'dcp-skill', title: skill.description },
                  h('span', { className: 'dcp-skill-name dcp-code' }, skill.name),
                  h('span', { className: 'dcp-faint' }, `~${formatTokens(skill.tokens)}`))),
                matched.length > preview.length ? h('div', { className: 'dcp-skill dcp-faint' }, t('page.more', { count: matched.length - preview.length })) : null) : null),
            h('div', null, h('button', { type: 'button', className: 'dcp-btn dcp-btn-danger', onClick: removeSet }, t('page.delete'))))
        }

        children.push(h('div', { className: 'dcp-cols', key: 'cols' }, nav, editor))
        children.push(h('div', { className: 'dcp-footer', key: 'footer' },
          h('div', { className: 'dcp-muted' }, t('page.footer', {
            listed: stats.listed, total: skills.length, tokens: formatTokens(stats.listedTokens), all: formatTokens(stats.all),
          })),
          h('div', { className: 'dcp-actions' },
            notice !== null ? h('span', { className: notice.tone === 'error' ? 'dcp-error' : 'dcp-faint' }, notice.text) : (dirty ? h('span', { className: 'dcp-faint' }, t('page.unsaved')) : null),
            !data.configWritable ? h('span', { className: 'dcp-warn' }, t('page.readOnly')) : null,
            h('button', { type: 'button', className: 'dcp-btn', disabled: !dirty || saving, onClick: () => { setDraft(cloneSets(savedRef.current)); setNotice(null) } }, t('page.revert')),
            h('button', { type: 'button', className: 'dcp-btn dcp-btn-primary', disabled: !dirty || saving || !allValid || !data.configWritable, onClick: save }, saving ? t('page.saving') : t('page.save')))))
        return h('div', { className: 'dcp-root dcp-page' }, children)
      }
    }

    // ---- registration -----------------------------------------------------

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'context-panel: dictionaries')
        const t = ctx.locale.bind(NS)
        const SessionTab = makeSessionTab(ctx, t)
        const Page = makePage(ctx, t)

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
