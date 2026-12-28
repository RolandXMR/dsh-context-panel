/**
 * dsh-context-panel — browser half.
 *
 * - Left-sidebar entry and main page "Context Panel": define skill groups for
 *   the whole profile, with a live preview of what each pattern matches, this
 *   session's catalog budget with its All / Default / None presets, a
 *   read-only Tools section, and an MCP section that switches, restarts and
 *   logs in to servers.
 * - Composer button (next to the permission chip): the session's groups and
 *   presets in a popover, switchable while chatting.
 *
 * Data comes from the Host routes under /api/context-panel/ and the session
 * projection `contextPanel` (re-fetch trigger). Plain React without JSX, so
 * the bundle needs no build step. Styles use the host's --dsw-alias-* tokens
 * and container queries, so the page rescales to the width it is given.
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
    const PROJECTION_KEY = 'contextPanel'

    const DICT = {
      en: {
        'title': 'Context Panel',
        'section.skills': 'Skills',
        'section.tools': 'Tools',
        'loading': 'Loading…',
        'retry': 'Retry',
        'budget.title': 'Skill catalog',
        'metric.skills': 'Available Skills',
        'metric.groups': 'Skill Groups',
        'metric.ungrouped': 'Ungrouped Skills',
        'group.ungrouped': 'Ungrouped',
        'metric.tools': 'Available Tools',
        'metric.tokens': 'Tokens / Request',
        'metric.tokens.hint': 'Estimated definition cost',
        'metric.sent': 'Tools in Last Request',
        'metric.servers': 'MCP Servers',
        'metric.connected': '{count} connected',
        'metric.noRequest': 'No request recorded',
        'budget.tokens': '~{tokens} tokens',
        'preset.all': 'All',
        'preset.none': 'None',
        'preset.all.hint': 'Every skill',
        'preset.none.hint': 'No skills',
        'preset.reset.hint': 'Back to the new-session selection',
        'groups': 'Skill groups',
        'group.meta': '{count} skills · ~{tokens} tokens',
        'group.start': 'new sessions',
        'showAll': 'Show all {count}',
        'empty.body': 'All skills are in Ungrouped. Create a group to select a subset in a session.',
        'page.groups': 'Groups',
        'page.presets': 'Built-in presets',
        'page.builtin': 'built-in',
        'page.ungrouped.body': 'Skills that do not match any configured group. This built-in group updates automatically.',
        'page.new': 'New group',
        'page.select': 'Select a group or create one.',
        'page.id': 'Id',
        'page.id.hint': "Identifies the group for the agent's skillset tool and this page.",
        'page.titleField': 'Title',
        'page.startLabel': 'Start on new session',
        'page.startHint': 'New sessions include this group by default. You can still switch it per session.',
        'page.startNone': 'No group starts on; new sessions list only Ungrouped skills.',
        'page.addLoose': 'Add skills in no group ({count})',
        'page.patterns': 'Include skills by name or glob',
        'page.patterns.hint': 'Type an exact skill name, or use * and ? to match a set. Press Enter to add.',
        'page.patterns.add': 'Type a skill name or glob…',
        'page.patterns.count': '{count} rules',
        'page.patterns.remove': 'Remove {pattern}',
        'page.matches': 'Matched skills',
        'page.matches.stats': '{count} skills · ~{tokens} tokens',
        'page.unmatched': 'Matches nothing: {patterns}',
        'page.shared': '{count} of these are also in another group.',
        'page.filter': 'Filter',
        'page.previewShow': 'Show matched skills',
        'page.previewHide': 'Hide matched skills',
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
        'page.preset.use': 'Pick it from the skills button next to the message box. Reset restores the new-session selection.',
        'chip.label': 'Skills',
        'chip.all': 'All Skills',
        'chip.none': 'No Skills',
        'chip.groups': '{count} Groups',
        'chip.reset': 'Reset',
        'chip.tip': 'Skill groups: {listed} of {total} skills listed (~{tokens} tokens)',
        'chip.manage': 'Manage groups',
        'lang': 'en',
        'view.groups': 'Groups',
        'view.library': 'Library',
        'lib.search': 'Search names and descriptions',
        'lib.sources': 'Sources',
        'lib.sources.hide': 'Collapse the sources column',
        'lib.sources.show': 'Show the sources column',
        'lib.groupFold': 'Hide the sources in {label}',
        'lib.groupOpen': 'Show the sources in {label}',
        'lib.allSources': 'All sources',
        'kind.project': 'Project',
        'kind.custom': 'Custom',
        'kind.user': 'User',
        'kind.plugin': 'Plugin',
        'kind.connector': 'Connector',
        'kind.builtin': 'Builtin',
        'kind.other': 'Other',
        'kind.mcp': 'MCP',
        'kind.project.hint': 'Skill folders inside the workspace {cwd}. Only sessions in this workspace see them.',
        'kind.custom.hint': 'Extra folders configured on the skill loader.',
        'kind.user.hint': 'Folders in your home directory, read in every workspace.',
        'kind.plugin.hint': 'Plugins you installed that bring their own skills. Removing the plugin removes them.',
        'kind.connector.hint': 'Skills provided by connector plugins, such as Feishu.',
        'kind.builtin.hint': 'Packaged with the app and updated with DSH.',
        'kind.other.hint': 'Skills whose source the panel could not identify.',
        'lib.noAgent': 'Open a session to see the skills: they are read through a session\'s agent preset and workspace.',
        'lib.group.any': 'Any group',
        'lib.sort': 'Sort',
        'lib.sort.name': 'Name',
        'lib.sort.source': 'Source',
        'lib.sort.tokens': 'Catalog size',
        'lib.count': '{shown} of {total} skills · ~{tokens} tokens while listed',
        'lib.bulk': 'Add {count} to group…',
        'lib.bulk.done': 'Added {count} to {group}. Save to keep it.',
        'lib.empty': 'No skill matches these filters.',
        'lib.workspace': 'Project folders are read from {cwd}.',
        'col.skill': 'Skill',
        'col.source': 'Source',
        'col.groups': 'Groups',
        'col.size': 'Size',
        'tag.userOnly': '/name only',
        'tag.modelOnly': 'model only',
        'tag.wins': 'replaces another',
        'd.source': 'Source',
        'd.package': 'Package',
        'd.linked': 'Linked from {path}',
        'd.folder': 'Folder',
        'd.linkedTo': 'This entry is a link to {path}',
        'd.shared': 'This folder is also used by {apps}.',
        'd.file': 'File',
        'd.copy': 'Copy path',
        'd.copied': 'Copied',
        'd.provider': 'Loaded by',
        'd.scope': 'Available to',
        'd.scope.profile': 'Every agent preset',
        'd.scope.preset': 'The agent preset of the session ({preset})',
        'd.shadows': 'Replaces a skill with the same name from {source}.',
        'd.use': 'Who can use it',
        'd.use.both': 'The model (from the catalog) and you, as /{name}',
        'd.use.model': 'The model only',
        'd.use.user': 'Only you, as /{name}',
        'd.groups': 'Groups',
        'd.via': 'via {pattern}',
        'd.noGroups': 'No groups yet.',
        'd.whenToUse': 'When to use',
        'd.catalog': 'Catalog entry ~{tokens} tokens while listed',
        'd.show': 'Show instructions',
        'd.hide': 'Hide instructions',
        'd.loaded': '~{tokens} tokens when loaded',
        'd.truncated': 'Showing the first {chars} characters.',
        'd.resources': 'Resources in {path}',
        'tip.source': 'Source: {source}',
        'section.mcp': 'MCP',
        'section.connectors': 'Connectors',
        'metric.connectors': 'Connectors',
        'metric.connectedAccounts': 'Connected Accounts',
        'metric.needsAttention': 'Needs Attention',
        'connectors.refresh': 'Recheck accounts',
        'connectors.empty': 'No connector accounts are registered. Enable and connect a connector from Plugins.',
        'connectors.unavailable': 'Connector account status is unavailable in this profile.',
        'connectors.loading': 'Checking connector accounts…',
        'connectors.kind.mcp': 'MCP',
        'connectors.kind.cli': 'CLI + Skills',
        'connectors.kind.other': 'Connector',
        'connectors.package': 'Package',
        'connectors.account': 'Account',
        'connectors.phase.checking': 'Checking',
        'connectors.phase.connecting': 'Connecting',
        'connectors.phase.connected': 'Connected',
        'connectors.phase.disconnected': 'Disconnected',
        'connectors.phase.unavailable': 'Unavailable',
        'connectors.turnOn': 'Connect {name}',
        'connectors.turnOff': 'Disconnect {name}',
        'connectors.busy': 'Updating…',
        'tools.noAgent': 'Open a session to see its tools: they are read through a session\'s agent preset.',
        'tools.viewing': 'As seen by session {id} (agent preset: {preset}).',
        'tools.count': '{shown} of {total} tools · ~{tokens} tokens',
        'tools.search': 'Search tool names and descriptions',
        'tools.layer.any': 'Available to: any',
        'tools.hiddenHead': 'Hidden from this session ({count})',
        'tools.hiddenNote': 'These tools are registered, but this session is restricted from them (for example by plan mode or a subagent\'s limits), so they are not sent.',
        'tools.empty': 'No tool matches these filters.',
        'tkind.builtin': 'Builtin',
        'tkind.plugin': 'Plugin',
        'tkind.mcp': 'MCP',
        'tkind.other': 'Other',
        'tkind.builtin.hint': 'Ships with DSH and updates with it; most of these come from the agent preset.',
        'tkind.plugin.hint': 'Plugins you installed. Removing or disabling a plugin removes its tools.',
        'tkind.mcp.hint': 'Tools an MCP server offers, named mcp__<server>__<tool>.',
        'tkind.other.hint': 'Registered while running by code the panel could not trace.',
        'layer.profile': 'All sessions',
        'layer.preset': 'Agent preset',
        'layer.agent': 'This session',
        'layer.presetNamed': 'Agent preset ({preset})',
        'layer.profile.hint': 'Registered by a plugin of the profile, so every session and agent preset has it.',
        'layer.preset.hint': 'Registered by the agent preset ({preset}); sessions with another preset may not have it.',
        'layer.agent.hint': 'Registered for this session\'s agent only.',
        'col.tool': 'Tool',
        'col.layer': 'Available to',
        'tag.hidden': 'hidden here',
        'tag.notSent': 'not in last request',
        'tag.replaces': 'replaces another',
        'td.package': 'Package',
        'td.server': 'MCP server',
        'td.raw': 'Name on the server',
        'td.layer': 'Available to',
        'td.replaces': 'Replaces the profile tool with the same name.',
        'td.lastRequest': 'Last request',
        'td.sent': 'Included',
        'td.notSent': 'Not included: the tool is switched off for that step (by mode, model or depth).',
        'td.size': 'Size',
        'td.sizeValue': '~{tokens} tokens per request (description ~{desc})',
        'td.timeout': 'Time limit',
        'td.parallel': 'Parallel calls',
        'td.parallel.yes': 'Can run alongside other tool calls',
        'td.params': 'Parameters',
        'td.noParams': 'No parameters.',
        'td.required': 'required',
        'td.optional': 'optional',
        'td.default': 'default {value}',
        'td.nested': 'has nested fields',
        'td.schema': 'Show JSON schema',
        'td.hideSchema': 'Hide JSON schema',
        'td.truncated': 'Truncated.',
        'mcp.empty': 'No MCP servers are set up. Add one with a configuration bundle (the dsh-doc skill explains how) or in Settings.',
        'mcp.tools': '{count} tools · ~{tokens} tokens',
        'mcp.tools.onDemand': 'On demand · {count} tools · {loaded} loaded · ~{tokens} tokens',
        'mcp.toolsList': 'Tools',
        'mcp.tag.inContext': 'In Context',
        'mcp.tag.onDemand': 'On Demand',
        'mcp.tag.restricted': 'Restricted',
        'mcp.noTools': 'No tools',
        'mcp.tools.loading': 'Reading server tools…',
        'mcp.catalogUnavailable': 'Tool names are unavailable outside the MCP manager.',
        'mcp.tools.truncated': 'Showing the first {count} tools.',
        'mcp.refresh': 'Refresh',
        'mcp.statusUnknown': 'Live status is not available here; the status shown is inferred from the registered tools.',
        'mcp.s.connected': 'Connected',
        'mcp.s.connecting': 'Connecting',
        'mcp.s.reconnecting': 'Reconnecting',
        'mcp.s.failed': 'Failed',
        'mcp.s.waiting-credentials': 'Needs credentials',
        'mcp.s.disabled': 'Off',
        'mcp.s.closed': 'Closed',
        'mcp.s.unknown': 'Unknown',
        'mcp.reason.gave-up': 'Gave up after repeated failed attempts; its tools were removed.',
        'mcp.reason.reconnect-disabled': 'The connection dropped and reconnecting is turned off.',
        'mcp.reason.unclosed-generation': 'An earlier connection could not be closed cleanly.',
        'mcp.reason.load': 'The MCP client plugin failed to start.',
        'mcp.reason.cleanup': 'Cleanup after the server stopped did not finish.',
        'mcp.attempt': 'attempt {attempt} of {max}',
        'mcp.error': 'Last error',
        'mcp.turnOn': 'Turn {name} on',
        'mcp.turnOff': 'Turn {name} off',
        'mcp.restart': 'Restart',
        'mcp.busy.restart': 'Restarting…',
        'mcp.login': 'Login',
        'mcp.busy.login': 'Preparing login…',
        'mcp.login.pending': 'Complete login in your browser, then return here. If nothing opened, use Open login page.',
        'mcp.login.open': 'Open login page',
        'mcp.login.success': 'Login saved. The MCP connection is restarting.',
        'mcp.login.failed': 'Login did not finish. Try Login again.',
        'mcp.login.authError': 'Authentication was rejected. Restart reuses the same credential; use Login or update the server’s credential.',
        'mcp.login.no-oauth': 'This server does not advertise a supported OAuth login. Configure its token or API key instead.',
        'mcp.login.no-callback': 'Login needs this GUI’s HTTPS or loopback HTTP callback.',
        'mcp.login.no-credentials': 'Login needs a writable DSH credential store.',
        'mcp.login.no-sdk': 'The installed MCP SDK does not provide OAuth login.',
        'mcp.login.network': 'OAuth discovery failed. Check the endpoint, then refresh this view.',
        'mcp.login.checking': 'Checking OAuth login support…',
        'mcp.busy.enable': 'Turning on…',
        'mcp.busy.disable': 'Turning off…',
        'mcp.saved.restart': 'Saved. It takes effect the next time DSH starts.',
        'mcp.login.off': 'Turn this server on before logging in.',
        'mcp.credHint': 'The server is waiting for credentials it references. Add them, then restart, or use Login where supported.',
        'mcp.note.preset': 'This server comes from an agent preset or is defined more than once, so it cannot be switched here.',
        'mcp.note.protected': 'This server cannot be switched off here.',
        'mcp.note.no-manager': 'Plugin management is not available in this profile, so this server cannot be switched here.',
        'mcp.note.no-editor': 'MCP settings cannot be edited in this profile, so this server cannot be switched here.',
        'mcp.note.removed': 'This server was removed; DSH is still cleaning up after it.',
        'mcp.note.unknown': 'The panel cannot tell what runs this server, so it cannot control it.',
        'card.title': 'Context',
        'card.description': 'Tools and skills this session has used',
        'card.view.label': 'View',
        'card.view.tools': 'Tools',
        'card.view.skills': 'Skills',
        'card.refresh': 'Refresh',
        'card.loading': 'Loading session usage…',
        'card.noSession': 'Open a session to see its context.',
        'card.filter.label': 'Filter by source',
        'card.filter.hint': '{count} tools · {calls} calls',
        'card.filter.skillsHint': '{count} skills · {calls} loads',
        'card.filter.show': 'click to show',
        'card.filter.hide': 'click to hide',
        'card.filter.allHidden': 'Every source is hidden. Click a count above to show it again.',
        'card.filter.hiddenCount': '{count} hidden',
        'card.search.tools': 'Filter used tools',
        'card.search.skills': 'Filter used skills',
        'card.search.none': 'No item matches “{query}”.',
        'card.tools.title': 'Tools used',
        'card.skills.title': 'Skills used',
        'card.tools.summary': '{used} of {total} available',
        'card.tools.summaryTitle': '{used} tools called in this session, out of {total} tools available to it.',
        'card.tools.summaryAlone.one': '{used} tool used',
        'card.tools.summaryAlone.other': '{used} tools used',
        'card.skills.summary': '{used} of {total} listed',
        'card.skills.summaryTitle': '{used} skills loaded in this session, out of {total} skills its catalog lists.',
        'card.skills.summaryAlone.one': '{used} skill used',
        'card.skills.summaryAlone.other': '{used} skills used',
        'card.tools.emptyTitle': 'No tools called yet',
        'card.tools.emptyHint': 'Tool calls in this session are counted here as they happen.',
        'card.skills.emptyTitle': 'No skills loaded yet',
        'card.skills.emptyHint': 'Skills loaded by this session are counted here.',
        'card.error.title': 'Could not read this session\'s context',
        'card.error.load': 'Could not read this session\'s context: {message}',
        'card.restricted': 'Not available now',
        'card.outOfContext': 'Not in context',
        'card.hiddenNow': 'Hidden now',
        'card.notInCatalog': 'Not in catalog',
        'card.row.aria': '{name}, used {count} times{meta}.',
        'card.calls.one': '{count} call',
        'card.calls.other': '{count} calls',
        'card.loads.one': '{count} load',
        'card.loads.other': '{count} loads',
        'card.tokens.short': '~{tokens} tok',
        'card.tokens.req': '~{tokens} tokens / request',
        'card.tokens.catalog': '~{tokens} tokens in catalog',
        'card.share.calls': '{calls} calls ({pct}% of {total})',
        'card.share.loads': '{calls} loads ({pct}% of {total})',
        'card.detail.source': 'Source',
        'card.detail.usage': 'Usage',
        'card.detail.cost': 'Context cost',
        'card.detail.layer': 'Layer',
        'card.detail.groups': 'Groups',
        'card.detail.status': 'Status',
        'card.status.available': 'Available in context',
        'card.status.listed': 'Listed in catalog',
        'card.status.unknown': 'Status unavailable',
        'card.layer.profile': 'Profile',
        'card.layer.preset': 'Agent preset',
        'card.layer.agent': 'Session agent',
        'card.noDescription': 'No description recorded.',
        'card.open': 'Context Panel',
        'card.open.section': 'Open {section} in Context Panel',
        'card.foot.note': 'Counted from the session log',
        'card.foot.toolsOne': '1 tool · {calls} calls',
        'card.foot.toolsOther': '{shown} tools · {calls} calls',
        'card.foot.skillsOne': '1 skill · {calls} loads',
        'card.foot.skillsOther': '{shown} skills · {calls} loads',
        'card.foot.groups': 'Groups on: {groups}',
        'card.foot.groupsAll': 'Every skill group is on',
        'card.foot.groupsNone': 'No skill group is on',
      },
      zh: {
        'title': '上下文面板',
        'section.skills': '技能',
        'section.tools': '工具',
        'loading': '加载中…',
        'retry': '重试',
        'budget.title': '技能目录',
        'metric.skills': '可用技能',
        'metric.groups': '技能分组',
        'metric.ungrouped': '未分组技能',
        'group.ungrouped': '未分组',
        'metric.tools': '可用工具',
        'metric.tokens': '每次请求 tokens',
        'metric.tokens.hint': '定义占用的估算值',
        'metric.sent': '上次请求的工具',
        'metric.servers': 'MCP 服务器',
        'metric.connected': '{count} 个已连接',
        'metric.noRequest': '还没有请求记录',
        'budget.tokens': '约 {tokens} tokens',
        'preset.all': '全部',
        'preset.none': '无',
        'preset.all.hint': '所有技能',
        'preset.none.hint': '不加载技能',
        'preset.reset.hint': '恢复新会话的默认选择',
        'groups': '技能分组',
        'group.meta': '{count} 个技能 · 约 {tokens} tokens',
        'group.start': '新会话',
        'showAll': '显示全部 {count} 个',
        'empty.body': '所有技能都在「未分组」中。创建分组后，可以在会话中单独选择一部分技能。',
        'page.groups': '分组',
        'page.presets': '内置预设',
        'page.builtin': '内置',
        'page.ungrouped.body': '未匹配任何自定义分组的技能。这个内置分组会自动更新。',
        'page.new': '新建分组',
        'page.select': '选择一个分组，或新建一个。',
        'page.id': 'Id',
        'page.id.hint': '智能体的 skillset 工具和本页面用它来标识这个分组。',
        'page.titleField': '标题',
        'page.startLabel': '新会话默认启用',
        'page.startHint': '新建会话时默认打开这个分组；仍可在会话中单独开关。',
        'page.startNone': '没有分组在新会话中启用；新会话只列出未分组技能。',
        'page.addLoose': '添加不在任何分组的技能（{count}）',
        'page.patterns': '按名称或通配符包含技能',
        'page.patterns.hint': '输入精确技能名，或使用 * 和 ? 匹配一组技能。按回车添加。',
        'page.patterns.add': '输入技能名或通配符…',
        'page.patterns.count': '{count} 条规则',
        'page.patterns.remove': '移除 {pattern}',
        'page.matches': '匹配到的技能',
        'page.matches.stats': '{count} 个技能 · 约 {tokens} tokens',
        'page.unmatched': '未匹配任何技能：{patterns}',
        'page.shared': '其中 {count} 个同时属于其他分组。',
        'page.filter': '筛选',
        'page.previewShow': '显示匹配技能',
        'page.previewHide': '隐藏匹配技能',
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
        'page.preset.use': '在输入框旁的技能按钮中选择。「重置」会恢复新会话的默认选择。',
        'chip.label': '技能',
        'chip.all': '全部技能',
        'chip.none': '无技能',
        'chip.groups': '{count} 个分组',
        'chip.reset': '重置',
        'chip.tip': '技能分组：已列出 {listed}/{total} 个技能（约 {tokens} tokens）',
        'chip.manage': '管理分组',
        'lang': 'zh',
        'view.groups': '分组',
        'view.library': '技能库',
        'lib.search': '搜索名称和描述',
        'lib.sources': '来源',
        'lib.sources.hide': '收起来源栏',
        'lib.sources.show': '显示来源栏',
        'lib.groupFold': '收起「{label}」下的来源',
        'lib.groupOpen': '展开「{label}」下的来源',
        'lib.allSources': '全部来源',
        'kind.project': '项目',
        'kind.custom': '自定义',
        'kind.user': '用户',
        'kind.plugin': '插件',
        'kind.connector': '连接器',
        'kind.builtin': '内置',
        'kind.other': '其他',
        'kind.mcp': 'MCP',
        'kind.project.hint': '工作区 {cwd} 里的技能目录，只有这个工作区的会话能看到。',
        'kind.custom.hint': '在技能加载器上额外配置的目录。',
        'kind.user.hint': '主目录下的文件夹，在所有工作区都会读取。',
        'kind.plugin.hint': '你安装的插件自带的技能，移除插件后这些技能也会消失。',
        'kind.connector.hint': '连接器插件提供的技能，例如飞书。',
        'kind.builtin.hint': '随应用打包，随 DSH 更新。',
        'kind.other.hint': '面板无法识别来源的技能。',
        'lib.noAgent': '请先打开一个会话：技能要通过会话的 Agent 预设和工作区读取。',
        'lib.group.any': '任意分组',
        'lib.sort': '排序',
        'lib.sort.name': '名称',
        'lib.sort.source': '来源',
        'lib.sort.tokens': '目录占用',
        'lib.count': '显示 {shown}/{total} 个技能 · 列出时约 {tokens} tokens',
        'lib.bulk': '将 {count} 个加入分组…',
        'lib.bulk.done': '已将 {count} 个加入 {group}，保存后生效。',
        'lib.empty': '没有符合筛选条件的技能。',
        'lib.workspace': '项目目录读取自 {cwd}。',
        'col.skill': '技能',
        'col.source': '来源',
        'col.groups': '分组',
        'col.size': '大小',
        'tag.userOnly': '仅 /名称',
        'tag.modelOnly': '仅模型',
        'tag.wins': '覆盖同名',
        'd.source': '来源',
        'd.package': '包',
        'd.linked': '链接自 {path}',
        'd.folder': '目录',
        'd.linkedTo': '这个条目是指向 {path} 的链接',
        'd.shared': '{apps} 也在使用这个目录。',
        'd.file': '文件',
        'd.copy': '复制路径',
        'd.copied': '已复制',
        'd.provider': '加载者',
        'd.scope': '适用范围',
        'd.scope.profile': '所有 Agent 预设',
        'd.scope.preset': '会话的 Agent 预设（{preset}）',
        'd.shadows': '覆盖了来自 {source} 的同名技能。',
        'd.use': '谁能使用',
        'd.use.both': '模型（通过技能目录）和你（/{name}）',
        'd.use.model': '仅模型',
        'd.use.user': '仅你，通过 /{name}',
        'd.groups': '分组',
        'd.via': '通过 {pattern}',
        'd.noGroups': '还没有分组。',
        'd.whenToUse': '使用时机',
        'd.catalog': '列出时目录条目约 {tokens} tokens',
        'd.show': '查看指令',
        'd.hide': '收起指令',
        'd.loaded': '加载后约 {tokens} tokens',
        'd.truncated': '仅显示前 {chars} 个字符。',
        'd.resources': '资源目录 {path}',
        'tip.source': '来源：{source}',
        'section.mcp': 'MCP',
        'section.connectors': '连接器',
        'metric.connectors': '连接器',
        'metric.connectedAccounts': '已连接账号',
        'metric.needsAttention': '需要处理',
        'connectors.refresh': '重新检查账号',
        'connectors.empty': '还没有注册连接器账号。请在「插件」中启用并连接一个连接器。',
        'connectors.unavailable': '此配置档无法读取连接器账号状态。',
        'connectors.loading': '正在检查连接器账号…',
        'connectors.kind.mcp': 'MCP',
        'connectors.kind.cli': 'CLI + 技能型',
        'connectors.kind.other': '连接器',
        'connectors.package': '软件包',
        'connectors.account': '账号',
        'connectors.phase.checking': '检查中',
        'connectors.phase.connecting': '连接中',
        'connectors.phase.connected': '已连接',
        'connectors.phase.disconnected': '未连接',
        'connectors.phase.unavailable': '不可用',
        'connectors.turnOn': '连接 {name}',
        'connectors.turnOff': '断开 {name}',
        'connectors.busy': '正在更新…',
        'tools.noAgent': '请先打开一个会话：工具要通过会话的 Agent 预设读取。',
        'tools.viewing': '以会话 {id} 的视角显示（Agent 预设：{preset}）。',
        'tools.count': '显示 {shown}/{total} 个工具 · 约 {tokens} tokens',
        'tools.search': '搜索工具名称和描述',
        'tools.layer.any': '适用范围：全部',
        'tools.hiddenHead': '本会话中被隐藏（{count}）',
        'tools.hiddenNote': '这些工具已注册，但本会话被限制使用（例如计划模式或子智能体的限制），因此不会发送。',
        'tools.empty': '没有符合筛选条件的工具。',
        'tkind.builtin': '内置',
        'tkind.plugin': '插件',
        'tkind.mcp': 'MCP',
        'tkind.other': '其他',
        'tkind.builtin.hint': '随 DSH 提供并随之更新，大多来自 Agent 预设。',
        'tkind.plugin.hint': '你安装的插件。移除或停用插件会移除它的工具。',
        'tkind.mcp.hint': 'MCP 服务器提供的工具，名称为 mcp__<服务器>__<工具>。',
        'tkind.other.hint': '运行时注册、面板无法追溯来源的工具。',
        'layer.profile': '所有会话',
        'layer.preset': 'Agent 预设',
        'layer.agent': '仅本会话',
        'layer.presetNamed': 'Agent 预设（{preset}）',
        'layer.profile.hint': '由配置档中的插件注册，所有会话和 Agent 预设都有。',
        'layer.preset.hint': '由 Agent 预设（{preset}）注册；使用其他预设的会话可能没有。',
        'layer.agent.hint': '只为本会话的 Agent 注册。',
        'col.tool': '工具',
        'col.layer': '适用范围',
        'tag.hidden': '此处隐藏',
        'tag.notSent': '上次请求未包含',
        'tag.replaces': '覆盖同名',
        'td.package': '包',
        'td.server': 'MCP 服务器',
        'td.raw': '服务器上的名称',
        'td.layer': '适用范围',
        'td.replaces': '覆盖了配置档中的同名工具。',
        'td.lastRequest': '上次请求',
        'td.sent': '已包含',
        'td.notSent': '未包含：该工具在那一步被关闭（因模式、模型或层级）。',
        'td.size': '大小',
        'td.sizeValue': '每次请求约 {tokens} tokens（描述约 {desc}）',
        'td.timeout': '时间限制',
        'td.parallel': '并行调用',
        'td.parallel.yes': '可以与其他工具调用同时运行',
        'td.params': '参数',
        'td.noParams': '没有参数。',
        'td.required': '必填',
        'td.optional': '可选',
        'td.default': '默认 {value}',
        'td.nested': '含嵌套字段',
        'td.schema': '查看 JSON Schema',
        'td.hideSchema': '收起 JSON Schema',
        'td.truncated': '已截断。',
        'mcp.empty': '还没有设置 MCP 服务器。可以用配置包添加（dsh-doc 技能有说明），或在设置中添加。',
        'mcp.tools': '{count} 个工具 · 约 {tokens} tokens',
        'mcp.tools.onDemand': '按需加载 · {count} 个工具 · 已加载 {loaded} 个 · 约 {tokens} tokens',
        'mcp.toolsList': '工具',
        'mcp.tag.inContext': '上下文内',
        'mcp.tag.onDemand': '按需加载',
        'mcp.tag.restricted': '受限',
        'mcp.noTools': '暂无工具',
        'mcp.tools.loading': '正在读取服务器工具…',
        'mcp.catalogUnavailable': '非 MCP manager 管理的服务器无法读取工具名称。',
        'mcp.tools.truncated': '仅显示前 {count} 个工具。',
        'mcp.refresh': '刷新',
        'mcp.statusUnknown': '此处无法读取实时状态；显示的状态是根据已注册的工具推断的。',
        'mcp.s.connected': '已连接',
        'mcp.s.connecting': '连接中',
        'mcp.s.reconnecting': '重新连接中',
        'mcp.s.failed': '失败',
        'mcp.s.waiting-credentials': '需要凭据',
        'mcp.s.disabled': '已关闭',
        'mcp.s.closed': '已断开',
        'mcp.s.unknown': '未知',
        'mcp.reason.gave-up': '多次尝试失败后已放弃，它的工具已被移除。',
        'mcp.reason.reconnect-disabled': '连接已断开，且未开启自动重连。',
        'mcp.reason.unclosed-generation': '之前的连接未能正常关闭。',
        'mcp.reason.load': 'MCP 客户端插件启动失败。',
        'mcp.reason.cleanup': '服务器停止后的清理没有完成。',
        'mcp.attempt': '第 {attempt}/{max} 次尝试',
        'mcp.error': '最近错误',
        'mcp.turnOn': '开启 {name}',
        'mcp.turnOff': '关闭 {name}',
        'mcp.restart': '重启',
        'mcp.busy.restart': '重启中…',
        'mcp.login': '登录',
        'mcp.busy.login': '准备登录…',
        'mcp.login.pending': '请在浏览器完成登录，再回到这里。如未打开，请点击「打开登录页」。',
        'mcp.login.open': '打开登录页',
        'mcp.login.success': '登录已保存，正在重启 MCP 连接。',
        'mcp.login.failed': '登录未完成，请重新登录。',
        'mcp.login.authError': '身份验证被拒绝。重启会沿用原凭据；请登录或更新这个服务器的凭据。',
        'mcp.login.no-oauth': '这个服务器未提供受支持的 OAuth 登录，请设置它的 token 或 API key。',
        'mcp.login.no-callback': '登录需要当前 GUI 的 HTTPS 或本机 HTTP 回调地址。',
        'mcp.login.no-credentials': '登录需要可写的 DSH 凭据存储。',
        'mcp.login.no-sdk': '当前 MCP SDK 未提供 OAuth 登录。',
        'mcp.login.network': 'OAuth 发现失败，请检查服务器地址后刷新此视图。',
        'mcp.login.checking': '正在检查 OAuth 登录支持…',
        'mcp.busy.enable': '开启中…',
        'mcp.busy.disable': '关闭中…',
        'mcp.saved.restart': '已保存，下次启动 DSH 时生效。',
        'mcp.login.off': '请先开启这个服务器，再登录。',
        'mcp.credHint': '服务器在等待它引用的凭据。添加凭据后重启，或在支持时使用登录。',
        'mcp.note.preset': '这个服务器来自智能体预设，或被定义了不止一次，因此无法在这里开关。',
        'mcp.note.protected': '这个服务器无法在这里关闭。',
        'mcp.note.no-manager': '此配置档不支持插件管理，因此无法在这里开关这个服务器。',
        'mcp.note.no-editor': '此配置档无法编辑 MCP 设置，因此无法在这里开关这个服务器。',
        'mcp.note.removed': '这个服务器已被移除，DSH 仍在清理。',
        'mcp.note.unknown': '面板无法确定是什么在运行这个服务器，因此无法控制它。',
        'card.title': '上下文',
        'card.description': '本会话使用过的工具与技能',
        'card.view.label': '视图',
        'card.view.tools': '工具',
        'card.view.skills': '技能',
        'card.refresh': '刷新',
        'card.loading': '正在读取本会话使用统计…',
        'card.noSession': '打开一个会话以查看它的上下文。',
        'card.filter.label': '按来源筛选',
        'card.filter.hint': '{count} 个工具 · {calls} 次调用',
        'card.filter.skillsHint': '{count} 个技能 · {calls} 次加载',
        'card.filter.show': '点击显示',
        'card.filter.hide': '点击隐藏',
        'card.filter.allHidden': '所有来源都已隐藏，点击上方数字可重新显示。',
        'card.filter.hiddenCount': '已隐藏 {count} 项',
        'card.search.tools': '筛选已用工具',
        'card.search.skills': '筛选已用技能',
        'card.search.none': '没有匹配“{query}”的项目。',
        'card.tools.title': '使用过的工具',
        'card.skills.title': '使用过的技能',
        'card.tools.summary': '{used}/{total} 可用',
        'card.tools.summaryTitle': '本会话调用过 {used} 个工具，当前会话可用 {total} 个工具。',
        'card.tools.summaryAlone.one': '已用 {used} 个工具',
        'card.tools.summaryAlone.other': '已用 {used} 个工具',
        'card.skills.summary': '{used}/{total} 在目录中',
        'card.skills.summaryTitle': '本会话加载过 {used} 个技能，当前目录列出 {total} 个技能。',
        'card.skills.summaryAlone.one': '已用 {used} 个技能',
        'card.skills.summaryAlone.other': '已用 {used} 个技能',
        'card.tools.emptyTitle': '还没有调用工具',
        'card.tools.emptyHint': '本会话的工具调用会实时统计在这里。',
        'card.skills.emptyTitle': '还没有加载技能',
        'card.skills.emptyHint': '本会话加载过的技能会统计在这里。',
        'card.error.title': '无法读取本会话的上下文',
        'card.error.load': '无法读取本会话的上下文：{message}',
        'card.restricted': '当前不可用',
        'card.outOfContext': '不在上下文中',
        'card.hiddenNow': '当前已隐藏',
        'card.notInCatalog': '不在目录中',
        'card.row.aria': '{name}，使用 {count} 次{meta}。',
        'card.calls.one': '{count} 次调用',
        'card.calls.other': '{count} 次调用',
        'card.loads.one': '{count} 次加载',
        'card.loads.other': '{count} 次加载',
        'card.tokens.short': '~{tokens} tok',
        'card.tokens.req': '~{tokens} tokens / 请求',
        'card.tokens.catalog': '目录中约 {tokens} tokens',
        'card.share.calls': '{calls} 次调用（占 {total} 次的 {pct}%）',
        'card.share.loads': '{calls} 次加载（占 {total} 次的 {pct}%）',
        'card.detail.source': '来源',
        'card.detail.usage': '使用',
        'card.detail.cost': '上下文占用',
        'card.detail.layer': '层级',
        'card.detail.groups': '所属分组',
        'card.detail.status': '状态',
        'card.status.available': '当前上下文可用',
        'card.status.listed': '当前目录已列出',
        'card.status.unknown': '状态未知',
        'card.layer.profile': '全局配置',
        'card.layer.preset': 'Agent 预设',
        'card.layer.agent': '会话 Agent',
        'card.noDescription': '暂无描述。',
        'card.open': '上下文面板',
        'card.open.section': '在上下文面板中打开{section}',
        'card.foot.note': '统计自会话日志',
        'card.foot.toolsOne': '1 个工具 · {calls} 次调用',
        'card.foot.toolsOther': '{shown} 个工具 · {calls} 次调用',
        'card.foot.skillsOne': '1 个技能 · {calls} 次加载',
        'card.foot.skillsOther': '{shown} 个技能 · {calls} 次加载',
        'card.foot.groups': '开启的分组：{groups}',
        'card.foot.groupsAll': '已开启全部分组',
        'card.foot.groupsNone': '未开启任何分组',
      },
    }

    // ---- shared helpers (same meaning as lib/core/skillsets.js) ------------

    const SKILLSET_ID = /^[a-z0-9][a-z0-9_-]{0,47}$/u
    const UNGROUPED_ID = '@ungrouped'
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
    /** Whether new sessions start with a group on: explicit flag, or the legacy default-group rule when omitted. */
    function startsOn(set, sets) {
      if (typeof set.enabled === 'boolean') return set.enabled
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
    function groupTitle(set, t) {
      return set.id === UNGROUPED_ID && t !== undefined ? t('group.ungrouped') : set.title || set.id
    }

    // ---- skill sources -----------------------------------------------------------

    /** Source kinds in the order the loader prefers them for a duplicate name. */
    const KIND_ORDER = ['project', 'custom', 'user', 'connector', 'plugin', 'builtin', 'other']
    const FOLDER_KINDS = ['project', 'custom', 'user']
    function pickTitle(title, t) {
      if (title === undefined || title === null) return ''
      if (typeof title === 'string') return title
      return title[t('lang')] ?? title.en ?? Object.values(title)[0] ?? ''
    }
    /**
     * Package name of a plugin source, or undefined for the other kinds. A plugin
     * is labelled by its package, so two plugins with similar titles stay apart.
     */
    function pluginName(origin) {
      if (!['plugin', 'connector'].includes(origin?.kind)) return undefined
      const name = origin.package?.name
      return typeof name === 'string' && name !== '' ? name : undefined
    }
    /** The package's display title, when the label is not already it. */
    function originTitle(origin, t) {
      if (origin === undefined || origin === null) return ''
      const title = pickTitle(origin.title, t)
      return title === (pluginName(origin) ?? '') ? '' : title
    }
    /** Short label of one source entry: the folder path, the plugin's package, or a title. */
    function originLabel(origin, t) {
      if (origin === undefined || origin === null) return ''
      if (FOLDER_KINDS.includes(origin.kind)) return origin.root ?? t(`kind.${origin.kind}`)
      return pluginName(origin) ?? pickTitle(origin.title, t)
    }
    /** Tooltip of a source entry: the folder path, or the package behind a title. */
    function originTooltip(origin, t) {
      if (origin === undefined || origin === null) return undefined
      if (origin.kind === 'mcp') return origin.server
      const name = origin.package?.name
      const title = pickTitle(origin.title, t)
      if (name === undefined) return title
      // A plugin is labelled by its package, so the tooltip adds the title; a
      // built-in is labelled by its title, so the tooltip adds the package.
      if (!['plugin', 'connector'].includes(origin.kind)) return name
      return title === '' || title === name ? name : `${name} · ${title}`
    }
    /** Label with its kind, for tooltips: "Plugin · dsh-session-handoff · Session handoff". */
    function originText(origin, t) {
      if (origin === undefined || origin === null) return ''
      return [t(`kind.${origin.kind}`), originLabel(origin, t), originTitle(origin, t)].filter(Boolean).join(' · ')
    }
    function KindIcon({ kind }) {
      const paths = {
        project: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z M9 14l2 2 4-4',
        custom: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z M12 11v5M9.5 13.5h5',
        user: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z',
        plugin: 'M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0V7ZM12 16v5',
        connector: 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M7 10h10v4a5 5 0 0 1-10 0v-4ZM12 19v2',
        builtin: 'M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 0v18M4 7l8 4 8-4',
        mcp: 'M5 5h14v5H5zM5 14h14v5H5zM8 7.5h.01M8 16.5h.01M12 10v4',
        other: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-2.5 7a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.2M12 17h.01',
      }
      return h(Icon, { size: 14, d: paths[kind] ?? paths.other, className: 'dcp-icon dcp-kind-icon', 'data-kind': kind })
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
/* The same contract as the Memory / Artifacts / Sessions side cards: one accent,
   neutral surfaces, and colour that only ever means selection or state. Keep the
   tokens on every root: the composer popover is portalled out of .dcp-root. */
:where(.dcp-root,.dcp-pop,.dcp-chip-btn){
  --dcp-ink:var(--dsw-alias-label-primary,#20242c);
  --dcp-ink-2:var(--dsw-alias-label-secondary,#525b68);
  --dcp-ink-3:color-mix(in srgb,var(--dsw-alias-label-tertiary,#737b87) 70%,var(--dcp-ink-2));
  --dcp-base:var(--dsw-alias-bg-base,#fff);
  --dcp-layer:var(--dsw-alias-bg-layer-1,var(--dcp-base));
  --dcp-surface:color-mix(in srgb,var(--dcp-ink) 3%,var(--dcp-base));
  --dcp-hover:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1));
  --dcp-l1:var(--dsw-alias-border-l1,rgba(127,127,127,.12));
  --dcp-l2:var(--dsw-alias-border-l2,rgba(127,127,127,.2));
  --dcp-accent:var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary,#3b82f6));
  --dcp-accent-ink:color-mix(in srgb,var(--dcp-accent) 84%,var(--dcp-ink));
  --dcp-ok:var(--dsw-alias-state-success-primary,#1f9d55);
  --dcp-warn:var(--dsw-alias-state-warn-primary,#d99a06);
  --dcp-danger:var(--dsw-alias-state-error-primary,#d33);
  --dcp-done:var(--dsw-alias-state-done-primary,#6b5cff);
  /* MCP and Connectors keep separate fixed category hues. App styles can recolour
     the interaction accent, but these two operational views must remain distinct. */
  --dcp-mcp:var(--dsw-static-blue-500,#3b82f6);
  --dcp-connectors:var(--dsw-static-orange-500,#f97316);
  --dcp-card-hue:var(--dcp-accent);
  --dcp-tone:var(--dcp-ink-3);
  /* motion: DSH's own durations and easing, with literal fallbacks for the web build */
  --dcp-dur:var(--ds-transition-duration,.2s);--dcp-dur-fast:var(--ds-transition-duration-fast,.1s);--dcp-dur-slow:var(--ds-transition-duration-slow,.3s);
  --dcp-ease:var(--ds-ease-in-out,cubic-bezier(.4,0,.2,1));--dcp-ease-out:cubic-bezier(.2,.8,.2,1);
  --dcp-radius:10px;--dcp-control-radius:8px;
  font-family:var(--dsw-font-family,system-ui,sans-serif);color:var(--dcp-ink)
}
/* A tone names a role, never a category: accent is interaction, ok is enabled or
   connected, warn is waiting, danger is failed. Section category hues stay separate. */
:where(.dcp-root,.dcp-pop) [data-tone="accent"]{--dcp-tone:var(--dcp-accent)}
:where(.dcp-root,.dcp-pop) [data-tone="info"]{--dcp-tone:var(--dcp-ink-3)}
:where(.dcp-root,.dcp-pop) [data-tone="ok"]{--dcp-tone:var(--dcp-ok)}
:where(.dcp-root,.dcp-pop) [data-tone="warn"]{--dcp-tone:var(--dcp-warn)}
:where(.dcp-root,.dcp-pop) [data-tone="error"]{--dcp-tone:var(--dcp-danger)}
:where(.dcp-root,.dcp-pop) [data-tone="off"]{--dcp-tone:var(--dcp-ink-3)}
.dcp-root{container-type:inline-size;container-name:dcp;min-height:100%;font-size:13px;line-height:20px;box-sizing:border-box;-webkit-font-smoothing:antialiased;--dcp-section-gap:10px}
/* Skills keeps violet, Tools green, MCP blue, and Connectors orange. Selection takes
   the section's hue too, so a page never shows a second category colour. */
.dcp-page{--dcp-card-ink:color-mix(in srgb,var(--dcp-card-hue) 80%,var(--dcp-ink));--dcp-sel-bg:color-mix(in srgb,var(--dcp-card-hue) 11%,var(--dcp-base));--dcp-sel-ink:var(--dcp-card-ink)}
.dcp-page[data-section="skills"]{--dcp-card-hue:var(--dcp-done)}
.dcp-page[data-section="tools"]{--dcp-card-hue:var(--dcp-ok)}
.dcp-page[data-section="mcp"]{--dcp-card-hue:var(--dcp-mcp)}
.dcp-page[data-section="connectors"]{--dcp-card-hue:var(--dcp-connectors)}
@keyframes dcp-view-in{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}
@keyframes dcp-reveal{from{opacity:0;transform:translateY(-2px)}to{opacity:1;transform:none}}
.dcp-root *,.dcp-root *::before,.dcp-root *::after{box-sizing:border-box}
.dcp-root :where(button){font:inherit;color:inherit}
.dcp-muted{color:var(--dcp-ink-2)}
.dcp-faint{color:var(--dcp-ink-3);font-size:12px;line-height:18px}
.dcp-mono{font-family:var(--ds-font-family-code,var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace));font-size:12px}
.dcp-error{color:var(--dcp-ink-2);font-size:12px;border-left:2px solid var(--dcp-danger);padding-left:6px}
.dcp-icon{flex:none;display:block}
:where(.dcp-callout){--dcp-tone:var(--dcp-ink-3)}
.dcp-callout{display:flex;gap:8px;align-items:flex-start;font-size:13px;line-height:20px;padding:10px 12px;border:1px solid color-mix(in srgb,var(--dcp-tone) 20%,var(--dcp-l1));border-radius:var(--dcp-radius);background:color-mix(in srgb,var(--dcp-tone) 6%,var(--dcp-base));color:var(--dcp-ink-2)}
.dcp-callout[data-tone="error"]{border-left:2px solid var(--dcp-danger)}
.dcp-callout .dcp-icon{margin-top:1px;color:color-mix(in srgb,var(--dcp-tone) 82%,var(--dcp-ink))}
.dcp-callout-body{flex:1;min-width:0}

/* section switcher: Skills | Tools | MCP, read as the side cards' views — plain
   labels over a shared rule, with a 2px mark in the section's hue under the current one. */
.dcp-sections{display:flex;align-items:flex-end;gap:22px;width:100%;max-width:100%;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid var(--dcp-l1)}
.dcp-sections::-webkit-scrollbar{display:none}
.dcp-section{position:relative;flex:none;display:inline-flex;align-items:center;gap:6px;margin-bottom:-1px;padding:2px 0 10px;border:0;background:transparent;color:var(--dcp-ink-2);font-size:13px;line-height:20px;font-weight:500;white-space:nowrap;cursor:pointer;transition:color var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-section:hover{color:var(--dcp-ink)}
.dcp-section>.dcp-icon{color:var(--dcp-ink-3);transition:color var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-section[aria-selected="true"]{color:var(--dcp-ink);font-weight:600}
.dcp-section[aria-selected="true"]>.dcp-icon{color:var(--dcp-card-ink)}
.dcp-section[aria-selected="true"]::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;border-radius:2px;background:var(--dcp-card-ink)}
.dcp-section:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:-2px}

/* budget */
.dcp-budget{display:flex;flex-direction:column;gap:6px}
.dcp-meter{position:relative;height:6px;border-radius:3px;background:var(--dcp-l1);overflow:hidden}
.dcp-meter>span{position:absolute;inset:0 auto 0 0;border-radius:3px;background:var(--dcp-card-ink);transition:width var(--dcp-dur,.2s) ease}

/* headings + search */
.dcp-search{position:relative;display:flex;align-items:center;min-width:0}
.dcp-search .dcp-icon{position:absolute;left:10px;color:var(--dcp-ink-3);pointer-events:none}
.dcp-input{width:100%;min-height:32px;font:inherit;font-size:13px;line-height:20px;color:inherit;background:var(--dcp-layer);border:1px solid var(--dcp-l2);border-radius:var(--dcp-control-radius);padding:5px 10px;outline:none;transition:border-color var(--dcp-dur-fast) var(--dcp-ease),box-shadow var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-search .dcp-input{padding-left:30px}
.dcp-input:focus{border-color:var(--dcp-accent-ink);box-shadow:0 0 0 2px color-mix(in srgb,var(--dcp-accent) 16%,transparent)}
.dcp-input::placeholder{color:var(--dcp-ink-3)}

/* group cards */
.dcp-groups{display:flex;flex-direction:column;gap:8px}
.dcp-group{position:relative;border:1px solid var(--dcp-l2);border-radius:var(--dcp-radius);background:var(--dcp-layer);overflow:hidden;transition:border-color var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-group-row{display:flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;min-height:52px}
.dcp-group-toggle{flex:1;min-width:0;display:flex;align-items:center;gap:6px;border:0;background:transparent;text-align:left;padding:6px 8px;border-radius:var(--dcp-control-radius);cursor:pointer;transition:background var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-group-toggle:hover{background:var(--dcp-hover)}
.dcp-chev{color:var(--dcp-ink-3);transition:transform var(--dcp-dur) var(--dcp-ease)}
.dcp-chev[data-open="true"]{transform:rotate(90deg)}
.dcp-group-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.dcp-group-title{display:flex;align-items:center;gap:6px;min-width:0;font-size:14px;line-height:20px;font-weight:600}
.dcp-group-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-group-sub{font-size:12px;color:var(--dcp-ink-2);font-variant-numeric:tabular-nums;text-wrap:pretty}
.dcp-group[data-active="false"] .dcp-group-title{color:var(--dcp-ink-2)}
.dcp-tag{flex:none;font-size:11px;line-height:16px;font-weight:500;padding:0 6px;border-radius:5px;background:var(--dcp-hover);color:var(--dcp-ink-2);white-space:nowrap}
.dcp-skill{display:flex;align-items:baseline;gap:8px;padding:3px 8px;border-radius:6px}
.dcp-skill:hover{background:var(--dcp-hover)}
.dcp-skill[data-hidden="true"] .dcp-skill-name{color:var(--dcp-ink-3)}
.dcp-skill-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-skill-tokens{flex:none;font-size:11px;color:var(--dcp-ink-3);font-variant-numeric:tabular-nums}
.dcp-more{display:block;width:100%;border:0;background:transparent;text-align:left;padding:4px 12px 2px 34px;font-size:12px;color:var(--dcp-ink-2);cursor:pointer}

/* switch */
.dcp-switch{position:relative;flex:none;width:30px;height:18px;border-radius:9px;border:0;padding:0;cursor:pointer;background:var(--dsw-alias-state-idle-primary,var(--dcp-l2));transition:background var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-switch[aria-checked="true"]{background:var(--dcp-ok)}
.dcp-switch::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--dsw-alias-switch-thumb,#fff);transition:transform .15s,background .15s;box-shadow:0 1px 2px rgba(0,0,0,.2)}
.dcp-switch[aria-checked="true"]::after{transform:translateX(12px);background:var(--dsw-alias-label-primary-foreground,#fff)}
.dcp-switch:disabled{opacity:.45;cursor:default}
.dcp-switch[aria-busy="true"]{opacity:.7}

/* buttons + links */
.dcp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:28px;font-size:12px;line-height:18px;font-weight:500;color:var(--dcp-ink);text-decoration:none;border:1px solid var(--dcp-l2);background:transparent;border-radius:var(--dcp-control-radius);padding:4px 11px;cursor:pointer;white-space:nowrap;transition:background var(--dcp-dur-fast) var(--dcp-ease),border-color var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-btn:hover:not(:disabled){background:var(--dcp-hover)}
.dcp-btn:disabled{opacity:.45;cursor:default}
.dcp-btn-primary{background:color-mix(in srgb,var(--dcp-accent) 10%,var(--dcp-layer));border-color:color-mix(in srgb,var(--dcp-accent) 38%,var(--dcp-base));color:var(--dcp-ink)}
.dcp-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dcp-accent) 16%,var(--dcp-layer))}
.dcp-btn-ghost,.dcp-btn-danger{border-color:transparent;color:var(--dcp-ink-2)}
.dcp-btn-danger>.dcp-icon{color:color-mix(in srgb,var(--dcp-danger) 75%,var(--dcp-ink))}
.dcp-btn-danger:hover:not(:disabled){background:color-mix(in srgb,var(--dcp-danger) 7%,var(--dcp-layer))}
.dcp-link{display:inline-flex;align-items:center;gap:4px;border:0;background:transparent;font-size:12px;font-weight:500;padding:2px 0;cursor:pointer;color:var(--dcp-ink-2)}
.dcp-link:hover{color:var(--dcp-ink);text-decoration:underline;text-underline-offset:2px}
.dcp-root :is(button,input):focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:1px}
.dcp-empty{display:flex;flex-direction:column;gap:8px;align-items:flex-start;padding:16px;border:1px dashed var(--dcp-l2);border-radius:var(--dcp-radius);color:var(--dcp-ink-3)}

/* ---- page ---- */
.dcp-page{display:flex;flex-direction:column;height:100%;min-height:0}
.dcp-page-head{flex:none;display:flex;flex-direction:column;gap:var(--dcp-section-gap);padding:24px 32px 0;max-width:1120px;width:100%;margin:0 auto}
.dcp-page-titlebar{display:flex;align-items:center;gap:12px}
.dcp-page-mark{display:flex;align-items:center;justify-content:center;flex:none;width:38px;height:38px;border:1px solid color-mix(in srgb,var(--dcp-card-ink) 32%,var(--dcp-l2));border-radius:var(--dcp-radius);background:color-mix(in srgb,var(--dcp-card-hue) 8%,var(--dcp-base));color:var(--dcp-card-ink)}
.dcp-page-title{font-size:20px;font-weight:600;margin:0;letter-spacing:-.01em}
.dcp-page-body{flex:1;min-height:0;overflow:auto}
/* List views own the height: the sources column and the list scroll apart. */
.dcp-page-body[data-split="true"]{overflow:hidden}
.dcp-page-body[data-split="true"]>.dcp-page-inner{height:100%;display:flex;flex-direction:column;min-height:0}
.dcp-page-inner{max-width:1120px;margin:0 auto;padding:var(--dcp-section-gap) 32px 24px;animation:dcp-view-in var(--dcp-dur-fast) var(--dcp-ease-out) 1}
.dcp-cols{display:grid;grid-template-columns:minmax(220px,280px) minmax(0,1fr);gap:20px;align-items:start}
.dcp-nav{display:flex;flex-direction:column;gap:2px;position:sticky;top:0}
.dcp-nav-label{font-size:11px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--dcp-ink-3);padding:10px 10px 4px}
.dcp-nav-label:first-child{padding-top:0}
.dcp-nav-item{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;text-align:left;padding:7px 10px;border-radius:var(--dcp-control-radius);cursor:pointer;transition:background var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-nav-item:hover{background:var(--dcp-hover)}
.dcp-nav-item:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:-2px}
.dcp-nav-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.dcp-nav-title{display:flex;align-items:center;gap:6px;font-weight:500;min-width:0}
.dcp-nav-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-nav-sub{font-size:12px;color:var(--dcp-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.dcp-nav-new{color:var(--dcp-ink-2)}
.dcp-card{border:1px solid var(--dcp-l2);border-radius:var(--dcp-radius);background:var(--dcp-layer);display:flex;flex-direction:column}
.dcp-card-head{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--dcp-l1);border-radius:var(--dcp-radius) var(--dcp-radius) 0 0}
.dcp-card-title{font-size:14px;line-height:20px;font-weight:600;flex:1;min-width:0;display:flex;align-items:center;gap:8px}
.dcp-card-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-card-body{display:flex;flex-direction:column;gap:18px;padding:18px}
.dcp-grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.dcp-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.dcp-label{font-size:12px;font-weight:600;color:var(--dcp-ink-2)}
.dcp-start-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:10px 12px;border:1px solid var(--dcp-l2);border-radius:var(--dcp-control-radius);background:var(--dcp-layer)}
.dcp-start-copy{display:flex;flex-direction:column;gap:2px;min-width:0}
.dcp-tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px;border:1px solid var(--dcp-l2);border-radius:var(--dcp-control-radius);background:var(--dcp-layer);cursor:text;transition:border-color var(--dcp-dur-fast) var(--dcp-ease),box-shadow var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-tags:focus-within{border-color:var(--dcp-accent-ink);box-shadow:0 0 0 2px color-mix(in srgb,var(--dcp-accent) 16%,transparent)}
.dcp-chip{display:inline-flex;align-items:center;gap:2px;height:24px;padding:0 2px 0 8px;border-radius:6px;background:var(--dcp-hover);border:1px solid var(--dcp-l2)}
.dcp-chip[data-unmatched="true"]{border-style:dashed;color:var(--dcp-ink-2);background:color-mix(in srgb,var(--dcp-warn) 6%,var(--dcp-base));border-color:color-mix(in srgb,var(--dcp-warn) 40%,var(--dcp-l2))}
.dcp-chip button{display:inline-flex;border:0;background:transparent;color:var(--dcp-ink-3);cursor:pointer;padding:3px;border-radius:4px}
.dcp-chip button:hover{color:var(--dcp-ink);background:var(--dcp-hover)}
.dcp-tags input{flex:1;min-width:140px;border:0;outline:none;background:transparent;font:inherit;font-size:12px;color:inherit;padding:3px 4px;font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace)}
.dcp-tags input::placeholder{color:var(--dcp-ink-3)}
.dcp-rule-field{display:flex;flex-direction:column;gap:9px}
.dcp-rule-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.dcp-rule-title{font-size:13px;font-weight:600;color:var(--dcp-ink)}
.dcp-rule-count{flex:none;color:var(--dcp-ink-3);font-size:11px;font-variant-numeric:tabular-nums}
.dcp-rule-note{color:var(--dcp-ink-2);font-size:12px;line-height:18px}
.dcp-rule-picker{position:relative}
.dcp-rule-entry{display:flex;align-items:center;gap:7px;flex:1;min-width:190px;padding:3px 4px}
.dcp-rule-entry>.dcp-icon{flex:none;color:var(--dcp-ink-3)}
.dcp-rule-entry input{flex:1;min-width:120px}
.dcp-rule-suggestions{position:absolute;z-index:20;left:0;right:0;top:calc(100% + 7px);display:none;flex-direction:column;gap:2px;padding:5px;border:1px solid var(--dcp-l2);border-radius:8px;background:var(--dcp-layer);box-shadow:0 14px 32px color-mix(in srgb,var(--dcp-ink) 15%,transparent);max-height:260px;overflow:auto}
.dcp-rule-picker:focus-within .dcp-rule-suggestions{display:flex}
.dcp-rule-suggestion{display:flex;align-items:center;gap:10px;width:100%;min-height:34px;padding:6px 9px;border:0;border-radius:5px;background:transparent;color:var(--dcp-ink);text-align:left;cursor:pointer}
.dcp-rule-suggestion:hover,.dcp-rule-suggestion[data-active="true"]{background:color-mix(in srgb,var(--dcp-section-signal) 10%,var(--dcp-base))}
.dcp-rule-suggestion-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px}
.dcp-rule-suggestion-meta{flex:none;color:var(--dcp-ink-3);font-size:11px}
.dcp-match-panel{display:flex;flex-direction:column;gap:10px;padding-top:2px}
.dcp-match-summary{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.dcp-match-summary-copy{display:flex;align-items:baseline;gap:8px;flex:1;min-width:170px}
.dcp-match-summary-copy .dcp-label{margin:0}
.dcp-match-stat{color:var(--dcp-section-signal);font-size:12px;font-variant-numeric:tabular-nums}
.dcp-match-summary .dcp-search{width:200px}
.dcp-match-summary .dcp-disclosure{margin-left:auto}
.dcp-disclosure{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:var(--dcp-ink-2);font:inherit;font-size:12px;cursor:pointer;padding:3px 0;white-space:nowrap}
.dcp-disclosure:hover{color:var(--dcp-ink)}
.dcp-disclosure:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:2px;border-radius:4px}
.dcp-preview{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:0 12px;max-height:340px;overflow:auto;border:1px solid var(--dcp-l2);border-radius:var(--dcp-radius);padding:6px 4px;list-style:none;margin:0}
.dcp-preset-body{display:flex;flex-direction:column;gap:10px;padding:18px}
.dcp-page-foot{flex:none;border-top:1px solid var(--dcp-l1);background:var(--dcp-surface)}
.dcp-page-foot-inner{max-width:1120px;margin:0 auto;padding:12px 32px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.dcp-page-budget{flex:1;min-width:240px;display:flex;flex-direction:column;gap:6px}
.dcp-page-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}

/* page views: Library | Groups */
/* The second level is one compact segment, the way grouping is chosen in Artifacts. */
.dcp-subtabs{display:inline-flex;align-items:center;gap:2px;padding:2px;width:max-content;max-width:100%;border:1px solid var(--dcp-l2);border-radius:var(--dcp-control-radius);background:var(--dcp-surface)}
.dcp-subtab{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:var(--dcp-ink-2);font-size:12px;line-height:18px;font-weight:500;white-space:nowrap;cursor:pointer;transition:background var(--dcp-dur-fast) var(--dcp-ease),color var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-subtab:hover{color:var(--dcp-ink)}
.dcp-subtab[aria-selected="true"]{background:var(--dcp-layer);color:var(--dcp-ink);font-weight:600;box-shadow:0 1px 3px color-mix(in srgb,var(--dcp-ink) 10%,transparent)}
.dcp-subtab:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:-2px}
.dcp-count{min-width:18px;padding:0 5px;border-radius:5px;background:var(--dcp-hover);color:var(--dcp-ink-2);font-size:11px;line-height:18px;font-weight:400;text-align:center;font-variant-numeric:tabular-nums}

/* all skills */
/* the column keeps its width in a registered property, so folding it can be animated */
@property --dcp-src-w{syntax:"<length>";inherits:false;initial-value:250px}
.dcp-lib{--dcp-src-w:250px;display:grid;grid-template-columns:var(--dcp-src-w) minmax(0,1fr);gap:20px;align-items:stretch;flex:1;min-height:0;transition:--dcp-src-w var(--dcp-dur-slow) var(--dcp-ease),gap var(--dcp-dur-slow) var(--dcp-ease)}
.dcp-lib[data-sources="closed"]{--dcp-src-w:0px;gap:0}
/* The sources column is a plain navigation rail like the Groups list: no box of its
   own, so the list beside it is the only card and the two sidebars read alike. */
.dcp-facets{display:flex;flex-direction:column;gap:1px;min-height:0;min-width:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:0 4px 12px 0;transition:opacity var(--dcp-dur-fast) var(--dcp-ease),visibility 0s linear 0s}
/* Same reason as .dcp-lib-scroll: a long source list has to grow and scroll, not squash. */
.dcp-facets>*{flex:none}
.dcp-lib[data-sources="closed"]>.dcp-facets{overflow:hidden;opacity:0;visibility:hidden;transition:opacity var(--dcp-dur-fast) var(--dcp-ease),visibility 0s linear var(--dcp-dur-slow)}
.dcp-facets-head{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:6px;padding:0 0 4px 10px;background:var(--dcp-base)}
.dcp-facets-head .dcp-nav-label{flex:1;min-width:0;padding:4px 0}
.dcp-facets-fold{display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;border:0;border-radius:6px;background:transparent;color:var(--dcp-ink-3);cursor:pointer}
.dcp-facets-fold:hover{color:var(--dcp-ink);background:var(--dcp-hover)}
.dcp-facets-fold:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:1px}
.dcp-facets-open{display:inline-flex;align-items:center;gap:6px;flex:none;border:1px solid var(--dcp-l2);background:transparent;border-radius:var(--dcp-control-radius);padding:5px 9px;font:inherit;font-size:12px;color:var(--dcp-ink-2);cursor:pointer;white-space:nowrap;animation:dcp-reveal var(--dcp-dur-fast) var(--dcp-ease-out) 1}
.dcp-facets-open:hover{color:var(--dcp-ink);background:var(--dcp-hover)}
.dcp-facets-open:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:1px}
.dcp-facet{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;text-align:left;padding:6px 10px;border-radius:var(--dcp-control-radius);cursor:pointer;font-size:13px;line-height:20px;color:var(--dcp-ink-2);transition:background var(--dcp-dur-fast) var(--dcp-ease),color var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-facet:hover{background:var(--dcp-hover);color:var(--dcp-ink)}
.dcp-facet[aria-current="true"]{background:var(--dcp-sel-bg);color:var(--dcp-ink);font-weight:600}
.dcp-facet[aria-current="true"] .dcp-facet-n{color:var(--dcp-sel-ink)}
.dcp-facet:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:-2px}
.dcp-facet-entries{position:relative;display:flex;flex-direction:column;gap:1px;min-height:0;overflow:hidden;padding:1px 0 2px 34px}
/* a rail under the kind icon, so the entries read as that kind's children; entry
   labels line up with the heading's name */
.dcp-facet-entries::before{content:"";position:absolute;left:29px;top:2px;bottom:4px;border-left:1px solid var(--dcp-l2)}
/* fold: the entries collapse to their own height instead of popping in and out */
.dcp-fold{display:grid;grid-template-rows:1fr;visibility:visible;transition:grid-template-rows var(--dcp-dur) var(--dcp-ease),visibility 0s linear 0s}
.dcp-fold[data-open="false"]{grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows var(--dcp-dur) var(--dcp-ease),visibility 0s linear var(--dcp-dur)}
/* A kind heading is a fold control: chevron, kind icon, name, count. It never
   looks selected, so the chosen entry stays the one coloured row. */
.dcp-facet-kind{position:relative;margin-top:10px;gap:6px;padding:5px 10px 5px 4px;font-size:12px;font-weight:600;color:var(--dcp-ink-2)}
.dcp-facet-kind>.dcp-chev,.dcp-chev-gap{flex:none;width:12px;height:12px}
.dcp-facet-kind>.dcp-kind-icon{margin-right:2px}
.dcp-facet-kind .dcp-facet-n{font-size:11px}
.dcp-facet-main{flex:1;min-width:0;display:flex;flex-direction:column}
.dcp-facet-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-facet-note{font-size:11px;line-height:16px;font-weight:400;color:var(--dcp-ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* counts are plain right-aligned numbers, one column down the rail */
.dcp-facet-n{flex:none;min-width:20px;font-size:12px;line-height:20px;font-weight:500;text-align:right;color:var(--dcp-ink-3);font-variant-numeric:tabular-nums}
.dcp-facet[data-empty="true"] .dcp-facet-label{color:var(--dcp-ink-3)}
.dcp-kind-icon{color:var(--dcp-ink-3)}
.dcp-lib-main{display:flex;flex-direction:column;gap:10px;min-width:0;min-height:0}
/* The column is a flex container, so its children would shrink to fit instead of
   overflowing: the list would be clipped and the column could never scroll. Keep
   every child at its natural height and let this element do the scrolling. */
.dcp-lib-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:10px;padding-right:6px}
.dcp-lib-scroll>*{flex:none}
.dcp-lib-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dcp-lib-tools .dcp-search{flex:1;min-width:200px}
.dcp-select{font:inherit;font-size:12px;line-height:18px;color:inherit;background:var(--dcp-layer);border:1px solid var(--dcp-l2);border-radius:var(--dcp-control-radius);padding:5px 8px;min-height:30px;cursor:pointer;max-width:220px}
.dcp-facets-select{display:none}
.dcp-select:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:1px}
.dcp-lib-meta{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;font-size:12px}
.dcp-lib-list{border:1px solid var(--dcp-l2);border-radius:var(--dcp-radius);background:var(--dcp-layer);overflow:hidden}
.dcp-lib-cols,.dcp-lib-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(120px,190px) minmax(90px,160px) 52px;gap:12px;align-items:center;padding:8px 12px}
.dcp-lib-cols{font-size:11px;font-weight:600;letter-spacing:.02em;color:var(--dcp-ink-3);background:var(--dcp-surface);border-bottom:1px solid var(--dcp-l1)}
.dcp-lib-item+.dcp-lib-item{border-top:1px solid var(--dcp-l1)}
.dcp-lib-row{width:100%;border:0;background:transparent;text-align:left;cursor:pointer;transition:background var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-lib-row:hover{background:var(--dcp-hover)}
.dcp-lib-row:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:-2px}
.dcp-lib-item[data-open="true"]>.dcp-lib-row{background:var(--dcp-sel-bg);box-shadow:inset 2px 0 var(--dcp-sel-ink)}
.dcp-lib-name{display:flex;flex-direction:column;gap:2px;min-width:0}
.dcp-lib-title{display:flex;align-items:center;gap:6px;min-width:0}
.dcp-lib-title>.dcp-item-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:13px}
.dcp-lib-desc{font-size:13px;line-height:20px;color:var(--dcp-ink-2);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;text-wrap:pretty}
.dcp-lib-src{display:flex;align-items:center;gap:6px;min-width:0;font-size:12px;color:var(--dcp-ink-2)}
.dcp-lib-src>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-lib-groups{display:flex;flex-wrap:wrap;gap:4px;min-width:0}
.dcp-lib-size{text-align:right;font-size:12px;color:var(--dcp-ink-3);font-variant-numeric:tabular-nums}
.dcp-detail{display:flex;flex-direction:column;gap:14px;padding:12px 16px 16px;background:var(--dcp-surface);animation:dcp-reveal var(--dcp-dur-fast) var(--dcp-ease-out) 1}
.dcp-detail-desc{max-width:760px}
.dcp-facts{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:7px 18px;margin:0;font-size:13px;line-height:20px}
.dcp-facts dt{color:var(--dcp-ink-2)}
.dcp-facts dd{margin:0;min-width:0;overflow-wrap:anywhere}
.dcp-path{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.dcp-checks{display:flex;flex-wrap:wrap;gap:6px 18px}
.dcp-checkrow{display:inline-flex;align-items:center;gap:6px;cursor:pointer}
.dcp-checkrow[data-disabled="true"]{cursor:default}
.dcp-checkrow input{margin:0;accent-color:var(--dcp-accent)}
.dcp-code{margin:0;max-height:380px;overflow:auto;padding:10px 12px;border-radius:var(--dcp-control-radius);border:1px solid var(--dcp-l1);background:var(--dcp-surface);white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}

/* tools + MCP */
.dcp-tools-page{display:flex;flex-direction:column;gap:18px;flex:1;min-height:0}
.dcp-tools-page>.dcp-budget{flex:none}
.dcp-stackwrap{display:flex;flex-direction:column;gap:6px}
.dcp-stack{display:flex;height:8px;border-radius:4px;overflow:hidden;background:var(--dcp-l1);gap:2px}
.dcp-stack>span{display:block;height:100%;min-width:3px;transition:width .25s ease}
/* Source buckets pair the tools teal with the MCP blue and softened neutrals,
   so the strip stays distinct without two heavy charcoal segments. */
.dcp-stack>span,.dcp-legend-item>i{background:var(--dcp-series,var(--dcp-ink-3))}
:where(.dcp-stack>span,.dcp-legend-item>i)[data-kind="builtin"]{--dcp-series:color-mix(in srgb,var(--dcp-ink-3) 78%,var(--dcp-base))}
:where(.dcp-stack>span,.dcp-legend-item>i)[data-kind="plugin"]{--dcp-series:var(--dcp-section-signal)}
:where(.dcp-stack>span,.dcp-legend-item>i)[data-kind="mcp"]{--dcp-series:var(--dcp-signal-mcp)}
:where(.dcp-stack>span,.dcp-legend-item>i)[data-kind="other"]{--dcp-series:color-mix(in srgb,var(--dcp-ink-3) 42%,var(--dcp-base))}
.dcp-legend{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12px}
.dcp-legend-item{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font-variant-numeric:tabular-nums}
.dcp-legend-item i{display:inline-block;width:8px;height:8px;border-radius:2px}
.dcp-lib-cols.dcp-tool-row,.dcp-lib-row.dcp-tool-row{grid-template-columns:minmax(0,1fr) minmax(120px,190px) minmax(96px,150px) 52px}
.dcp-lib-item[data-dim="true"] .dcp-lib-title .dcp-mono{color:var(--dcp-ink-3)}
.dcp-prose{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}
.dcp-params{display:flex;flex-direction:column;border:1px solid var(--dcp-l2);border-radius:var(--dcp-radius);background:var(--dcp-layer)}
.dcp-param{display:flex;flex-direction:column;gap:3px;padding:8px 12px}
.dcp-param+.dcp-param{border-top:1px solid var(--dcp-l1)}
.dcp-param-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.dcp-param-name{font-weight:600}
.dcp-param-type{color:var(--dcp-ink-2);overflow-wrap:anywhere}
.dcp-param-desc{font-size:12px;color:var(--dcp-ink-2)}
.dcp-tag[data-tone]{background:color-mix(in srgb,var(--dcp-tone) 10%,var(--dcp-layer));color:var(--dcp-ink-2)}
.dcp-tag[data-tone="off"]{background:transparent;color:var(--dcp-ink-3)}
.dcp-status-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--dcp-ink-3)}
.dcp-status-dot[data-tone="accent"]{background:var(--dcp-accent)}
.dcp-status-dot[data-tone="ok"]{background:var(--dcp-ok)}
.dcp-status-dot[data-tone="warn"]{background:var(--dcp-warn)}
.dcp-status-dot[data-tone="error"]{background:var(--dcp-danger);border-radius:2px}
.dcp-mcp-view{display:flex;flex-direction:column;gap:10px}
/* MCP card: header controls, then the two tool groups. */
.dcp-mcp .dcp-mcp-body{border-top:1px solid var(--dcp-l1);padding:14px 16px 16px;gap:14px}
.dcp-mcp .dcp-group-row{min-height:54px;gap:8px;padding:4px 12px 4px 8px;justify-content:flex-end}
.dcp-mcp .dcp-group-title{flex-wrap:wrap;gap:8px}
.dcp-mcp .dcp-group-title>span:first-child{flex:0 1 auto;min-width:3ch;font-size:14px}
.dcp-mcp .dcp-group-sub{margin-top:3px}
.dcp-mcp .dcp-status-dot{margin:0 3px}
.dcp-mcp[data-off="true"] .dcp-group-title .dcp-mono{opacity:.6}
.dcp-mcp-connect{padding:3px 10px;flex:none}
.dcp-mcp-msg{padding:0 12px 10px}
.dcp-mcp-notes{display:flex;flex-direction:column;gap:5px;font-size:12px;line-height:18px}
.dcp-mcp-notes:empty{display:none}
.dcp-mcp-section{display:flex;flex-direction:column;gap:8px;min-width:0}
.dcp-mcp-section+.dcp-mcp-section{margin-top:2px}
.dcp-mcp-section-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.dcp-mcp-note{font-size:12px;line-height:18px;color:var(--dcp-ink-3);text-wrap:pretty}
.dcp-mcp-tool-list{list-style:none;margin:0;padding:0;border:1px solid var(--dcp-l1);border-radius:8px;background:color-mix(in srgb,var(--dcp-surface) 55%,transparent);overflow:hidden;max-height:340px;overflow-y:auto}
.dcp-mcp-tool{display:flex;flex-direction:column;gap:3px;padding:8px 12px;min-width:0}
.dcp-mcp-tool+.dcp-mcp-tool{border-top:1px solid var(--dcp-l1)}
.dcp-mcp-tool-head{display:flex;align-items:center;gap:8px;min-width:0}
.dcp-mcp-tool-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:18px;font-weight:600;color:var(--dcp-ink)}
.dcp-mcp-tool-tokens{flex:none;font-size:11px;line-height:16px;color:var(--dcp-ink-3);font-variant-numeric:tabular-nums}
.dcp-mcp-tool-desc{margin:0;font-size:12px;line-height:18px;color:var(--dcp-ink-2);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;text-wrap:pretty}
.dcp-connectors-view{display:flex;flex-direction:column;gap:10px}
.dcp-connector .dcp-group-row{min-height:52px;gap:8px;padding:4px 12px 4px 8px}
.dcp-connector .dcp-group-title{flex-wrap:wrap;gap:6px}
.dcp-connector-detail{display:flex;flex-direction:column;gap:7px;border-top:1px solid var(--dcp-l1);padding:10px 12px 12px}
.dcp-connector-notes{display:flex;flex-direction:column;gap:4px}
/* Read-only count tiles: informational, never styled as clickable filters. */
.dcp-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.dcp-stat{min-width:0;display:flex;flex-direction:column;gap:1px;padding:8px 10px;border:1px solid var(--dcp-l2);border-radius:var(--dcp-radius);background:var(--dcp-surface)}
.dcp-stat-top{display:flex;align-items:center;gap:8px}
.dcp-stat-top>.dcp-icon{color:var(--dcp-ink-3)}
.dcp-stat[data-tone="accent"] .dcp-stat-top>.dcp-icon{color:var(--dcp-card-ink)}
.dcp-stat-value{font-size:17px;line-height:24px;font-weight:600;letter-spacing:-.01em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.dcp-stat-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:18px;color:var(--dcp-ink-2)}
.dcp-stat-hint{color:var(--dcp-ink-3)}
.dcp-group-tag{max-width:100%;min-width:0;overflow:hidden;text-overflow:ellipsis;border:1px solid var(--dcp-l1);background:var(--dcp-surface);color:var(--dcp-ink-2);font-size:12px;line-height:20px;border-radius:6px}
.dcp-group-glyph{flex:none;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:var(--dcp-surface);color:var(--dcp-ink-3)}
.dcp-nav-item[aria-current="true"]{background:var(--dcp-sel-bg)}
.dcp-nav-item[aria-current="true"] .dcp-nav-title{font-weight:600}
.dcp-nav-item[aria-current="true"] .dcp-group-glyph{background:var(--dcp-base);color:var(--dcp-sel-ink)}
.dcp-card-title>.dcp-item-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-notice{display:inline-flex;align-items:center;gap:5px;font-size:12px;line-height:18px;padding:2px 7px;border-radius:5px;background:color-mix(in srgb,var(--dcp-tone) 10%,var(--dcp-layer));color:var(--dcp-ink-2)}
.dcp-notice>.dcp-icon{color:color-mix(in srgb,var(--dcp-tone) 75%,var(--dcp-ink))}
.dcp-sidebar-icon{display:inline-flex;color:inherit}
.dcp-pop-row[aria-checked="true"]{background:color-mix(in srgb,var(--dcp-accent) 7%,var(--dcp-layer))}
/* rescale to the width the page gets */
@container dcp (max-width:300px){
  .dcp-stats{grid-template-columns:1fr}
  .dcp-section{padding:2px 0 8px}
  .dcp-stat-top{gap:4px}
  .dcp-stat-top>.dcp-icon{display:none}
}
@container dcp (max-width:820px){
  .dcp-cols{grid-template-columns:1fr}
  .dcp-nav{position:static;flex-direction:row;flex-wrap:wrap;gap:6px}
  .dcp-nav-label,.dcp-nav-sub{display:none}
  .dcp-nav-item{width:auto;padding:5px 10px;border:1px solid var(--dcp-l2);border-radius:999px;gap:7px}
  .dcp-nav-item[aria-current="true"]{border-color:color-mix(in srgb,var(--dcp-sel-ink) 45%,var(--dcp-base))}
  .dcp-page-head{padding:16px 16px 0}
  .dcp-page-inner{padding:var(--dcp-section-gap) 16px 20px}
  .dcp-page-foot-inner{padding:10px 16px}
  .dcp-lib{grid-template-columns:1fr}
  .dcp-facets{display:none}
  .dcp-facets-open{display:none}
  .dcp-lib-tools .dcp-facets-select{display:block;max-width:none;flex:1 1 100%}
}
@container dcp (max-width:640px){
  .dcp-lib-cols{display:none}
  .dcp-lib-row,.dcp-lib-row.dcp-tool-row{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px}
  .dcp-lib-size{grid-row:1;grid-column:2}
  .dcp-lib-src,.dcp-lib-groups{grid-column:1/-1}
  .dcp-facts{grid-template-columns:1fr;gap:2px}
  .dcp-facts dd{margin-bottom:6px}
  .dcp-sections{gap:14px}
  .dcp-lib-size::after{content:" tokens";font-size:11px}
}
@container dcp (max-width:560px){
  .dcp-grid2{grid-template-columns:1fr}
  .dcp-stats{gap:6px}
  .dcp-stat{padding:8px 10px}
  .dcp-mcp .dcp-group-row{flex-wrap:wrap}
  .dcp-mcp .dcp-group-toggle{flex-basis:100%}
  .dcp-connector .dcp-group-row{flex-wrap:wrap}
  .dcp-connector .dcp-group-toggle{flex-basis:100%}
}
/* ---- coloured cards ---- */
/* A card keeps colour the way a Memory note does: a pale wash of the section's hue
   under a stronger edge of the same hue. Only the small cards are coloured — the
   list, the sources column and the tables stay neutral, so a page of hundreds of
   rows is never washed in one colour. */
.dcp-card,.dcp-stat,.dcp-group{
  border-color:color-mix(in srgb,var(--dcp-card-ink) 30%,var(--dcp-base));
  background:color-mix(in srgb,var(--dcp-card-hue) 4%,var(--dcp-base))
}
.dcp-card-head{background:color-mix(in srgb,var(--dcp-card-hue) 8%,var(--dcp-base))}
.dcp-group[data-active="true"]{border-color:color-mix(in srgb,var(--dcp-card-ink) 50%,var(--dcp-base))}
/* A switched-off server quietly drops out of the group it belongs to. */
.dcp-group[data-off="true"]{border-color:var(--dcp-l2);background:var(--dcp-layer)}
/* The opened server body sits on the card, not inside a second one. */
.dcp-mcp .dcp-detail{background:transparent}

/* ---- composer chip + popover ---- */
.dcp-chip-btn{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:200px;height:28px;padding:0 4px 0 8px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dcp-ink-2);font:inherit;font-size:13px;line-height:20px;font-weight:500;cursor:pointer}
@media (hover:hover){.dcp-chip-btn:hover{background:var(--dcp-hover)}}
.dcp-chip-btn[aria-expanded="true"]{background:var(--dcp-hover)}
.dcp-chip-btn:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dcp-accent-ink)}
.dcp-chip-icon{display:inline-flex;flex:none}
.dcp-chip-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-chip-chev{display:inline-flex;flex:none;color:var(--dsw-alias-label-caption,#999);transition:transform var(--dcp-dur) var(--dcp-ease)}
.dcp-chip-btn[aria-expanded="true"] .dcp-chip-chev{transform:rotate(180deg)}
@media (max-width:460px){.dcp-chip-text{display:none}}
.dcp-pop{position:fixed;z-index:1200;width:304px;max-width:calc(100vw - 16px);display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:12px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-1,#fff)));border:1px solid var(--dcp-l2);box-shadow:var(--dsw-elevation-prominent,0 12px 32px rgba(0,0,0,.18));color:var(--dcp-ink);font-size:13px;line-height:1.45;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);animation:dcp-pop-in 120ms ease-out}
@keyframes dcp-pop-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.dcp-pop,.dcp-pop *,.dcp-pop *::before,.dcp-pop *::after{box-sizing:border-box}
.dcp-pop :where(button){font:inherit;color:inherit}
.dcp-pop-head{display:flex;align-items:baseline;gap:8px}
.dcp-pop-title{flex:1;font-weight:600}
.dcp-pop-stat{font-size:12px;color:var(--dcp-ink-2);font-variant-numeric:tabular-nums}
.dcp-pop-list{display:flex;flex-direction:column;gap:2px;margin:0 -4px;min-height:0;overflow-y:auto}
.dcp-pop-row{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;text-align:left;padding:7px 8px;border-radius:8px;cursor:pointer}
.dcp-pop-row:hover:not(:disabled){background:var(--dcp-hover)}
.dcp-pop-row:disabled{cursor:default;opacity:.6}
.dcp-pop-row:focus-visible{outline:2px solid var(--dcp-accent-ink);outline-offset:-2px}
.dcp-check{flex:none;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:4px;border:1.5px solid var(--dcp-l2);color:transparent;transition:background var(--dcp-dur-fast) var(--dcp-ease),border-color var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-check[data-checked="true"]{background:color-mix(in srgb,var(--dcp-accent) 12%,var(--dcp-layer));border-color:var(--dcp-accent-ink);color:var(--dcp-ink)}
.dcp-check[aria-busy="true"]{opacity:.5}
.dcp-pop-row[data-kind="preset"] .dcp-check{border-radius:50%}
.dcp-pop-row[data-kind="preset"]+.dcp-pop-row[data-kind="set"],.dcp-pop-row[data-kind="set"]+.dcp-pop-row[data-kind="preset"]{margin-top:5px;position:relative}
.dcp-pop-row[data-kind="preset"]+.dcp-pop-row[data-kind="set"]::before,.dcp-pop-row[data-kind="set"]+.dcp-pop-row[data-kind="preset"]::before{content:"";position:absolute;left:8px;right:8px;top:-3px;border-top:1px solid var(--dcp-l1)}
.dcp-pop-row-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.dcp-pop-row-title{display:flex;align-items:center;gap:6px;font-weight:500;min-width:0}
.dcp-pop-row-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-pop-row-sub{font-size:12px;color:var(--dcp-ink-2);font-variant-numeric:tabular-nums}
.dcp-pop-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid var(--dcp-l1);padding-top:8px;margin:0 -12px -4px;padding-left:12px;padding-right:12px}
.dcp-pop .dcp-meter{height:4px}
@media (prefers-reduced-motion:reduce){.dcp-root *,.dcp-pop,.dcp-pop *{transition:none!important;animation:none!important}}

/* premium instrument treatment: neutral surfaces, one interaction accent, semantic-only status colours */
:where(.dcp-root,.dcp-pop,.dcp-chip-btn){
  --dcp-accent:var(--dsw-alias-brand-primary,#6872d8);
  --dcp-accent-ink:color-mix(in srgb,var(--dcp-accent) 76%,var(--dcp-ink));
  --dcp-card-hue:var(--dcp-accent);
  --dcp-done:var(--dcp-accent);
  --dcp-mcp:var(--dcp-accent);
  --dcp-connectors:var(--dcp-accent);
  --dcp-radius:9px;
  --dcp-control-radius:6px;
}
.dcp-page{--dcp-card-ink:var(--dcp-accent-ink);--dcp-sel-bg:color-mix(in srgb,var(--dcp-accent) 8%,var(--dcp-base));--dcp-sel-ink:var(--dcp-accent-ink)}
.dcp-page[data-section="skills"],.dcp-page[data-section="tools"],.dcp-page[data-section="mcp"],.dcp-page[data-section="connectors"]{--dcp-card-hue:var(--dcp-accent)}
.dcp-page-head{gap:14px;padding-top:28px}
.dcp-page-titlebar{gap:14px;padding-bottom:2px}
.dcp-page-mark{width:34px;height:34px;border-radius:8px;border-color:var(--dcp-l2);background:var(--dcp-surface);color:var(--dcp-accent-ink)}
.dcp-page-title{font-size:21px;letter-spacing:-.025em;font-weight:650}
.dcp-sections{gap:26px}
.dcp-section{padding-bottom:11px;letter-spacing:.005em}
.dcp-section[aria-selected="true"]::after{height:2px;background:var(--dcp-accent-ink)}
.dcp-stats{gap:0;border-top:1px solid var(--dcp-l1);border-bottom:1px solid var(--dcp-l1)}
.dcp-stat{border:0;border-right:1px solid var(--dcp-l1);border-radius:0;background:transparent;padding:10px 16px 10px 0;margin-right:16px}
.dcp-stat:last-child{border-right:0;margin-right:0}
.dcp-stat-value{font-size:18px;font-weight:650}
.dcp-subtabs{gap:18px;padding:0;border:0;border-bottom:1px solid var(--dcp-l1);border-radius:0;background:transparent}
.dcp-subtab{height:32px;padding:0 0 9px;border-radius:0;position:relative;background:transparent;color:var(--dcp-ink-2)}
.dcp-subtab[aria-selected="true"]{background:transparent;box-shadow:none;color:var(--dcp-ink);font-weight:600}
.dcp-subtab[aria-selected="true"]::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--dcp-accent-ink);border-radius:2px}
.dcp-count{background:transparent;padding:0;color:var(--dcp-ink-3);font-size:11px}
.dcp-cols{grid-template-columns:minmax(210px,250px) minmax(0,1fr);gap:28px}
.dcp-nav{gap:1px;padding-right:14px;border-right:1px solid var(--dcp-l1)}
.dcp-nav-label{padding:12px 10px 5px;font-size:10px;letter-spacing:.1em;color:var(--dcp-ink-3)}
.dcp-nav-item{position:relative;padding:8px 10px;border-radius:6px}
.dcp-nav-item[aria-current="true"]{background:var(--dcp-sel-bg)}
.dcp-nav-item[aria-current="true"]::before{content:"";position:absolute;left:-15px;top:7px;bottom:7px;width:2px;border-radius:2px;background:var(--dcp-accent-ink)}
.dcp-nav-item[aria-current="true"] .dcp-group-glyph{background:transparent;color:var(--dcp-accent-ink)}
.dcp-nav-new{margin-top:4px;color:var(--dcp-ink-2)}
.dcp-group-glyph{width:26px;height:26px;border-radius:6px;background:var(--dcp-surface)}
.dcp-card{border-color:var(--dcp-l2);border-radius:11px;background:var(--dcp-layer);box-shadow:0 10px 30px color-mix(in srgb,var(--dcp-ink) 4%,transparent)}
.dcp-card-head{min-height:64px;padding:16px 20px;border-bottom:1px solid var(--dcp-l1);background:transparent}
.dcp-card-title{font-size:15px;letter-spacing:-.01em}
.dcp-editor-meta{flex:none;color:var(--dcp-ink-3);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
.dcp-card-body{gap:22px;padding:20px}
.dcp-field{gap:7px}
.dcp-label{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--dcp-ink-3)}
.dcp-input{border-color:var(--dcp-l1);background:color-mix(in srgb,var(--dcp-base) 72%,var(--dcp-ink) 3%);border-radius:6px}
.dcp-input:hover{border-color:var(--dcp-l2)}
.dcp-start-row{padding:13px 14px;border-color:var(--dcp-l1);border-radius:7px;background:var(--dcp-surface)}
.dcp-tags{padding:8px;border-color:var(--dcp-l1);border-radius:7px;background:var(--dcp-surface)}
.dcp-chip{height:23px;border-color:var(--dcp-l1);border-radius:5px;background:color-mix(in srgb,var(--dcp-accent) 7%,var(--dcp-base))}
.dcp-preview{border-color:var(--dcp-l1);border-radius:7px;background:var(--dcp-surface);padding:8px 6px}
.dcp-skill{padding:4px 8px}
.dcp-page-foot{background:color-mix(in srgb,var(--dcp-base) 92%,var(--dcp-ink) 3%);backdrop-filter:blur(12px)}
.dcp-page-foot-inner{padding-top:13px;padding-bottom:13px}
.dcp-page-actions{gap:10px}
.dcp-btn{border-radius:6px}
.dcp-btn-primary{background:var(--dcp-accent);border-color:var(--dcp-accent);color:#fff;box-shadow:0 4px 12px color-mix(in srgb,var(--dcp-accent) 20%,transparent)}
.dcp-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dcp-accent) 88%,#000);border-color:color-mix(in srgb,var(--dcp-accent) 88%,#000)}
.dcp-card,.dcp-stat,.dcp-group{border-color:var(--dcp-l2);background:var(--dcp-layer)}
.dcp-card-head{background:transparent}
.dcp-group[data-active="true"]{border-color:var(--dcp-l2)}
.dcp-group[data-off="true"]{border-color:var(--dcp-l1);background:var(--dcp-layer)}
.dcp-lib{gap:24px}
.dcp-lib-main{border:1px solid var(--dcp-l2);border-radius:11px;background:var(--dcp-layer);box-shadow:0 10px 30px color-mix(in srgb,var(--dcp-ink) 4%,transparent)}
.dcp-lib-tools{padding:14px 14px 10px;border-bottom:1px solid var(--dcp-l1);background:transparent}
.dcp-lib-scroll{padding:0 6px 10px}
.dcp-lib-item+.dcp-lib-item{border-top-color:var(--dcp-l1)}
.dcp-lib-row{padding:10px 12px;border-radius:5px}
.dcp-lib-item[data-open="true"]>.dcp-lib-row{background:var(--dcp-sel-bg);box-shadow:inset 2px 0 var(--dcp-accent-ink)}
.dcp-facet[aria-current="true"],.dcp-facet:hover{background:var(--dcp-hover)}
.dcp-facet[aria-current="true"]{box-shadow:inset 2px 0 var(--dcp-accent-ink)}
.dcp-pop{border-color:var(--dcp-l2);border-radius:10px;box-shadow:0 18px 50px color-mix(in srgb,var(--dcp-ink) 18%,transparent)}
@container dcp (max-width:820px){.dcp-cols{gap:16px}.dcp-nav{padding-right:0;border-right:0}.dcp-nav-item{border:0;border-radius:6px;padding:7px 9px}.dcp-nav-item[aria-current="true"]::before{left:0;top:6px;bottom:6px}.dcp-nav-item[aria-current="true"]{padding-left:12px}}
@container dcp (max-width:560px){.dcp-page-head{padding-top:18px}.dcp-page-title{font-size:19px}.dcp-card-head{padding:14px 16px}.dcp-card-body{padding:16px}.dcp-stat{padding-right:10px;margin-right:10px}.dcp-editor-meta{display:none}}
/* ---- mineral signal system -------------------------------------------------
   The panel is one material system again, but it is no longer colourless. Each
   section owns one muted mineral signal. Signals are used as small orientation
   marks (tabs, rails, glyphs, meters and selected rows), never as card washes.
   The interaction accent remains host-derived for buttons and focus. */
:where(.dcp-root,.dcp-pop,.dcp-chip-btn){
  --dcp-signal-skills:var(--dsw-static-purple-500,#8b5cf6);
  --dcp-signal-tools:var(--dsw-static-teal-500,#0f9f8c);
  --dcp-signal-mcp:var(--dsw-static-blue-500,#4f86ff);
  --dcp-signal-connectors:var(--dsw-static-orange-500,#d97757);
  --dcp-section-signal:var(--dcp-signal-skills);
}
.dcp-page[data-section="skills"]{--dcp-section-signal:var(--dcp-signal-skills)}
.dcp-page[data-section="tools"]{--dcp-section-signal:var(--dcp-signal-tools)}
.dcp-page[data-section="mcp"]{--dcp-section-signal:var(--dcp-signal-mcp)}
.dcp-page[data-section="connectors"]{--dcp-section-signal:var(--dcp-signal-connectors)}
.dcp-page{
  --dcp-card-ink:color-mix(in srgb,var(--dcp-section-signal) 78%,var(--dcp-ink));
  --dcp-sel-bg:color-mix(in srgb,var(--dcp-section-signal) 10%,var(--dcp-base));
  --dcp-sel-ink:var(--dcp-card-ink);
  background:color-mix(in srgb,var(--dcp-section-signal) 1.5%,var(--dcp-base));
}
.dcp-page-head{max-width:1160px;padding-top:22px}
.dcp-page-titlebar{position:relative;padding:12px 16px 12px 14px;border:1px solid color-mix(in srgb,var(--dcp-section-signal) 24%,var(--dcp-l2));border-radius:12px;background:color-mix(in srgb,var(--dcp-section-signal) 6%,var(--dcp-base));overflow:hidden}
.dcp-page-titlebar::before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:0 2px 2px 0;background:var(--dcp-section-signal)}
.dcp-page-mark{border-color:color-mix(in srgb,var(--dcp-section-signal) 38%,var(--dcp-l2));background:color-mix(in srgb,var(--dcp-section-signal) 14%,var(--dcp-base));color:var(--dcp-section-signal)}
.dcp-sections{border-bottom-color:color-mix(in srgb,var(--dcp-section-signal) 24%,var(--dcp-l1))}
.dcp-section[aria-selected="true"]{color:var(--dcp-section-signal)}
.dcp-section[aria-selected="true"]>.dcp-icon{color:var(--dcp-section-signal)}
.dcp-section[aria-selected="true"]::after{background:var(--dcp-section-signal)}
/* The metric strip stays neutral: a tinted strip showed through each block's gap
   as a signal band leading every block but the first. Blocks and gaps share one
   surface, and a stacked strip is separated by hairlines, not a side rail. */
.dcp-stats{background:transparent;border-top-color:var(--dcp-l1);border-bottom-color:var(--dcp-l1)}
.dcp-stat{background:transparent}
@container dcp (max-width:300px){
  .dcp-stat{border-right:0;margin-right:0}
  .dcp-stat + .dcp-stat{border-top:1px solid var(--dcp-l1)}
}
.dcp-stat-value{color:color-mix(in srgb,var(--dcp-section-signal) 82%,var(--dcp-ink))}
.dcp-subtabs{border-bottom-color:color-mix(in srgb,var(--dcp-section-signal) 22%,var(--dcp-l1))}
.dcp-subtab[aria-selected="true"]{color:var(--dcp-section-signal)}
.dcp-subtab[aria-selected="true"]::after{background:var(--dcp-section-signal)}
.dcp-cols{grid-template-columns:minmax(220px,248px) minmax(0,1fr);gap:30px}
.dcp-nav{padding:10px 14px 10px 0;border-right-color:color-mix(in srgb,var(--dcp-section-signal) 20%,var(--dcp-l1));background:color-mix(in srgb,var(--dcp-section-signal) 2.5%,var(--dcp-base));border-radius:0 12px 12px 0}
.dcp-nav-item[aria-current="true"]{background:color-mix(in srgb,var(--dcp-section-signal) 11%,var(--dcp-base));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dcp-section-signal) 22%,transparent)}
.dcp-nav-item[aria-current="true"]::before{background:var(--dcp-section-signal)}
.dcp-nav-item[aria-current="true"] .dcp-group-glyph{background:color-mix(in srgb,var(--dcp-section-signal) 14%,var(--dcp-base));color:var(--dcp-section-signal)}
.dcp-group-glyph{background:color-mix(in srgb,var(--dcp-section-signal) 9%,var(--dcp-surface));color:color-mix(in srgb,var(--dcp-section-signal) 70%,var(--dcp-ink-3))}
.dcp-card{border-top:2px solid color-mix(in srgb,var(--dcp-section-signal) 46%,var(--dcp-l2));box-shadow:0 12px 34px color-mix(in srgb,var(--dcp-section-signal) 7%,transparent)}
.dcp-card-head{background:color-mix(in srgb,var(--dcp-section-signal) 4%,var(--dcp-layer))}
.dcp-group{border-left:2px solid color-mix(in srgb,var(--dcp-section-signal) 34%,var(--dcp-l2))}
.dcp-group[data-active="true"]{border-left-color:var(--dcp-section-signal)}
.dcp-group-tag{border-color:color-mix(in srgb,var(--dcp-section-signal) 22%,var(--dcp-l1));background:color-mix(in srgb,var(--dcp-section-signal) 7%,var(--dcp-surface))}
.dcp-lib-main{border-top:2px solid color-mix(in srgb,var(--dcp-section-signal) 38%,var(--dcp-l2));box-shadow:0 12px 34px color-mix(in srgb,var(--dcp-section-signal) 6%,transparent)}
.dcp-facet[aria-current="true"]{box-shadow:inset 3px 0 var(--dcp-section-signal);background:color-mix(in srgb,var(--dcp-section-signal) 10%,var(--dcp-base))}
.dcp-lib-item[data-open="true"]>.dcp-lib-row{background:color-mix(in srgb,var(--dcp-section-signal) 10%,var(--dcp-base));box-shadow:inset 3px 0 var(--dcp-section-signal)}
.dcp-meter>span{background:var(--dcp-section-signal)}
.dcp-switch[aria-checked="true"]{background:var(--dcp-section-signal)}
.dcp-chip{background:color-mix(in srgb,var(--dcp-section-signal) 8%,var(--dcp-base));border-color:color-mix(in srgb,var(--dcp-section-signal) 24%,var(--dcp-l1))}
.dcp-page-foot{border-top-color:color-mix(in srgb,var(--dcp-section-signal) 20%,var(--dcp-l1));background:color-mix(in srgb,var(--dcp-section-signal) 3%,var(--dcp-base))}
.dcp-page-body{padding-bottom:env(safe-area-inset-bottom,0px)}
.dcp-editor-meta{color:var(--dcp-section-signal);font-weight:600}
@container dcp (max-width:820px){
  .dcp-cols{grid-template-columns:1fr;gap:16px}
  .dcp-nav{padding:8px 0;border-right:0;border-radius:10px;background:color-mix(in srgb,var(--dcp-section-signal) 3%,var(--dcp-base))}
  .dcp-nav-item{min-height:36px;border-radius:6px}
  .dcp-nav-item[aria-current="true"]{box-shadow:inset 3px 0 var(--dcp-section-signal),inset 0 0 0 1px color-mix(in srgb,var(--dcp-section-signal) 18%,transparent)}
  .dcp-page-foot-inner{padding-bottom:max(13px,env(safe-area-inset-bottom,13px))}
}
@container dcp (max-width:560px){
  .dcp-page-titlebar{padding:10px 12px 10px 12px}
  .dcp-page-head{padding-top:16px}
  .dcp-card{box-shadow:0 8px 22px color-mix(in srgb,var(--dcp-section-signal) 6%,transparent)}
  .dcp-editor-meta{display:block;order:3;flex-basis:100%;padding:5px 0 0;border-top:1px solid color-mix(in srgb,var(--dcp-section-signal) 20%,var(--dcp-l1))}
  .dcp-card-head{flex-wrap:wrap}
  .dcp-nav{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:4px;padding:6px;scrollbar-width:none}
  .dcp-nav::-webkit-scrollbar{display:none}
  .dcp-nav-label{display:none}
  .dcp-nav-item{flex:0 0 auto;min-height:40px;padding:7px 10px}
  .dcp-nav-item[aria-current="true"]{padding-left:12px}
  .dcp-page-foot-inner{gap:8px}
  .dcp-page-budget{min-width:100%}
  .dcp-page-actions{width:100%;justify-content:space-between}
  .dcp-btn{min-height:36px}
}
`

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
    const WarningIcon = () => h(Icon, { size: 14, d: 'M12 3 2 21h20L12 3ZM12 9v5M12 17h.01' })
    const ErrorIcon = () => h(Icon, { size: 14 }, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'm9 9 6 6m0-6-6 6' }))

    function PanelIcon({ size }) {
      const s = typeof size === 'number' ? size : 16
      return h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: 'M12 3 3 7.5 12 12l9-4.5L12 3Z' }),
        h('path', { d: 'm3 12 9 4.5 9-4.5' }),
        h('path', { d: 'm3 16.5 9 4.5 9-4.5', opacity: 0.55 }))
    }

    // ---- small components ------------------------------------------------------

    function Switch({ checked, onChange, disabled, label, busy, title }) {
      return h('button', {
        type: 'button',
        role: 'switch',
        className: 'dcp-switch',
        'aria-checked': checked ? 'true' : 'false',
        'aria-label': label,
        title,
        'aria-busy': busy ? 'true' : undefined,
        disabled,
        onClick: () => onChange(!checked),
      })
    }

    function Callout({ tone, children }) {
      return h('div', { className: 'dcp-callout', 'data-tone': tone },
        h(tone === 'error' ? ErrorIcon : tone === 'warn' ? WarningIcon : InfoIcon), h('div', { className: 'dcp-callout-body' }, children))
    }

    function SearchBox({ value, onChange, placeholder }) {
      return h('label', { className: 'dcp-search' },
        h(SearchIcon),
        h('input', { className: 'dcp-input', type: 'search', placeholder, 'aria-label': placeholder, value, onChange: event => onChange(event.target.value) }))
    }

    const SECTION_PATHS = {
      skills: 'M12 3 3 7.5 12 12l9-4.5L12 3ZM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5',
      tools: 'm14 6 4 4M3 21l6-6M14 3a6 6 0 0 0-7 7l-4 4 7 7 4-4a6 6 0 0 0 7-7l-4 4-7-7 4-4Z',
      mcp: 'M5 5h14v5H5zM5 14h14v5H5zM8 7.5h.01M8 16.5h.01M12 10v4',
      connectors: 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M7 10h10v4a5 5 0 0 1-10 0v-4ZM12 19v2',
    }

    function StatTiles({ items }) {
      return h('div', { className: 'dcp-stats' }, items.map(item => h('div', {
        key: item.label, className: 'dcp-stat', 'data-tone': item.tone, title: item.hint,
      }, h('div', { className: 'dcp-stat-top' },
        h(Icon, { size: 16, d: SECTION_PATHS[item.icon] ?? 'M9 3 7 21M17 3l-2 18M3 9h18M3 15h18' }),
        h('span', { className: 'dcp-stat-value' }, item.value)),
      h('span', { className: 'dcp-stat-label' }, item.label, item.hint ? h('span', { className: 'dcp-stat-hint' }, ` · ${item.hint}`) : null))))
    }

    /** Arrow/Home/End keys move the current tab, and roving focus follows it. */
    function navigateTabs(event, keys, current, onChange) {
      const index = keys.indexOf(current)
      let next
      if (event.key === 'ArrowRight') next = (index + 1) % keys.length
      else if (event.key === 'ArrowLeft') next = (index + keys.length - 1) % keys.length
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = keys.length - 1
      else return
      event.preventDefault()
      onChange?.(keys[next])
      event.currentTarget.parentElement?.querySelectorAll('[role="tab"]:not(:disabled)')[next]?.focus()
    }

    const SECTIONS = ['skills', 'tools', 'mcp', 'connectors']
    function SectionTabs({ t, value = 'skills', onChange }) {
      return h('div', { className: 'dcp-sections', role: 'tablist', 'aria-label': t('title') },
        ...SECTIONS.map(key => h('button', {
          key, type: 'button', className: 'dcp-section', 'data-section': key, role: 'tab', 'aria-selected': value === key ? 'true' : 'false',
          tabIndex: value === key ? 0 : -1,
          onKeyDown: event => navigateTabs(event, SECTIONS, value, onChange),
          onClick: () => onChange?.(key),
        }, h(Icon, { size: 14, d: SECTION_PATHS[key] }), t(`section.${key}`))))
    }

    function Meter({ part, whole, label }) {
      return h('div', { className: 'dcp-meter', role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(percent(part, whole)), 'aria-label': label },
        h('span', { style: { width: `${percent(part, whole)}%` } }))
    }

    function SkillRows({ skills, t }) {
      return skills.map(skill => h('li', {
        key: skill.name,
        className: 'dcp-skill',
        title: skill.origin ? `${skill.description}\n\n${t('tip.source', { source: originText(skill.origin, t) })}` : skill.description,
      },
        h('span', { className: 'dcp-skill-name dcp-mono' }, skill.name),
        h('span', { className: 'dcp-skill-tokens' }, `~${formatTokens(skill.tokens)}`)))
    }

    // ---- helpers shared by the page and the composer chip -----------------------

    function useTranslate(props, bound) {
      return typeof props.t === 'function' ? props.t : bound
    }

    /** Section the page opens on next (set by the composer chip's links). */
    let pendingSection = null
    /** Pages listening for "open on this section" requests. */
    const sectionListeners = new Set()
    function pageOpener(ctx) {
      return section => {
        if (typeof section === 'string') {
          pendingSection = section
          for (const listener of sectionListeners) listener(section)
        }
        try { ctx.get('layout')?.selectPanel(PANEL_ID) } catch { /* page not registered */ }
      }
    }

    // ---- main page ----------------------------------------------------------------

    function cloneSets(sets) {
      return sets.filter(set => set.id !== UNGROUPED_ID).map(set => ({
        id: set.id,
        title: set.title ?? '',
        include: [...set.include],
        enabled: startsOn(set, sets),
      }))
    }

    function sameSets(a, b) {
      return JSON.stringify(a) === JSON.stringify(b)
    }

    function idValid(id, sets) {
      return SKILLSET_ID.test(id) && !RESERVED.includes(id) && sets.filter(set => set.id === id).length === 1
    }

    // ---- all skills (library) ---------------------------------------------------------

    function bySource(t) {
      return (x, y) => (KIND_ORDER.indexOf(x.origin?.kind) - KIND_ORDER.indexOf(y.origin?.kind))
        || originLabel(x.origin, t).localeCompare(originLabel(y.origin, t))
        || x.name.localeCompare(y.name)
    }

    /**
     * Sources column: every kind and entry with its count, label and side note.
     * Known folders are seeded first (that keeps their precedence rank and lets a
     * folder entry merge with its skills), then a folder that holds no skills is
     * dropped, exactly like the Tools column. Only one note is kept: the package
     * version. An empty or missing folder is already drawn in the tertiary colour
     * and the detail view says the rest.
     */
    function buildFacets(skills, roots, t, cwd) {
      const kinds = new Map(KIND_ORDER.map(kind => [kind, { kind, count: 0, entries: new Map() }]))
      const ensure = (kind, key, init) => {
        const bucket = kinds.get(kind) ?? kinds.get('other')
        let entry = bucket.entries.get(key)
        if (entry === undefined) {
          entry = { key, count: 0, ...init }
          bucket.entries.set(key, entry)
        }
        return entry
      }
      for (const root of roots ?? []) ensure(root.kind, root.key, { label: root.display, root })
      for (const skill of skills) {
        const origin = skill.origin ?? { kind: 'other', key: 'other:unknown', title: '?' }
        const kind = kinds.has(origin.kind) ? origin.kind : 'other'
        kinds.get(kind).count += 1
        const entry = ensure(kind, origin.key, { label: originLabel(origin, t) })
        entry.count += 1
        if (entry.origin === undefined) entry.origin = origin
      }
      const buckets = [...kinds.values()]
        .filter(bucket => bucket.entries.size > 0)
        .map(bucket => ({
          ...bucket,
          label: t(`kind.${bucket.kind}`),
          hint: t(`kind.${bucket.kind}.hint`, { cwd: cwd ?? '' }),
          entries: [...bucket.entries.values()].sort((a, b) => (b.count - a.count)
            || ((a.root?.rank ?? 99) - (b.root?.rank ?? 99))
            || String(a.label).localeCompare(String(b.label))),
        }))
      // Like the Tools column, only a source that holds something is listed: a
      // folder with no skills is where skills could go, not a source of anything.
      for (const bucket of buckets) {
        bucket.entries = bucket.entries.filter(entry => entry.count > 0).map(entry => ({
          ...entry,
          note: entry.origin?.package?.version ? `v${entry.origin.package.version}` : undefined,
          title: entry.root?.display ?? originTooltip(entry.origin, t),
        }))
      }
      return buckets.filter(bucket => bucket.entries.length > 0)
    }

    function copyText(text) {
      try {
        if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text)
      } catch { /* fall through */ }
      return Promise.reject(new Error('clipboard unavailable'))
    }

    function SkillDetail({ skill, t, ids, draft, editable, onToggle, data }) {
      const [copied, setCopied] = useState(false)
      const [body, setBody] = useState(null)
      const [showBody, setShowBody] = useState(false)
      const [error, setError] = useState(null)
      const origin = skill.origin ?? { kind: 'other' }
      const folder = FOLDER_KINDS.includes(origin.kind)

      // "Copied" reverts after a moment; the timer is cleared if the detail closes first.
      useEffect(() => {
        if (!copied) return undefined
        const timer = setTimeout(() => setCopied(false), 1500)
        return () => clearTimeout(timer)
      }, [copied])

      const toggleBody = () => {
        const next = !showBody
        setShowBody(next)
        if (next && body === null) {
          setError(null)
          call('skills/detail', { name: skill.name }).then(value => { setBody(value); setError(null) }, err => setError(err.message))
        }
      }

      const facts = []
      const fact = (key, label, ...value) => facts.push(h('dt', { key: `${key}:t` }, label), h('dd', { key: `${key}:d` }, ...value))
      fact('source', t('d.source'),
        h('span', { className: 'dcp-path' }, h(KindIcon, { kind: origin.kind }), h('strong', null, t(`kind.${origin.kind}`)), folder ? null : h('span', null, `· ${originLabel(origin, t)}`)),
        h('div', { className: 'dcp-faint' }, t(`kind.${origin.kind}.hint`, { cwd: data.cwd ?? '' })))
      if (origin.package !== undefined) {
        fact('package', t('d.package'),
          h('span', { className: 'dcp-mono' }, origin.package.version ? `${origin.package.name}@${origin.package.version}` : origin.package.name),
          origin.package.linked ? h('div', { className: 'dcp-faint' }, t('d.linked', { path: origin.package.linked })) : null)
      }
      if (folder) {
        fact('folder', t('d.folder'),
          h('span', { className: 'dcp-mono' }, origin.root ?? '—'),
          origin.linkedTo ? h('div', { className: 'dcp-faint' }, t('d.linkedTo', { path: origin.linkedTo })) : null,
          origin.sharedWith?.length > 0 ? h('div', { className: 'dcp-faint' }, t('d.shared', { apps: origin.sharedWith.join(', ') })) : null)
      }
      if (skill.path) {
        fact('file', t('d.file'), h('span', { className: 'dcp-path' },
          h('span', { className: 'dcp-mono' }, skill.path),
          h('button', {
            type: 'button', className: 'dcp-link',
            onClick: () => copyText(skill.path).then(() => setCopied(true), () => {}),
          }, copied ? t('d.copied') : t('d.copy'))))
      }
      fact('provider', t('d.provider'), h('span', { className: 'dcp-mono' }, `${skill.provider ?? '?'} · ${skill.source ?? '?'}`))
      if (data.layers && skill.layer) {
        fact('scope', t('d.scope'), skill.layer === 'profile' ? t('d.scope.profile') : t('d.scope.preset', { preset: data.agentPreset ?? 'default' }))
      }
      fact('use', t('d.use'), skill.model && skill.user ? t('d.use.both', { name: skill.name }) : skill.model ? t('d.use.model') : t('d.use.user', { name: skill.name }))
      if (skill.model) fact('catalog', t('col.size'), t('d.catalog', { tokens: formatTokens(skill.tokens) }))

      return h('div', { className: 'dcp-detail' },
        h('div', { className: 'dcp-detail-desc' }, skill.description),
        skill.whenToUse ? h('div', null, h('span', { className: 'dcp-label' }, `${t('d.whenToUse')}: `), skill.whenToUse) : null,
        skill.shadows ? h(Callout, { tone: 'warn' }, t('d.shadows', { source: originText(skill.shadows.origin, t) }), skill.shadows.path ? h('div', { className: 'dcp-mono' }, skill.shadows.path) : null) : null,
        h('dl', { className: 'dcp-facts' }, ...facts),
        h('div', { className: 'dcp-field' },
          h('div', { className: 'dcp-label' }, t('d.groups')),
          draft.length === 0 ? h('div', { className: 'dcp-faint' }, t('d.noGroups')) : h('div', { className: 'dcp-checks' }, draft.map(set => {
            const checked = ids.includes(set.id)
            const exact = set.include.includes(skill.name)
            const via = checked && !exact ? set.include.find(pattern => matchesPattern(skill.name, pattern)) : undefined
            return h('label', { key: set.id, className: 'dcp-checkrow', 'data-disabled': via !== undefined || !editable ? 'true' : 'false' },
              h('input', { type: 'checkbox', checked, disabled: via !== undefined || !editable, onChange: event => onToggle(skill.name, set.id, event.target.checked) }),
              h('span', null, groupTitle(set)),
              via !== undefined ? h('span', { className: 'dcp-faint dcp-mono' }, t('d.via', { pattern: via })) : null)
          }))),
        h('div', { className: 'dcp-field' },
          h('div', null, h('button', { type: 'button', className: 'dcp-btn', 'aria-expanded': showBody ? 'true' : 'false', onClick: toggleBody },
            h(Chevron, { 'data-open': showBody ? 'true' : 'false', className: 'dcp-icon dcp-chev' }), showBody ? t('d.hide') : t('d.show'))),
          showBody && error !== null ? h('div', { className: 'dcp-error' }, error) : null,
          showBody && body === null && error === null ? h('div', { className: 'dcp-faint' }, t('loading')) : null,
          showBody && body !== null ? h('div', { className: 'dcp-faint' },
            [t('d.loaded', { tokens: formatTokens(body.tokens) }), body.resources ? t('d.resources', { path: body.resources }) : null, body.truncated ? t('d.truncated', { chars: body.content.length }) : null].filter(Boolean).join(' · ')) : null,
          showBody && body !== null ? h('pre', { className: 'dcp-code dcp-mono' }, body.content) : null))
    }

    // Fold controls of the sources column, shared by both list views.
    const FoldIcon = () => h(Icon, { size: 14, d: 'm14 6-6 6 6 6' })
    const UnfoldIcon = () => h(Icon, { size: 14, d: 'm10 6 6 6-6 6' })

    /** Fold state plus the focus hand-off, so folding never drops the keyboard somewhere else. */
    function useSourcesColumn() {
      const [open, setOpen] = useState(true)
      const headRef = useRef(null)
      const openRef = useRef(null)
      const focusTarget = useRef(null)
      useEffect(() => {
        const target = focusTarget.current === 'open' ? openRef.current : focusTarget.current === 'head' ? headRef.current : null
        focusTarget.current = null
        try { target?.focus() } catch { /* not mounted */ }
      }, [open])
      return {
        open, openRef, headRef,
        fold: () => { focusTarget.current = 'open'; setOpen(false) },
        unfold: () => { focusTarget.current = 'head'; setOpen(true) },
      }
    }

    /** Folded source groups per section, kept while the page stays open. */
    const foldedGroups = { skills: new Set(), tools: new Set() }

    /** Fold state of the groups inside the column: one Set per section, with a re-render tick. */
    function useFoldedGroups(section) {
      const [, setTick] = useState(0)
      const folded = foldedGroups[section] ?? (foldedGroups[section] = new Set())
      return {
        folded: kind => folded.has(kind),
        toggle: kind => {
          if (folded.has(kind)) folded.delete(kind)
          else folded.add(kind)
          setTick(n => n + 1)
        },
      }
    }

    /**
     * One source group in the column: clicking the row folds its entries away.
     * A group holding the current entry stays open.
     */
    function facetGroup({ t, kind, label, title, count, current, entries, folded, onFold }) {
      const id = `dcp-src-${kind}`
      const foldable = entries.length > 0
      const active = current === `kind:${kind}` || entries.some(entry => entry.key === current)
      const hidden = foldable && folded && !active
      return [
        h('button', {
          key: `row:${kind}`, type: 'button', className: 'dcp-facet dcp-facet-kind', 'data-kind': kind, onClick: foldable ? onFold : undefined,
          'aria-expanded': foldable ? (hidden ? 'false' : 'true') : undefined, 'aria-controls': foldable ? id : undefined,
          title: foldable ? t(hidden ? 'lib.groupOpen' : 'lib.groupFold', { label }) : title,
        }, foldable ? h(Chevron, { size: 12, className: 'dcp-icon dcp-chev', 'data-open': hidden ? 'false' : 'true' }) : h('span', { className: 'dcp-chev-gap' }), h(KindIcon, { kind }), h('span', { className: 'dcp-facet-label' }, label), h('span', { className: 'dcp-facet-n' }, count)),
        h('div', { key: `entries:${kind}`, className: 'dcp-fold', 'data-kind': kind, 'data-open': hidden ? 'false' : 'true' },
          h('div', { id, className: 'dcp-facet-entries' }, ...entries)),
      ]
    }

    /** The column's own header: label plus the button that folds it away. */
    function SourcesHead({ t, onFold, buttonRef }) {
      return h('div', { className: 'dcp-facets-head' },
        h('span', { className: 'dcp-nav-label' }, t('lib.sources')),
        h('button', {
          ref: buttonRef, type: 'button', className: 'dcp-facets-fold', 'aria-expanded': 'true', 'aria-controls': 'dcp-sources',
          title: t('lib.sources.hide'), 'aria-label': t('lib.sources.hide'), onClick: onFold,
        }, h(FoldIcon)))
    }

    /** The button that brings the column back; it sits in the toolbar while folded. */
    function SourcesOpen({ t, onUnfold, buttonRef }) {
      return h('button', {
        ref: buttonRef, type: 'button', className: 'dcp-facets-open', 'aria-expanded': 'false',
        title: t('lib.sources.show'), onClick: onUnfold,
      }, h(UnfoldIcon), h('span', null, t('lib.sources')))
    }

    /** One source entry in the column: label, count and an optional side note. */
    function sourceEntry({ key, label, count, note, title, current, onPick, empty, kind }) {
      return h('button', {
        key,
        type: 'button',
        className: 'dcp-facet',
        'data-kind': kind,
        'aria-current': current === key ? 'true' : 'false',
        ...(empty ? { 'data-empty': count === 0 ? 'true' : 'false' } : {}),
        title,
        onClick: () => onPick(key),
      },
      h('span', { className: 'dcp-facet-main' },
        h('span', { className: 'dcp-facet-label' }, label),
        note ? h('span', { className: 'dcp-facet-note' }, note) : null),
      h('span', { className: 'dcp-facet-n' }, count))
    }

    /**
     * The source column shared by Library and Tools: the fold control, the "all
     * sources" entry, and one kind group per source kind. Each facet builder
     * supplies its kinds' labels and hints and its entries' notes and tooltips.
     */
    function SourcesColumn({ t, facets, current, onPick, folds, onFold, headRef, allCount, allNote, empty }) {
      const entry = (key, label, count, note, title, kind) => sourceEntry({ key, label, count, note, title, current, onPick, empty, kind })
      return h('nav', { className: 'dcp-facets', id: 'dcp-sources', 'aria-label': t('lib.sources') },
        h(SourcesHead, { t, onFold, buttonRef: headRef }),
        entry('all', t('lib.allSources'), allCount, allNote),
        ...facets.flatMap(bucket => facetGroup({
          t,
          kind: bucket.kind,
          label: bucket.label,
          title: bucket.hint,
          count: bucket.count,
          current,
          folded: folds.folded(bucket.kind),
          onFold: () => folds.toggle(bucket.kind),
          entries: bucket.entries.map(item => entry(item.key, item.label, item.count, item.note, item.title, bucket.kind)),
        })))
    }

    /** The same sources as the column, folded into a select on narrow layouts. */
    function SourcesSelect({ t, facets, value, onChange, allCount }) {
      return h('select', {
        className: 'dcp-select dcp-facets-select', 'aria-label': t('lib.sources'), value,
        onChange: event => onChange(event.target.value),
      },
      h('option', { value: 'all' }, `${t('lib.allSources')} (${allCount})`),
      ...facets.flatMap(bucket => [
        h('option', { key: `kind:${bucket.kind}`, value: `kind:${bucket.kind}` }, `${bucket.label} (${bucket.count})`),
        ...bucket.entries.map(entry => h('option', { key: entry.key, value: entry.key }, `\u00a0\u00a0\u00a0${entry.label} (${entry.count})`)),
      ]))
    }

    function SkillLibrary({ t, data, draft, editable, onDraft, onNotice }) {
      const [query, setQuery] = useState('')
      const [facet, setFacet] = useState('all')
      const [group, setGroup] = useState('any')
      const [sort, setSort] = useState('name')
      const [openName, setOpenName] = useState(null)
      const [limit, setLimit] = useState(200)
      const sources = useSourcesColumn()
      const folds = useFoldedGroups('skills')

      const all = useMemo(() => [...(data.skills ?? [])].sort((x, y) => x.name.localeCompare(y.name)), [data])
      const memberOf = useMemo(() => new Map(all.map(skill => [skill.name, skillsetsOf(skill.name, draft)])), [all, draft])
      const facets = useMemo(() => buildFacets(all, data.roots, t, data.cwd), [all, data, t])

      const shown = useMemo(() => {
        const needle = query.trim().toLowerCase()
        const list = all.filter(skill => {
          if (facet.startsWith('kind:')) { if ((skill.origin?.kind ?? 'other') !== facet.slice(5)) return false }
          else if (facet !== 'all' && skill.origin?.key !== facet) return false
          const ids = memberOf.get(skill.name) ?? []
          if (group === UNGROUPED_ID && ids.length > 0) return false
          if (group !== 'any' && group !== UNGROUPED_ID && !ids.includes(group)) return false
          return needle === '' || skill.name.toLowerCase().includes(needle) || skill.description.toLowerCase().includes(needle)
        })
        if (sort === 'source') list.sort(bySource(t))
        else if (sort === 'tokens') list.sort((x, y) => (y.tokens - x.tokens) || x.name.localeCompare(y.name))
        return list
      }, [all, facet, group, query, sort, memberOf, t])
      const shownTokens = shown.reduce((sum, skill) => sum + (skill.model ? skill.tokens : 0), 0)

      const toggle = (name, id, on) => {
        onNotice(null)
        onDraft(sets => sets.map(set => {
          if (set.id !== id) return set
          if (on) return set.include.some(pattern => matchesPattern(name, pattern)) ? set : { ...set, include: [...set.include, name] }
          return { ...set, include: set.include.filter(pattern => pattern !== name) }
        }))
      }
      const addShown = id => {
        const target = draft.find(set => set.id === id)
        if (target === undefined) return
        const names = shown.filter(skill => !(memberOf.get(skill.name) ?? []).includes(id)).map(skill => skill.name)
        if (names.length === 0) return
        onDraft(sets => sets.map(set => (set.id === id ? { ...set, include: [...set.include, ...names] } : set)))
        onNotice({ tone: 'ok', text: t('lib.bulk.done', { count: names.length, group: groupTitle(target) }) })
      }

      if (all.length === 0 && (data.roots ?? []).length === 0) return h(Callout, null, t('lib.noAgent'))

      const pickFacet = key => { setFacet(key); setOpenName(null); setLimit(200) }
      const column = h(SourcesColumn, {
        t, facets, current: facet, onPick: pickFacet, folds, onFold: sources.fold, headRef: sources.headRef,
        allCount: all.length, empty: true,
      })
      const activeKind = facet.startsWith('kind:') ? facet.slice(5) : facet === 'all' ? null : facets.find(bucket => bucket.entries.some(entry => entry.key === facet))?.kind
      const tools = h('div', { className: 'dcp-lib-tools' },
        sources.open ? null : h(SourcesOpen, { t, onUnfold: sources.unfold, buttonRef: sources.openRef }),
        h(SourcesSelect, { t, facets, value: facet, onChange: pickFacet, allCount: all.length }),
        h(SearchBox, { value: query, onChange: value => { setQuery(value); setLimit(200) }, placeholder: t('lib.search') }),
        h('select', { className: 'dcp-select', 'aria-label': t('col.groups'), value: group, onChange: event => setGroup(event.target.value) },
          h('option', { value: 'any' }, t('lib.group.any')),
          h('option', { value: UNGROUPED_ID }, t('group.ungrouped')),
          ...draft.map(set => h('option', { key: set.id, value: set.id }, groupTitle(set))),
        ),
        h('select', { className: 'dcp-select', 'aria-label': t('lib.sort'), value: sort, onChange: event => setSort(event.target.value) },
          ['name', 'source', 'tokens'].map(key => h('option', { key, value: key }, `${t('lib.sort')}: ${t(`lib.sort.${key}`)}`))),
        editable && draft.length > 0 && shown.length > 0 && shown.length < all.length ? h('select', {
          className: 'dcp-select', 'aria-label': t('lib.bulk', { count: shown.length }), value: '',
          onChange: event => { addShown(event.target.value); event.target.value = '' },
        }, h('option', { value: '' }, t('lib.bulk', { count: shown.length })), ...draft.map(set => h('option', { key: set.id, value: set.id }, groupTitle(set)))) : null)

      const rows = shown.slice(0, limit).map(skill => {
        const ids = memberOf.get(skill.name) ?? []
        const open = openName === skill.name
        const tags = []
        if (!skill.model) tags.push(h('span', { key: 'u', className: 'dcp-tag' }, t('tag.userOnly')))
        else if (!skill.user) tags.push(h('span', { key: 'm', className: 'dcp-tag' }, t('tag.modelOnly')))
        if (skill.shadows) tags.push(h('span', { key: 's', className: 'dcp-tag' }, t('tag.wins')))
        return h('div', { key: skill.name, className: 'dcp-lib-item', role: 'listitem', 'data-open': open ? 'true' : 'false' },
          h('button', { type: 'button', className: 'dcp-lib-row', 'aria-expanded': open ? 'true' : 'false', onClick: () => setOpenName(open ? null : skill.name) },
            h('span', { className: 'dcp-lib-name' },
              h('span', { className: 'dcp-lib-title' }, h(Chevron, { className: 'dcp-icon dcp-chev', 'data-open': open ? 'true' : 'false' }), h('span', { className: 'dcp-mono dcp-item-name', title: skill.name }, skill.name), ...tags),
              h('span', { className: 'dcp-lib-desc' }, skill.description)),
            h('span', { className: 'dcp-lib-src', title: originText(skill.origin, t) }, h(KindIcon, { kind: skill.origin?.kind ?? 'other' }), h('span', null, originLabel(skill.origin, t))),
            h('span', { className: 'dcp-lib-groups' }, ids.length === 0
              ? h('span', { className: 'dcp-tag' }, t('group.ungrouped'))
              : ids.map(id => h('span', { key: id, className: 'dcp-tag dcp-group-tag' }, groupTitle(draft.find(set => set.id === id) ?? { id })))),
            h('span', { className: 'dcp-lib-size' }, skill.model ? `~${formatTokens(skill.tokens)}` : '—')),
          open ? h(SkillDetail, { skill, t, ids, draft, editable, onToggle: toggle, data }) : null)
      })

      const main = h('div', { className: 'dcp-lib-main' },
        tools,
        h('div', { className: 'dcp-lib-scroll' },
          h('div', { className: 'dcp-lib-meta' },
            h('span', { className: 'dcp-muted' }, t('lib.count', { shown: shown.length, total: all.length, tokens: formatTokens(shownTokens) })),
            activeKind ? h('span', { className: 'dcp-faint' }, t(`kind.${activeKind}.hint`, { cwd: data.cwd ?? '' })) : (data.cwd ? h('span', { className: 'dcp-faint' }, t('lib.workspace', { cwd: data.cwd })) : null)),
          shown.length === 0
            ? h('div', { className: 'dcp-empty dcp-muted' }, t('lib.empty'))
            : h('div', { className: 'dcp-lib-list', role: 'list' },
              h('div', { className: 'dcp-lib-cols', 'aria-hidden': true },
                h('span', null, t('col.skill')), h('span', null, t('col.source')), h('span', null, t('col.groups')), h('span', { style: { textAlign: 'right' } }, t('col.size'))),
              ...rows,
              shown.length > limit ? h('button', { key: '__more', type: 'button', className: 'dcp-more', onClick: () => setLimit(Infinity) }, t('showAll', { count: shown.length })) : null)))

      return h('div', { className: 'dcp-lib', 'data-sources': sources.open ? 'open' : 'closed' }, column, main)
    }

    // ---- tools + MCP (read-only) ---------------------------------------------------------

    const TOOL_KINDS = ['builtin', 'plugin', 'mcp', 'other']
    const LAYERS = ['profile', 'preset', 'agent']

    function toolOriginLabel(origin, t) {
      if (origin === undefined || origin === null) return ''
      if (origin.kind === 'mcp') return origin.server ?? pickTitle(origin.title, t)
      return pluginName(origin) ?? pickTitle(origin.title, t)
    }
    function toolOriginText(origin, t) {
      if (origin === undefined || origin === null) return ''
      return [t(`tkind.${origin.kind}`), toolOriginLabel(origin, t), originTitle(origin, t)].filter(Boolean).join(' · ')
    }
    function shortId(id) {
      return typeof id === 'string' && id.length > 14 ? `${id.replace(/^session-/u, '').slice(0, 8)}…` : String(id ?? '')
    }

    /** POST a route once per change of `deps`; returns { data, error, reload, loading }. */
    function useRoute(route, body, deps, enabled = true) {
      const [data, setData] = useState(null)
      const [error, setError] = useState(null)
      const [loading, setLoading] = useState(false)
      const [tick, setTick] = useState(0)
      useEffect(() => {
        if (!enabled) return undefined
        let live = true
        setLoading(true)
        call(route, body).then(value => { if (live) { setData(value); setError(null) } }, err => { if (live) setError(err.message) })
          .finally(() => { if (live) setLoading(false) })
        return () => { live = false }
      // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [...deps, tick, enabled])
      return { data, error, loading, reload: () => setTick(n => n + 1) }
    }

    /** Totals by source kind, for the stacked bar and its legend. */
    function kindTotals(tools) {
      const totals = new Map(TOOL_KINDS.map(kind => [kind, { kind, count: 0, tokens: 0 }]))
      for (const tool of tools) {
        const bucket = totals.get(tool.origin?.kind) ?? totals.get('other')
        bucket.count += 1
        bucket.tokens += tool.tokens
      }
      return [...totals.values()].filter(bucket => bucket.count > 0)
    }

    function StackBar({ parts, t }) {
      const whole = parts.reduce((sum, part) => sum + part.tokens, 0)
      return h('div', { className: 'dcp-stackwrap' },
        h('div', { className: 'dcp-stack', role: 'img', 'aria-label': parts.map(part => `${t(`tkind.${part.kind}`)} ~${formatTokens(part.tokens)}`).join(', ') },
          parts.map(part => h('span', { key: part.kind, 'data-kind': part.kind, style: { width: `${percent(part.tokens, whole)}%` }, title: `${t(`tkind.${part.kind}`)} · ${part.count} · ~${formatTokens(part.tokens)}` }))),
        h('div', { className: 'dcp-legend' }, parts.map(part => h('span', { key: part.kind, className: 'dcp-legend-item' },
          h('i', { 'data-kind': part.kind, 'aria-hidden': true }),
          h('span', null, t(`tkind.${part.kind}`)),
          h('span', { className: 'dcp-faint' }, `${part.count} · ~${formatTokens(part.tokens)}`)))))
    }

    function ToolsSummary({ data, t }) {
      return h('section', { className: 'dcp-budget', 'aria-label': t('section.tools') },
        h(StatTiles, { items: [
          { label: t('metric.tools'), value: data.total.count, icon: 'tools', tone: 'accent' },
          { label: t('metric.tokens'), value: `~${formatTokens(data.total.tokens)}`, tone: 'off', hint: t('metric.tokens.hint') },
          { label: t('metric.sent'), value: data.sent?.count ?? '—', tone: 'off', hint: data.sent ? t('budget.tokens', { tokens: formatTokens(data.sent.tokens) }) : t('metric.noRequest') },
        ] }),
        h(StackBar, { parts: kindTotals(data.tools), t }))
    }

    function buildToolFacets(tools, t) {
      const kinds = new Map(TOOL_KINDS.map(kind => [kind, { kind, count: 0, tokens: 0, entries: new Map() }]))
      for (const tool of tools) {
        const origin = tool.origin ?? { kind: 'other', key: 'other:unknown' }
        const bucket = kinds.get(origin.kind) ?? kinds.get('other')
        bucket.count += 1
        bucket.tokens += tool.tokens
        let entry = bucket.entries.get(origin.key)
        if (entry === undefined) {
          entry = { key: origin.key, label: toolOriginLabel(origin, t), origin, count: 0, tokens: 0, tools: [] }
          bucket.entries.set(origin.key, entry)
        }
        entry.count += 1
        entry.tokens += tool.tokens
        entry.tools.push(tool)
      }
      return [...kinds.values()].filter(bucket => bucket.count > 0).map(bucket => ({
        ...bucket,
        label: t(`tkind.${bucket.kind}`),
        hint: t(`tkind.${bucket.kind}.hint`),
        entries: [...bucket.entries.values()]
          .sort((a, b) => (b.tokens - a.tokens) || a.label.localeCompare(b.label))
          .map(entry => ({
            ...entry,
            note: `~${formatTokens(entry.tokens)}${bucket.kind === 'plugin' && entry.origin?.package?.version ? ` · v${entry.origin.package.version}` : ''}`,
            title: originTooltip(entry.origin, t),
          })),
      }))
    }

    function LayerText({ tool, data, t }) {
      return tool.layer === 'preset' && data.agentPreset ? t('layer.presetNamed', { preset: data.agentPreset }) : t(`layer.${tool.layer}`)
    }

    function ToolTags({ tool, t }) {
      const tags = []
      if (tool.hidden) tags.push(h('span', { key: 'h', className: 'dcp-tag' }, t('tag.hidden')))
      else if (tool.sent === false) tags.push(h('span', { key: 'n', className: 'dcp-tag' }, t('tag.notSent')))
      if (tool.shadows) tags.push(h('span', { key: 's', className: 'dcp-tag' }, t('tag.replaces')))
      return tags
    }

    function ParamTable({ rows, t }) {
      if (rows.length === 0) return h('div', { className: 'dcp-faint' }, t('td.noParams'))
      return h('div', { className: 'dcp-params', role: 'table', 'aria-label': t('td.params') }, rows.map(row => h('div', { key: row.name, className: 'dcp-param', role: 'row' },
        h('div', { className: 'dcp-param-head', role: 'cell' },
          h('span', { className: 'dcp-mono dcp-param-name' }, row.name),
          h('span', { className: 'dcp-mono dcp-param-type' }, row.type),
          h('span', { className: 'dcp-tag' }, row.required ? t('td.required') : t('td.optional')),
          row.default !== undefined ? h('span', { className: 'dcp-faint dcp-mono' }, t('td.default', { value: row.default })) : null,
          row.nested ? h('span', { className: 'dcp-faint' }, t('td.nested')) : null),
        row.description ? h('div', { className: 'dcp-param-desc', role: 'cell' }, row.description) : null)))
    }

    function ToolDetail({ tool, t, data, sessionId }) {
      const [detail, setDetail] = useState(null)
      const [error, setError] = useState(null)
      const [schema, setSchema] = useState(false)
      useEffect(() => {
        let live = true
        call('tools/detail', { sessionId, name: tool.name }).then(value => { if (live) { setDetail(value); setError(null) } }, err => { if (live) setError(err.message) })
        return () => { live = false }
      }, [tool.name, sessionId])
      const origin = tool.origin ?? { kind: 'other' }
      const facts = []
      const fact = (key, label, ...value) => facts.push(h('dt', { key: `${key}:t` }, label), h('dd', { key: `${key}:d` }, ...value))
      fact('source', t('d.source'),
        h('span', { className: 'dcp-path' }, h(KindIcon, { kind: origin.kind }), h('strong', null, t(`tkind.${origin.kind}`)), h('span', null, `· ${toolOriginLabel(origin, t)}`)),
        h('div', { className: 'dcp-faint' }, t(`tkind.${origin.kind}.hint`)))
      if (origin.package !== undefined) {
        fact('package', t('td.package'),
          h('span', { className: 'dcp-mono' }, origin.package.version ? `${origin.package.name}@${origin.package.version}` : origin.package.name),
          origin.package.linked ? h('div', { className: 'dcp-faint' }, t('d.linked', { path: origin.package.linked })) : null)
      }
      if (origin.kind === 'mcp') {
        fact('server', t('td.server'), h('span', { className: 'dcp-mono' }, origin.server))
        if (origin.raw) fact('raw', t('td.raw'), h('span', { className: 'dcp-mono' }, origin.raw))
      }
      fact('layer', t('td.layer'), h(LayerText, { tool, data, t }),
        h('div', { className: 'dcp-faint' }, t(`layer.${tool.layer}.hint`, { preset: data.agentPreset ?? 'default' })),
        tool.shadows ? h('div', { className: 'dcp-faint' }, t('td.replaces')) : null)
      if (!tool.hidden && tool.sent !== undefined) fact('sent', t('td.lastRequest'), tool.sent ? t('td.sent') : t('td.notSent'))
      fact('size', t('td.size'), detail === null
        ? `~${formatTokens(tool.tokens)}`
        : t('td.sizeValue', { tokens: formatTokens(detail.tokens), desc: formatTokens(detail.descriptionTokens) }))
      if (detail?.timeoutMs) fact('timeout', t('td.timeout'), `${Math.round(detail.timeoutMs / 1000)} s`)
      if (detail?.parallel) fact('parallel', t('td.parallel'), t('td.parallel.yes'))

      return h('div', { className: 'dcp-detail' },
        tool.hidden ? h(Callout, { tone: 'warn' }, t('tools.hiddenNote')) : null,
        error !== null ? h('div', { className: 'dcp-error' }, error) : null,
        detail === null && error === null ? h('div', { className: 'dcp-faint' }, t('loading')) : null,
        detail !== null ? h('div', { className: 'dcp-detail-desc dcp-prose' }, detail.description, detail.truncated ? h('span', { className: 'dcp-faint' }, ` ${t('td.truncated')}`) : null) : null,
        h('dl', { className: 'dcp-facts' }, ...facts),
        detail !== null ? h('div', { className: 'dcp-field' },
          h('div', { className: 'dcp-label' }, `${t('td.params')} (${detail.parameters.length})`),
          h(ParamTable, { rows: detail.parameters, t }),
          detail.schema ? h('div', null, h('button', { type: 'button', className: 'dcp-btn', 'aria-expanded': schema ? 'true' : 'false', onClick: () => setSchema(value => !value) },
            h(Chevron, { 'data-open': schema ? 'true' : 'false', className: 'dcp-icon dcp-chev' }), schema ? t('td.hideSchema') : t('td.schema'))) : null,
          schema ? h('pre', { className: 'dcp-code dcp-mono' }, detail.schema, detail.schemaTruncated ? `\n… ${t('td.truncated')}` : '') : null) : null)
    }

    function ToolRow({ tool, t, data, open, onOpen, sessionId }) {
      return h('div', { className: 'dcp-lib-item', role: 'listitem', 'data-open': open ? 'true' : 'false', 'data-dim': tool.hidden ? 'true' : 'false' },
        h('button', { type: 'button', className: 'dcp-lib-row dcp-tool-row', 'aria-expanded': open ? 'true' : 'false', onClick: onOpen },
          h('span', { className: 'dcp-lib-name' },
            h('span', { className: 'dcp-lib-title' }, h(Chevron, { className: 'dcp-icon dcp-chev', 'data-open': open ? 'true' : 'false' }), h('span', { className: 'dcp-mono dcp-item-name', title: tool.name }, tool.name), ...ToolTags({ tool, t })),
            h('span', { className: 'dcp-lib-desc' }, tool.description)),
          h('span', { className: 'dcp-lib-src', title: toolOriginText(tool.origin, t) }, h(KindIcon, { kind: tool.origin?.kind ?? 'other' }), h('span', null, toolOriginLabel(tool.origin, t))),
          h('span', { className: 'dcp-lib-src', title: t(`layer.${tool.layer}.hint`, { preset: data.agentPreset ?? 'default' }) }, h('span', null, h(LayerText, { tool, data, t }))),
          h('span', { className: 'dcp-lib-size' }, `~${formatTokens(tool.tokens)}`)),
        open ? h(ToolDetail, { tool, t, data, sessionId }) : null)
    }

    function ToolLibrary({ t, data, sessionId }) {
      const [query, setQuery] = useState('')
      const [facet, setFacet] = useState('all')
      const [layer, setLayer] = useState('any')
      const [sort, setSort] = useState('source')
      const [openName, setOpenName] = useState(null)
      const facets = useMemo(() => buildToolFacets(data.tools, t), [data, t])

      const filter = useCallback(list => {
        const needle = query.trim().toLowerCase()
        const out = list.filter(tool => {
          if (facet.startsWith('kind:')) { if ((tool.origin?.kind ?? 'other') !== facet.slice(5)) return false }
          else if (facet !== 'all' && tool.origin?.key !== facet) return false
          if (layer !== 'any' && tool.layer !== layer) return false
          return needle === '' || tool.name.toLowerCase().includes(needle) || tool.description.toLowerCase().includes(needle)
        })
        if (sort === 'name') out.sort((x, y) => x.name.localeCompare(y.name))
        else if (sort === 'tokens') out.sort((x, y) => (y.tokens - x.tokens) || x.name.localeCompare(y.name))
        else {
          out.sort((x, y) => (TOOL_KINDS.indexOf(x.origin?.kind) - TOOL_KINDS.indexOf(y.origin?.kind))
            || toolOriginLabel(x.origin, t).localeCompare(toolOriginLabel(y.origin, t)) || x.name.localeCompare(y.name))
        }
        return out
      }, [query, facet, layer, sort, t])
      const shown = useMemo(() => filter(data.tools), [filter, data])
      const hiddenShown = useMemo(() => filter(data.hidden ?? []), [filter, data])
      const shownTokens = shown.reduce((sum, tool) => sum + tool.tokens, 0)
      const sources = useSourcesColumn()
      const folds = useFoldedGroups('tools')
      const pick = key => { setFacet(key); setOpenName(null) }

      const column = h(SourcesColumn, {
        t, facets, current: facet, onPick: pick, folds, onFold: sources.fold, headRef: sources.headRef,
        allCount: data.tools.length, allNote: `~${formatTokens(data.total.tokens)}`,
      })

      const bar = h('div', { className: 'dcp-lib-tools' },
        sources.open ? null : h(SourcesOpen, { t, onUnfold: sources.unfold, buttonRef: sources.openRef }),
        h(SourcesSelect, { t, facets, value: facet, onChange: pick, allCount: data.tools.length }),
        h(SearchBox, { value: query, onChange: setQuery, placeholder: t('tools.search') }),
        data.layers ? h('select', { className: 'dcp-select', 'aria-label': t('col.layer'), value: layer, onChange: event => setLayer(event.target.value) },
          h('option', { value: 'any' }, t('tools.layer.any')),
          ...LAYERS.filter(key => data.tools.some(tool => tool.layer === key)).map(key => h('option', { key, value: key }, t(`layer.${key}`)))) : null,
        h('select', { className: 'dcp-select', 'aria-label': t('lib.sort'), value: sort, onChange: event => setSort(event.target.value) },
          ['source', 'name', 'tokens'].map(key => h('option', { key, value: key }, `${t('lib.sort')}: ${key === 'tokens' ? t('col.size') : t(`lib.sort.${key}`)}`))))

      const list = items => h('div', { className: 'dcp-lib-list', role: 'list' },
        h('div', { className: 'dcp-lib-cols dcp-tool-row', 'aria-hidden': true },
          h('span', null, t('col.tool')), h('span', null, t('col.source')), h('span', null, t('col.layer')), h('span', { style: { textAlign: 'right' } }, t('col.size'))),
        ...items.map(tool => h(ToolRow, { key: tool.name, tool, t, data, sessionId, open: openName === tool.name, onOpen: () => setOpenName(openName === tool.name ? null : tool.name) })))

      const main = h('div', { className: 'dcp-lib-main' },
        bar,
        h('div', { className: 'dcp-lib-scroll' },
          h('div', { className: 'dcp-lib-meta' },
            h('span', { className: 'dcp-muted' }, t('tools.count', { shown: shown.length, total: data.tools.length, tokens: formatTokens(shownTokens) })),
            data.sessionId ? h('span', { className: 'dcp-faint' }, t('tools.viewing', { id: shortId(data.sessionId), preset: data.agentPreset ?? 'default' })) : null),
          shown.length === 0 ? h('div', { className: 'dcp-empty dcp-muted' }, t('tools.empty')) : list(shown),
          hiddenShown.length > 0 ? h('div', { className: 'dcp-field' },
            h('div', { className: 'dcp-label' }, t('tools.hiddenHead', { count: hiddenShown.length })),
            h('div', { className: 'dcp-faint' }, t('tools.hiddenNote')),
            list(hiddenShown)) : null))
      return h('div', { className: 'dcp-lib', 'data-sources': sources.open ? 'open' : 'closed' }, column, main)
    }

    function statusTone(state) {
      if (state === 'connected') return 'ok'
      if (state === 'connecting' || state === 'reconnecting') return 'accent'
      if (state === 'waiting-credentials') return 'warn'
      if (state === 'failed') return 'error'
      return 'off'
    }

    const MCP_TRANSITIONAL = new Set(['connecting', 'reconnecting'])

    /** A catalog belongs to the connection that listed it; a reconnect invalidates it. */
    function catalogOf(catalogs, server) {
      const entry = catalogs[server.name]
      return entry !== undefined && entry.connectedAt === server.status?.connectedAt ? entry : undefined
    }

    function mcpRawName(tool) {
      return tool.raw ?? tool.name
    }

    /** DSH injects a loader for an on-demand server; an eager server's own load_tools is just a tool. */
    function mcpModeOf(server) {
      if (server.toolLoading === 'on-demand' || server.toolLoading === 'eager') return server.toolLoading
      if (server.tools.some(tool => mcpRawName(tool) === 'load_tools' && tool.name === `mcp__${server.name}__load_tools`)) return 'on-demand'
      return Number(server.status?.toolCount) > server.tools.length ? 'on-demand' : 'eager'
    }

    /** One server's tools as the card groups them: the on-demand loader is injected, not one of the server's own loaded tools. */
    function mcpToolsOf(server) {
      const mode = mcpModeOf(server)
      const injected = server.tools.filter(tool => !tool.hidden)
      const hidden = server.tools.filter(tool => tool.hidden)
      const loader = mode === 'on-demand' ? injected.find(tool => mcpRawName(tool) === 'load_tools' && tool.name === `mcp__${server.name}__load_tools`) : undefined
      return { mode, injected, hidden, loader, loaded: injected.filter(tool => tool !== loader) }
    }

    function McpServerCard({ server, t, open, onToggle, busy, failure, notice, loginUrl, onAction, catalog, catalogBusy }) {
      // While a connect or turn-on is in flight, show it as connecting rather than the stale state.
      const status = busy === 'restart' || busy === 'enable' ? { state: 'connecting' } : server.status ?? { state: 'unknown' }
      const control = server.control ?? { enabled: true, toggle: false, connect: false }
      const { mode, injected, hidden, loader, loaded } = mcpToolsOf(server)
      const loadedRaw = new Set(loaded.map(mcpRawName))
      const hiddenRaw = new Set(hidden.map(mcpRawName))
      const catalogNames = catalog?.names ?? []
      const serverCatalogNames = mode === 'on-demand' ? catalogNames.filter(raw => raw !== 'load_tools') : []
      const containedRaw = new Set([...loadedRaw, ...hiddenRaw, ...serverCatalogNames])
      const containedCount = Math.max(containedRaw.size, Number(status.toolCount) || 0)
      const toLoad = [...containedRaw].filter(raw => !loadedRaw.has(raw) && !hiddenRaw.has(raw))
      const toLoadCount = mode === 'on-demand' ? Math.max(toLoad.length, containedCount - loaded.length - hidden.length) : 0
      const statusText = [t(`mcp.s.${status.state}`) || status.state]
      if (status.state === 'reconnecting' && typeof status.attempt === 'number') statusText.push(t('mcp.attempt', { attempt: status.attempt, max: status.maxAttempts ?? '?' }))
      const reason = status.reason ? t(`mcp.reason.${status.reason}`) : ''

      // Restart stays beside Login and the switch, not buried in the expanded body.
      const canConnect = control.connect && busy === undefined
      const connectButton = (extra) => h('button', {
        type: 'button', className: `dcp-btn${extra ?? ''}`, disabled: !canConnect || server.auth?.phase === 'pending', onClick: () => onAction(server.name, 'restart'),
      }, t('mcp.restart'))
      const toolItem = item => h('li', { key: item.key, className: 'dcp-mcp-tool' },
        h('div', { className: 'dcp-mcp-tool-head' },
          h('span', { className: 'dcp-mcp-tool-name dcp-mono', title: item.raw }, item.raw),
          h('span', { className: 'dcp-tag' }, item.tag),
          item.tokens === undefined ? null : h('span', { className: 'dcp-mcp-tool-tokens' }, `~${formatTokens(item.tokens)}`)),
        item.description ? h('p', { className: 'dcp-mcp-tool-desc' }, item.description) : null)
      const rows = [
        ...injected.map(tool => ({
          key: tool.name,
          raw: mcpRawName(tool),
          tag: mode === 'on-demand' && tool !== loader ? t('mcp.tag.onDemand') : t('mcp.tag.inContext'),
          description: tool === loader ? undefined : tool.description,
          tokens: tool.tokens,
        })),
        ...toLoad.map(raw => ({ key: `load:${raw}`, raw, tag: t('mcp.tag.onDemand') })),
        ...hidden.map(tool => ({ key: tool.name, raw: mcpRawName(tool), tag: t('mcp.tag.restricted'), description: tool.description, tokens: tool.tokens })),
      ]
      const showTools = rows.length > 0 || toLoadCount > 0 || catalogBusy || Boolean(catalog?.error)
      const authNote = server.auth?.note && server.auth.note !== 'no-editor' ? server.auth.note : undefined
      const controlNote = control.note && control.note !== 'plugin' ? control.note : undefined
      const switchTitle = !control.toggle && controlNote ? t(`mcp.note.${controlNote}`) : undefined
      const showBody = showTools
        || (control.enabled && Boolean(reason || status.lastError))
        || /401|invalid_token|unauthori[sz]ed|authorization/iu.test(status.lastError ?? '')
        || Boolean(authNote) || status.state === 'waiting-credentials' || Boolean(status.derived) || Boolean(controlNote)

      return h('div', { className: 'dcp-group dcp-mcp', 'data-tone': statusTone(status.state), 'data-active': status.state === 'connected' ? 'true' : 'false', 'data-off': control.enabled ? 'false' : 'true' },
        h('div', { className: 'dcp-group-row' },
          h('button', { type: 'button', className: 'dcp-group-toggle', 'aria-expanded': open ? 'true' : 'false', onClick: onToggle },
            h(Chevron, { 'data-open': open ? 'true' : 'false', className: 'dcp-icon dcp-chev' }),
            h('span', { className: 'dcp-status-dot', 'data-tone': statusTone(status.state), 'aria-hidden': true }),
            h('span', { className: 'dcp-group-text' },
              h('span', { className: 'dcp-group-title' }, h('span', { className: 'dcp-mono' }, server.name), h('span', { className: 'dcp-tag', 'data-tone': statusTone(status.state) }, statusText.join(' · '))),
              h('span', { className: 'dcp-group-sub' }, busy !== undefined ? t(`mcp.busy.${busy}`)
                : mode === 'on-demand' && containedCount > 0 ? t('mcp.tools.onDemand', { count: containedCount, loaded: loaded.length, tokens: formatTokens(server.tokens) })
                  : injected.length > 0 ? t('mcp.tools', { count: Math.max(containedCount, injected.length), tokens: formatTokens(server.tokens) }) : t('mcp.noTools')))),
          server.auth?.available ? h('button', {
            type: 'button', className: 'dcp-btn dcp-mcp-connect',
            disabled: busy !== undefined,
            onClick: () => onAction(server.name, 'login'),
          }, t('mcp.login')) : null,
          control.connect ? connectButton(' dcp-mcp-connect') : null,
          h(Switch, {
            checked: control.enabled,
            busy: busy === 'enable' || busy === 'disable',
            disabled: busy !== undefined || !control.toggle,
            label: t(control.enabled ? 'mcp.turnOff' : 'mcp.turnOn', { name: server.name }),
            title: switchTitle,
            onChange: on => onAction(server.name, on ? 'enable' : 'disable'),
          })),
        failure ? h('div', { className: 'dcp-mcp-msg' }, h(Callout, { tone: 'error' }, failure)) : null,
        notice ? h('div', { className: 'dcp-mcp-msg' }, h(Callout, { tone: 'info' }, notice)) : null,
        loginUrl && !['success', 'failed'].includes(server.auth?.phase) ? h('div', { className: 'dcp-mcp-msg' },
          h('a', { className: 'dcp-btn', href: loginUrl, target: '_blank', rel: 'noopener noreferrer' }, t('mcp.login.open'))) : null,
        server.auth?.phase && server.auth.phase !== 'idle' ? h('div', { className: 'dcp-mcp-msg' },
          h(Callout, { tone: server.auth.phase === 'failed' ? 'error' : server.auth.phase === 'success' ? 'ok' : 'info' }, t(`mcp.login.${server.auth.phase}`))) : null,
        open && showBody ? h('div', { className: 'dcp-detail dcp-mcp-body' },
          control.enabled && (reason || status.lastError) ? h(Callout, { tone: statusTone(status.state) === 'error' ? 'error' : 'warn' },
            reason ? h('div', null, reason) : null,
            status.lastError ? h('div', null, h('strong', null, `${t('mcp.error')}: `), h('span', { className: 'dcp-mono' }, status.lastError)) : null) : null,
          /401|invalid_token|unauthori[sz]ed|authorization/iu.test(status.lastError ?? '') ? h(Callout, { tone: 'warn' }, t('mcp.login.authError')) : null,
          h('div', { className: 'dcp-mcp-notes' },
            authNote ? h('div', { className: 'dcp-muted' }, t(`mcp.login.${authNote}`)) : null,
            status.state === 'waiting-credentials' ? h('div', { className: 'dcp-muted' }, t('mcp.credHint')) : null,
            status.derived ? h('div', { className: 'dcp-faint' }, t('mcp.statusUnknown')) : null,
            controlNote ? h('div', { className: 'dcp-faint' }, t(`mcp.note.${controlNote}`)) : null),
          showTools ? h('section', { className: 'dcp-mcp-section' },
            h('div', { className: 'dcp-mcp-section-head' }, h('span', { className: 'dcp-label' }, t('mcp.toolsList'))),
            catalogBusy ? h('div', { className: 'dcp-mcp-note' }, t('mcp.tools.loading')) : null,
            catalog?.error ? h(Callout, { tone: 'error' }, catalog.error) : null,
            !catalogBusy && !catalog?.error && toLoad.length === 0 && toLoadCount > 0 && server.via !== 'manager' ? h('div', { className: 'dcp-mcp-note' }, t('mcp.catalogUnavailable')) : null,
            rows.length > 0 ? h('ul', { className: 'dcp-mcp-tool-list' }, ...rows.map(toolItem)) : null,
            catalog?.truncated ? h('div', { className: 'dcp-mcp-note' }, t('mcp.tools.truncated', { count: containedCount })) : null) : null) : null)
    }

    function McpView({ t, sessionId }) {
      const { data, error, loading, reload } = useRoute('mcp/state', { sessionId }, [sessionId])
      const [open, setOpen] = useState({})
      const [busy, setBusy] = useState({})
      const [failures, setFailures] = useState({})
      const [notices, setNotices] = useState({})
      const [loginLinks, setLoginLinks] = useState({})
      const [catalogs, setCatalogs] = useState({})
      const [catalogBusy, setCatalogBusy] = useState({})
      const catalogRequests = useRef(new Set())
      const [pollUntil, setPollUntil] = useState(Date.now() + 45_000)

      // Reopened pages also follow an unfinished login; the Host owns its deadline.
      const loginUntil = data?.servers.reduce((until, server) => server.auth?.phase === 'pending' ? Math.max(until, server.auth.until ?? 0) : until, 0) ?? 0
      const transitional = data !== null && data.servers.some(server => MCP_TRANSITIONAL.has(server.status?.state) || server.auth?.phase === 'pending' || server.auth?.note === 'checking')
      useEffect(() => {
        if (loading || Date.now() >= Math.max(pollUntil, loginUntil) || (!transitional && Object.keys(busy).length === 0)) return undefined
        const timer = setTimeout(reload, 1500)
        return () => clearTimeout(timer)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [data, loading, pollUntil, busy])

      useEffect(() => {
        if (data === null || loading) return
        for (const server of data.servers) {
          const isOpen = open[server.name] ?? (data.servers.length <= 3)
          const { mode, loaded, hidden } = mcpToolsOf(server)
          const expected = Number(server.status?.toolCount) || 0
          // Only an on-demand server's tools can be contained without being known by name,
          // and only mcp-manager owns probe(); Loader-level servers still show their status counts.
          const known = loaded.length + hidden.length
          if (server.via !== 'manager' || mode !== 'on-demand' || busy[server.name] !== undefined || !isOpen || server.status?.state !== 'connected' || expected <= known || catalogOf(catalogs, server) !== undefined || catalogRequests.current.has(server.name)) continue
          const connectedAt = server.status?.connectedAt
          catalogRequests.current.add(server.name)
          setCatalogBusy(state => ({ ...state, [server.name]: true }))
          call('mcp/tools', { name: server.name }).then(value => {
            setCatalogs(state => ({ ...state, [server.name]: { ...value, connectedAt } }))
          }, err => {
            setCatalogs(state => ({ ...state, [server.name]: { names: [], truncated: false, error: err.message, connectedAt } }))
          }).finally(() => {
            catalogRequests.current.delete(server.name)
            setCatalogBusy(state => { const next = { ...state }; delete next[server.name]; return next })
          })
        }
      }, [data, loading, open, busy, catalogs])

      const act = (name, action) => {
        if (action === 'login') setLoginLinks(state => { const next = { ...state }; delete next[name]; return next })
        setBusy(state => ({ ...state, [name]: action }))
        setFailures(state => { const next = { ...state }; delete next[name]; return next })
        setNotices(state => { const next = { ...state }; delete next[name]; return next })
        const operation = action === 'login' ? call('mcp/login', { name }) : call('mcp/set', { name, action })
        operation.then(result => {
          if (action === 'login') {
            const url = new URL(result?.url)
            if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error(t('mcp.login.failed'))
            setLoginLinks(state => ({ ...state, [name]: url.href }))
            // Desktop opens HTTP(S) in the system browser and intentionally returns
            // null. Ordinary browsers may block this async open; a real anchor below
            // always provides a fresh user gesture without requiring a popup handle.
            try { window.open(url.href, '_blank', 'noopener,noreferrer') } catch { /* use the explicit login link */ }
          }
          if (result?.restart) setNotices(state => ({ ...state, [name]: t('mcp.saved.restart') }))
          if (action !== 'disable') setOpen(state => ({ ...state, [name]: true }))
        }).catch(err => {
          setFailures(state => ({ ...state, [name]: err.message }))
        }).finally(() => {
          setBusy(state => { const next = { ...state }; delete next[name]; return next })
          setPollUntil(Date.now() + (action === 'login' ? 10 * 60_000 : 45_000))
          reload()
        })
      }

      if (data === null) {
        return error !== null
          ? h(Callout, { tone: 'error' }, error, ' ', h('button', { type: 'button', className: 'dcp-link', onClick: reload }, t('retry')))
          : h('div', { className: 'dcp-faint' }, t('loading'))
      }
      const tools = data.servers.reduce((sum, server) => sum + Math.max(server.tools.filter(tool => !tool.hidden).length, Number(server.status?.toolCount) || 0, catalogOf(catalogs, server)?.names?.length ?? 0), 0)
      const tokens = data.servers.reduce((sum, server) => sum + server.tokens, 0)
      return h('div', { className: 'dcp-mcp-view' },
        h(StatTiles, { items: [
          { label: t('metric.servers'), value: data.servers.length, icon: 'mcp', tone: 'accent', hint: t('metric.connected', { count: data.servers.filter(server => server.status?.state === 'connected').length }) },
          { label: t('metric.tools'), value: tools, icon: 'tools', tone: 'off' },
          { label: t('metric.tokens'), value: `~${formatTokens(tokens)}`, tone: 'off', hint: t('metric.tokens.hint') },
        ] }),
        data.total.tokens > 0 ? h(Meter, { part: tokens, whole: data.total.tokens, label: t('section.mcp') }) : null,
        h('div', { className: 'dcp-lib-tools' },
          h('button', { type: 'button', className: 'dcp-btn', disabled: loading || Object.keys(catalogBusy).length > 0, onClick: () => { setCatalogs({}); reload() } }, t('mcp.refresh'))),
        error !== null ? h('div', { className: 'dcp-error' }, error) : null,
        data.servers.length === 0
          ? h('div', { className: 'dcp-empty dcp-muted' }, t('mcp.empty'))
          : h('div', { className: 'dcp-groups' }, data.servers.map(server => h(McpServerCard, {
            key: server.name, server, t,
            busy: busy[server.name], failure: failures[server.name], notice: notices[server.name], loginUrl: loginLinks[server.name], onAction: act,
            catalog: catalogOf(catalogs, server), catalogBusy: catalogBusy[server.name],
            open: open[server.name] ?? (data.servers.length <= 3),
            onToggle: () => setOpen(state => ({ ...state, [server.name]: !(state[server.name] ?? (data.servers.length <= 3)) })),
          }))))
    }

    function localizedText(value, t) {
      if (typeof value === 'string') return value
      if (value === null || typeof value !== 'object') return ''
      return value[t('lang')] ?? value.en ?? Object.values(value).find(item => typeof item === 'string') ?? ''
    }

    function connectorKind(account) {
      if (String(account.key ?? '').startsWith('mcp:')) return 'mcp'
      if (account.packageName === '@deepseek-ai/dsh-feishu') return 'cli'
      return 'other'
    }

    function connectorTone(phase) {
      if (phase === 'connected') return 'ok'
      if (phase === 'checking' || phase === 'connecting') return 'accent'
      if (phase === 'unavailable') return 'error'
      return 'off'
    }

    function ConnectorCard({ account, t, open = false, onToggle, busy, failure: actionFailure, onAction }) {
      const display = account.display ?? {}
      const copy = account.copy ?? {}
      const phase = display.phase ?? 'unavailable'
      const tone = connectorTone(phase)
      const title = localizedText(copy.title, t) || account.packageName || account.key
      const status = localizedText(display.status, t) || t(`connectors.phase.${phase}`)
      const badge = localizedText(display.badge, t)
      const detail = localizedText(display.detail, t)
      const failure = localizedText(display.failure?.text, t)
      const hint = localizedText(copy.hint, t)
      const kind = connectorKind(account)
      const control = account.control ?? { enabled: phase === 'connected', toggle: false }
      const phaseText = t(`connectors.phase.${phase}`)
      const duplicate = (left, right) => left.trim().toLocaleLowerCase(t('lang')) === right.trim().toLocaleLowerCase(t('lang'))
      const shownBadge = badge && !duplicate(badge, status) && !duplicate(badge, phaseText) ? badge : ''
      const shownPhase = !duplicate(phaseText, status) && (!shownBadge || !duplicate(phaseText, shownBadge))
      const notes = Array.isArray(display.notes) ? display.notes.map(note => localizedText(note?.text, t)).filter(Boolean) : []
      return h('article', { className: 'dcp-group dcp-connector', 'data-active': phase === 'connected' ? 'true' : 'false', 'data-off': control.enabled ? 'false' : 'true' },
        h('div', { className: 'dcp-group-row' },
          h('button', { type: 'button', className: 'dcp-group-toggle', 'aria-expanded': open ? 'true' : 'false', onClick: onToggle },
            h(Chevron, { 'data-open': open ? 'true' : 'false', className: 'dcp-icon dcp-chev' }),
            h('span', { className: 'dcp-status-dot', 'data-tone': tone, 'aria-hidden': true }),
            h('span', { className: 'dcp-group-text' },
              h('span', { className: 'dcp-group-title' }, h('span', null, title), h('span', { className: 'dcp-tag' }, t(`connectors.kind.${kind}`)), shownBadge ? h('span', { className: 'dcp-tag', 'data-tone': tone }, shownBadge) : null),
              h('span', { className: 'dcp-group-sub' }, busy ? t('connectors.busy') : status))),
          shownPhase ? h('span', { className: 'dcp-tag', 'data-tone': tone }, phaseText) : null,
          control.toggle ? h(Switch, {
            checked: control.enabled,
            busy,
            disabled: busy || phase === 'checking' || phase === 'connecting',
            label: t(control.enabled ? 'connectors.turnOff' : 'connectors.turnOn', { name: title }),
            onChange: enabled => {
              const confirmation = control.confirmation
              if (!enabled && confirmation !== undefined) {
                const confirmTitle = localizedText(confirmation.title, t)
                const confirmBody = localizedText(confirmation.body, t)
                const message = [confirmTitle, confirmBody].filter(Boolean).join('\n\n')
                if (message !== '' && !window.confirm(message)) return
              }
              onAction?.(account.key, enabled, !enabled && confirmation !== undefined)
            },
          }) : null),
        actionFailure ? h('div', { className: 'dcp-mcp-msg' }, h(Callout, { tone: 'error' }, actionFailure)) : null,
        open && (detail || failure || hint || notes.length > 0 || account.packageName)
          ? h('div', { className: 'dcp-connector-detail' },
            detail ? h('div', { className: 'dcp-muted' }, detail) : null,
            failure ? h(Callout, { tone: 'error' }, failure) : null,
            hint ? h('div', { className: 'dcp-faint' }, hint) : null,
            notes.length > 0 ? h('div', { className: 'dcp-connector-notes' }, notes.map((note, index) => h('div', { key: index, className: 'dcp-faint' }, note))) : null,
            account.packageName ? h('dl', { className: 'dcp-facts' }, h('dt', null, t('connectors.package')), h('dd', { className: 'dcp-mono' }, account.packageName), h('dt', null, t('connectors.account')), h('dd', { className: 'dcp-mono' }, account.key)) : null)
          : null)
    }

    function ConnectorsView({ t }) {
      const { data, error, loading, reload } = useRoute('connectors/state', {}, [])
      const [open, setOpen] = useState({})
      const [busy, setBusy] = useState({})
      const [failures, setFailures] = useState({})
      const transitional = data !== null && data.accounts?.some(account => ['checking', 'connecting'].includes(account.display?.phase))
      useEffect(() => {
        if (loading || (!transitional && Object.keys(busy).length === 0)) return undefined
        const timer = setTimeout(reload, 1500)
        return () => clearTimeout(timer)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [data, loading, busy])
      const act = (key, enabled, confirmed = false) => {
        setBusy(state => ({ ...state, [key]: true }))
        setFailures(state => { const next = { ...state }; delete next[key]; return next })
        call('connectors/set', { key, enabled, confirmed }).catch(err => {
          setFailures(state => ({ ...state, [key]: err.message }))
        }).finally(() => {
          setBusy(state => { const next = { ...state }; delete next[key]; return next })
          reload()
        })
      }
      if (data === null) {
        return error !== null
          ? h(Callout, { tone: 'error' }, error, ' ', h('button', { type: 'button', className: 'dcp-link', onClick: reload }, t('retry')))
          : h('div', { className: 'dcp-faint' }, t('connectors.loading'))
      }
      if (!data.available) return h(Callout, null, t('connectors.unavailable'))
      const accounts = data.accounts ?? []
      const connected = accounts.filter(account => account.display?.phase === 'connected').length
      const attention = accounts.filter(account => ['disconnected', 'unavailable'].includes(account.display?.phase)).length
      return h('div', { className: 'dcp-connectors-view' },
        h(StatTiles, { items: [
          { label: t('metric.connectors'), value: accounts.length, icon: 'connectors', tone: 'accent' },
          { label: t('metric.connectedAccounts'), value: connected, icon: 'connectors', tone: 'off' },
          { label: t('metric.needsAttention'), value: attention, tone: 'off' },
        ] }),
        h('div', { className: 'dcp-lib-tools' }, h('button', { type: 'button', className: 'dcp-btn', disabled: loading, onClick: reload }, t('connectors.refresh'))),
        error !== null ? h('div', { className: 'dcp-error' }, error) : null,
        accounts.length === 0
          ? h('div', { className: 'dcp-empty dcp-muted' }, t('connectors.empty'))
          : h('div', { className: 'dcp-groups' }, accounts.map(account => h(ConnectorCard, {
            key: account.key, account, t, busy: busy[account.key], failure: failures[account.key], onAction: act,
            open: open[account.key] ?? (accounts.length <= 3),
            onToggle: () => setOpen(state => ({ ...state, [account.key]: !(state[account.key] ?? (accounts.length <= 3)) })),
          }))))
    }

    function makePage(bound) {
      return function Page(props) {
        const t = useTranslate(props, bound)
        const [data, setData] = useState(null)
        const [error, setError] = useState(null)
        const [draft, setDraft] = useState([])
        const [selected, setSelected] = useState(null)
        const [pattern, setPattern] = useState('')
        const [filter, setFilter] = useState('')
        const [previewOpen, setPreviewOpen] = useState(true)
        const [saving, setSaving] = useState(false)
        const [notice, setNotice] = useState(null)
        const [tick, setTick] = useState(0)
        const [view, setView] = useState('library')
        const [section, setSection] = useState(() => {
          const initial = pendingSection ?? 'skills'
          pendingSection = null
          return initial
        })
        const toolsRoute = useRoute('tools/state', {}, [], section === 'tools')
        const savedRef = useRef([])

        useEffect(() => {
          const listener = next => { setSection(next); pendingSection = null }
          sectionListeners.add(listener)
          return () => { sectionListeners.delete(listener) }
        }, [])
        const patternRef = useRef(null)

        useEffect(() => {
          let live = true
          call('skills/state', { profile: true, sources: true }).then(value => {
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
            if (ids.length === 0 || ids.some(id => startOn.has(id))) { listed += 1; listedTokens += skill.tokens }
          }
          return { counts, members, listed, listedTokens, all }
        }, [draft, skills])

        const matched = useMemo(() => (current === null ? [] : skills.filter(skill => (stats.members.get(skill.name) ?? []).includes(current.id))), [current, skills, stats])
        const visible = useMemo(() => {
          const needle = filter.trim().toLowerCase()
          return needle === '' ? matched : matched.filter(skill => skill.name.toLowerCase().includes(needle))
        }, [matched, filter])
        const unmatched = current === null ? [] : current.include.filter(p => !skills.some(skill => matchesPattern(skill.name, p)))
        const shared = current === null ? 0 : matched.filter(skill => (stats.members.get(skill.name) ?? []).length > 1).length
        const allValid = draft.every(set => idValid(set.id, draft))
        const looseSkills = useMemo(() => skills.filter(skill => (stats.members.get(skill.name) ?? []).length === 0), [skills, stats])
        const loose = useMemo(() => looseSkills.map(skill => skill.name), [looseSkills])
        const looseTokens = looseSkills.reduce((sum, skill) => sum + skill.tokens, 0)

        const patternSuggestions = useMemo(() => {
          if (current === null) return []
          const needle = pattern.trim().toLowerCase()
          return skills
            .filter(skill => !current.include.includes(skill.name) && (needle === '' || skill.name.toLowerCase().includes(needle)))
            .slice(0, 8)
        }, [current, pattern, skills])

        const addPattern = (input = pattern) => {
          const value = String(input).trim().toLowerCase()
          if (value === '' || current === null) return
          const values = value.split(/[\s,]+/u).filter(item => /^[a-z0-9*?][a-z0-9*?_-]*$/u.test(item) && !current.include.includes(item))
          if (values.length > 0) update({ include: [...current.include, ...values] })
          setPattern('')
        }

        const createSet = () => {
          let n = draft.length + 1
          while (draft.some(set => set.id === `group-${n}`)) n += 1
          const id = `group-${n}`
          setDraft(sets => [...sets, { id, title: '', include: [], enabled: false }])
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
            const value = await call('skills/save', { skillsets: draft, sources: true })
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

        // All sections: switcher → overview → filters/actions → content.
        const head = h('header', { className: 'dcp-page-head' },
          h('div', { className: 'dcp-page-titlebar' }, h('span', { className: 'dcp-page-mark' }, h(PanelIcon, { size: 22 })), h('h1', { className: 'dcp-page-title' }, t('title'))),
          h(SectionTabs, { t, value: section, onChange: setSection }),
          section === 'skills' ? h('div', { className: 'dcp-subtabs', role: 'tablist', 'aria-label': t('section.skills') }, ['library', 'groups'].map(key => h('button', {
            key, type: 'button', role: 'tab', className: 'dcp-subtab', 'aria-selected': view === key ? 'true' : 'false', tabIndex: view === key ? 0 : -1,
            onKeyDown: event => navigateTabs(event, ['library', 'groups'], view, setView), onClick: () => setView(key),
          }, t(`view.${key}`), h('span', { className: 'dcp-count' }, key === 'groups' ? draft.length : (data?.skills?.length ?? ''))))) : null,
          section === 'skills' && data !== null ? h(StatTiles, { items: [
            { label: t('metric.skills'), value: data.skills?.length ?? 0, icon: 'skills', tone: 'accent' },
            { label: t('metric.groups'), value: draft.length, icon: 'skills', tone: 'off' },
            { label: t('metric.ungrouped'), value: (data.skills ?? []).filter(skill => skillsetsOf(skill.name, draft).length === 0).length, tone: 'off' },
          ] }) : null)
        const shell = (inner, foot, split) => h('div', { className: 'dcp-root dcp-page', 'data-section': section }, head,
          h('div', { className: 'dcp-page-body', 'data-split': split === true ? 'true' : undefined },
            h('div', { className: 'dcp-page-inner', key: `${section}:${view}` }, inner)), foot ?? null)

        if (section === 'mcp') return shell(h(McpView, { t, sessionId: undefined }))
        if (section === 'connectors') return shell(h(ConnectorsView, { t }))
        if (section === 'tools') {
          const tools = toolsRoute.data
          if (tools === null) {
            return shell(toolsRoute.error !== null
              ? h(Callout, { tone: 'error' }, toolsRoute.error, ' ', h('button', { type: 'button', className: 'dcp-link', onClick: toolsRoute.reload }, t('retry')))
              : h('div', { className: 'dcp-faint' }, t('loading')))
          }
          if (tools.sessionId === null && tools.tools.length === 0) return shell(h(Callout, null, t('tools.noAgent')))
          return shell(h('div', { className: 'dcp-tools-page' },
            h(ToolsSummary, { data: tools, t }),
            h(ToolLibrary, { t, data: tools, sessionId: tools.sessionId ?? undefined })), undefined, true)
        }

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
              [h('span', { key: 't' }, groupTitle(set)), startsOn(set, draft) && draft.some(item => !startsOn(item, draft)) ? h('span', { key: 'r', className: 'dcp-tag' }, t('group.start')) : null],
              t('group.meta', { count: info.count, tokens: formatTokens(info.tokens) }),
              h('span', { className: 'dcp-group-glyph', 'aria-hidden': true }, h(PanelIcon, { size: 16 })))
          }),
          h('button', { key: '__new', type: 'button', className: 'dcp-nav-item dcp-nav-new', onClick: createSet }, h(PlusIcon), t('page.new')),
          draft.length > 0 && !draft.some(set => startsOn(set, draft)) ? h('div', { key: '__nostart', className: 'dcp-faint', style: { padding: '4px 10px' } }, t('page.startNone')) : null,
          h('div', { className: 'dcp-nav-label' }, t('page.presets')),
          // Ungrouped is built-in, so it sits with the presets rather than beside configured groups.
          navItem('set:@ungrouped', selected === UNGROUPED_ID, () => { setSelected(UNGROUPED_ID); setFilter('') },
            [h('span', { key: 't' }, t('group.ungrouped')), h('span', { key: 'b', className: 'dcp-tag' }, t('page.builtin'))],
            t('group.meta', { count: looseSkills.length, tokens: formatTokens(looseTokens) }),
            h('span', { className: 'dcp-group-glyph', 'aria-hidden': true }, h(PanelIcon, { size: 16 }))),
          ...['all', 'none'].map(preset => navItem(`preset:${preset}`, selected === `preset:${preset}`, () => setSelected(`preset:${preset}`),
            [h('span', { key: 't' }, t(`preset.${preset}`)), h('span', { key: 'b', className: 'dcp-tag' }, t('page.builtin'))],
             t(`preset.${preset}.hint`),
             h('span', { className: 'dcp-group-glyph', 'aria-hidden': true }, h(PanelIcon, { size: 16 })))))

        let editor
        if (selected === UNGROUPED_ID) {
          editor = h('section', { className: 'dcp-card', 'aria-label': t('group.ungrouped') },
            h('div', { className: 'dcp-card-head' },
              h('div', { className: 'dcp-card-title' }, h('span', null, t('group.ungrouped')), h('span', { className: 'dcp-tag' }, t('page.builtin')))),
            h('div', { className: 'dcp-preset-body' },
              h('div', null, t('page.ungrouped.body')),
              h(Meter, { part: looseTokens, whole: stats.all, label: t('group.ungrouped') }),
              h('div', { className: 'dcp-faint' }, t('page.matches.stats', { count: looseSkills.length, tokens: formatTokens(looseTokens) })),
              looseSkills.length > 0 ? h('ul', { className: 'dcp-preview' }, h(SkillRows, { skills: looseSkills, t })) : null))
        } else if (selected === 'preset:all' || selected === 'preset:none') {
          const preset = selected.slice('preset:'.length)
          editor = h('section', { className: 'dcp-card' },
            h('div', { className: 'dcp-card-head' },
              h('div', { className: 'dcp-card-title' }, h('span', null, t(`preset.${preset}`)), h('span', { className: 'dcp-tag' }, t('page.builtin')))),
            h('div', { className: 'dcp-preset-body' },
              h('div', null, preset === 'all'
                ? t('page.preset.all', { total: skills.length, tokens: formatTokens(stats.all) })
                : t('page.preset.none')),
              h(Meter, { part: preset === 'all' ? stats.all : 0, whole: stats.all, label: t(`preset.${preset}`) }),
              h('div', { className: 'dcp-faint' }, t('page.preset.use'))))
        } else if (current === null) {
          editor = h('section', { className: 'dcp-card' }, h('div', { className: 'dcp-preset-body dcp-muted' }, draft.length === 0 ? t('empty.body') : t('page.select')))
        } else {
          const info = stats.counts.get(current.id) ?? { count: 0, tokens: 0 }
          const ok = idValid(current.id, draft)
          editor = h('section', { className: 'dcp-card', 'aria-label': groupTitle(current) },
            h('div', { className: 'dcp-card-head' },
              h('div', { className: 'dcp-card-title' }, h('span', { className: 'dcp-group-glyph' }, h(PanelIcon, { size: 16 })), h('span', { className: 'dcp-item-name' }, groupTitle(current)), h('span', { className: 'dcp-mono dcp-faint' }, current.id)),
              h('div', { className: 'dcp-editor-meta' }, t('group.meta', { count: info.count, tokens: formatTokens(info.tokens) })),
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
              h('div', { className: 'dcp-start-row' },
                h('div', { className: 'dcp-start-copy' },
                  h('div', { className: 'dcp-label' }, t('page.startLabel')),
                  h('div', { className: 'dcp-faint' }, t('page.startHint'))),
                h(Switch, {
                  checked: startsOn(current, draft),
                  onChange: enabled => update({ enabled }),
                  label: t('page.startLabel'),
                })),
              h('div', { className: 'dcp-rule-field' },
                h('div', { className: 'dcp-rule-head' },
                  h('div', { className: 'dcp-rule-title' }, t('page.patterns')),
                  h('span', { className: 'dcp-rule-count' }, t('page.patterns.count', { count: current.include.length }))),
                h('div', { className: 'dcp-rule-note' }, t('page.patterns.hint')),
                h('div', { className: 'dcp-tags dcp-rule-picker', onClick: () => patternRef.current?.focus() },
                  ...current.include.map(item => h('span', { key: item, className: 'dcp-chip dcp-mono', 'data-unmatched': unmatched.includes(item) ? 'true' : 'false' }, item,
                    h('button', { type: 'button', 'aria-label': t('page.patterns.remove', { pattern: item }), onClick: () => update({ include: current.include.filter(value => value !== item) }) }, h(CloseIcon)))),
                  h('div', { className: 'dcp-rule-entry' },
                    h(SearchIcon, { size: 14 }),
                    h('input', {
                      ref: patternRef,
                      'aria-label': t('page.patterns.add'),
                      'aria-autocomplete': 'list',
                      'aria-expanded': pattern !== '' ? 'true' : 'false',
                      placeholder: t('page.patterns.add'),
                      value: pattern,
                      onChange: event => setPattern(event.target.value),
                      onKeyDown: event => {
                        if (event.key === 'Escape') { event.preventDefault(); setPattern(''); return }
                        if (event.key === 'Enter' || event.key === ',') {
                          event.preventDefault()
                          const suggestion = patternSuggestions[0]
                          const exact = pattern.includes('*') || pattern.includes('?') || suggestion === undefined
                          addPattern(exact ? undefined : suggestion.name)
                        }
                        if (event.key === 'Backspace' && pattern === '' && current.include.length > 0) update({ include: current.include.slice(0, -1) })
                      },
                      onBlur: () => { window.setTimeout(() => addPattern(), 120) },
                    })),
                  patternSuggestions.length > 0 ? h('div', { className: 'dcp-rule-suggestions', role: 'listbox', 'aria-label': t('page.patterns.add') }, patternSuggestions.map((skill, i) => h('button', {
                    key: skill.name, type: 'button', className: 'dcp-rule-suggestion', role: 'option', 'aria-selected': i === 0 ? 'true' : 'false', 'data-active': i === 0 ? 'true' : 'false',
                    onMouseDown: event => event.preventDefault(), onClick: () => addPattern(skill.name),
                  }, h('span', { className: 'dcp-rule-suggestion-name' }, skill.name), h('span', { className: 'dcp-rule-suggestion-meta' }, `~${formatTokens(skill.tokens)}`)))) : null),
                loose.length > 0 ? h('div', null, h('button', {
                  type: 'button', className: 'dcp-btn',
                  onClick: () => update({ include: [...current.include, ...loose.filter(name => !current.include.includes(name))] }),
                }, h(PlusIcon), t('page.addLoose', { count: loose.length }))) : null,
                unmatched.length > 0 ? h('div', { className: 'dcp-error' }, t('page.unmatched', { patterns: unmatched.join(', ') })) : null),
              h('section', { className: 'dcp-match-panel', 'aria-label': t('page.matches') },
                h('div', { className: 'dcp-match-summary' },
                  h('div', { className: 'dcp-match-summary-copy' },
                    h('div', { className: 'dcp-label' }, t('page.matches')),
                    h('span', { className: 'dcp-match-stat' }, t('page.matches.stats', { count: info.count, tokens: formatTokens(info.tokens) }))),
                  h('button', { type: 'button', className: 'dcp-disclosure', 'aria-expanded': previewOpen ? 'true' : 'false', onClick: () => setPreviewOpen(value => !value) },
                    h(Chevron, { className: 'dcp-icon dcp-chev', 'data-open': previewOpen ? 'true' : 'false' }), previewOpen ? t('page.previewHide') : t('page.previewShow')),
                  matched.length > 12 ? h(SearchBox, { value: filter, onChange: setFilter, placeholder: t('page.filter') }) : null),
                shared > 0 ? h('div', { className: 'dcp-faint' }, t('page.shared', { count: shared })) : null,
                previewOpen && visible.length > 0
                  ? h('ul', { className: 'dcp-preview' }, h(SkillRows, { skills: visible, t }))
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
                ? h('span', { className: 'dcp-notice', role: 'status', 'data-tone': notice.tone }, notice.tone === 'error' ? h(ErrorIcon) : null, notice.text)
                : (dirty ? h('span', { className: 'dcp-notice', 'data-tone': 'warn' }, t('page.unsaved')) : null),
              !data.configWritable ? h('span', { className: 'dcp-error' }, t('page.readOnly')) : null,
              h('button', { type: 'button', className: 'dcp-btn dcp-btn-ghost', disabled: !dirty || saving, onClick: () => { setDraft(cloneSets(savedRef.current)); setNotice(null) } }, t('page.revert')),
              h('button', { type: 'button', className: 'dcp-btn dcp-btn-primary', disabled: !dirty || saving || !allValid || !data.configWritable, onClick: save }, saving ? t('page.saving') : t('page.save')))))

        if (view === 'library') {
          return shell(h(SkillLibrary, {
            t, data, draft, editable: data.configWritable,
            onDraft: setDraft,
            onNotice: setNotice,
          }), foot, true)
        }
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
          title: groupTitle(set, t),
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
      return active.map(set => groupTitle(set, t)).join(' + ')
    }

    function makeComposerChip(ctx, bound) {
      const openPage = pageOpener(ctx)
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
        const sessionRef = useRef(sessionId)
        sessionRef.current = sessionId

        useEffect(() => {
          if (sessionId === '') return undefined
          let live = true
          call('skills/state', { sessionId, brief: true }).then(value => { if (live) { setData(value); setError(null) } }, err => { if (live) setError(err.message) })
          return () => { live = false }
        }, [sessionId, logged, open])
        // The state belongs to one session: drop it when the composer moves to another,
        // so a row is never switched from the previous session's checkmarks.
        useEffect(() => () => { setData(null); setError(null) }, [sessionId])

        const place = useCallback(() => {
          const rect = anchorRef.current?.getBoundingClientRect()
          if (rect === undefined) return
          const width = Math.min(304, window.innerWidth - 16)
          setPos({
            left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
            bottom: window.innerHeight - rect.top + 8,
            maxHeight: Math.max(0, rect.top - 16),
          })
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
          const frame = requestAnimationFrame(() => popRef.current?.querySelector('button:not(:disabled)')?.focus())
          return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener('mousedown', onDown, true)
            window.removeEventListener('keydown', onKey, true)
            window.removeEventListener('resize', place)
          }
        }, [open, place])

        const run = useCallback(async (route, body, key) => {
          setBusy(key)
          try {
            const value = await call(route, { sessionId, brief: true, ...body })
            if (sessionRef.current === sessionId) { setData(value); setError(null) }
          } catch (err) {
            if (sessionRef.current === sessionId) setError(err.message)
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
          // Place before opening, so the popover mounts with the trigger's click and can take focus.
          onClick: () => { if (!open) place(); setOpen(value => !value) },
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
          style: pos,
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
            role: 'checkbox',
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
              row.tag ? h('span', { className: 'dcp-tag dcp-group-tag' }, row.tag) : null),
            row.sub ? h('span', { className: 'dcp-pop-row-sub' }, row.sub) : null)))) : null,
        h('div', { className: 'dcp-pop-foot' },
          data !== null && data.preset !== 'default'
            ? h('button', { type: 'button', className: 'dcp-link', title: t('preset.reset.hint'), disabled: locked, onClick: () => run('skills/preset', { preset: 'default' }, 'preset:default') }, t('chip.reset'))
            : null,
          h('button', { type: 'button', className: 'dcp-link', onClick: () => { setOpen(false); openPage('skills') } }, t('chip.manage'), h(ArrowIcon))))
        return h(React.Fragment, null, trigger, ReactDOM.createPortal(popover, document.body))
      }
    }

    // ---- Context side card -----------------------------------------------------------
    //
    // A "Context" tab beside Files, Tasks, and Side chat (in Better Sidebar's
    // side card, or DSH's own right sidebar without it): what tools and skills
    // this session has used, counted from its log by the contextPanelUsage
    // projection, tied back to the Context Panel page that owns the session's
    // tools and skill catalog.
    //
    // The shared side-card kit below is copied verbatim from the Memory,
    // Sessions and Artifacts cards; kit- names are rewritten to this card's
    // dcc- prefix, which cannot collide with the page's dcp- styles.
    const contextCard = (() => {
      const P = 'dcc'
    // ==== side-card kit: begin ====================================================
    //
    // Shared by Artifacts (dsh-session-artifacts), Sessions (dsh-session-handoff),
    // and Memory (dsh-session-memory): one type scale, softly tinted blocks, controls,
    // activity timeline, and accessible selected/focus/reduced-motion states.
    //
    // Keep this entire marked block byte-identical in all three plugins. It is
    // copied, not imported, so each ships one browser file without a build step
    // and works independently. kit- names take the local prefix P at runtime.
    //
    // data-tone describes semantic states:
    // accent, done, ok, warn, danger, neutral. Fine print remains compact only
    // where geometry requires it; normal metadata is 12px and body copy 13–14px.

    const KIT_CSS = `
:where(.kit-root,.kit-float){
  --kit-family:var(--dsw-font-family,system-ui,sans-serif);
  --kit-mono:var(--ds-font-family-code,ui-monospace,monospace);
  --kit-font-body:400 14px/22px var(--kit-family);
  --kit-font-strong:600 14px/20px var(--kit-family);
  --kit-font-small:400 13px/20px var(--kit-family);
  --kit-font-meta:400 12px/18px var(--kit-family);
  --kit-font-micro:400 11px/14px var(--kit-family);
  --kit-font-eyebrow:600 12px/18px var(--kit-family);
  --kit-ink:var(--dsw-alias-label-primary,#20242c);
  --kit-ink-2:var(--dsw-alias-label-secondary,#525b68);
  --kit-ink-3:color-mix(in srgb,var(--dsw-alias-label-tertiary,#737b87) 70%,var(--kit-ink-2));
  --kit-accent:var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary,#3b82f6));
  --kit-done:var(--dsw-alias-state-done-primary,var(--dsw-alias-button-info-fill,#6b5cff));
  --kit-ok:var(--dsw-alias-state-success-primary,#1f9d55);
  --kit-warn:var(--dsw-alias-state-warn-primary,#d99a06);
  --kit-warn-ink:var(--dsw-alias-state-warn-label,color-mix(in srgb,var(--kit-warn) 65%,var(--kit-ink)));
  --kit-danger:var(--dsw-alias-state-error-primary,#d33);
  --kit-l1:var(--dsw-alias-border-l1,rgba(127,127,127,.12));
  --kit-l2:var(--dsw-alias-border-l2,rgba(127,127,127,.2));
  --kit-base:#fff;
  --kit-layer:var(--kit-base);
  --kit-surface:var(--kit-base);
  --kit-canvas:var(--kit-base);
  --kit-interaction:var(--kit-brand,var(--kit-accent));
  --kit-hover:color-mix(in srgb,var(--kit-interaction) 7%,var(--kit-layer));
  --kit-selected:color-mix(in srgb,var(--kit-interaction) 12%,var(--kit-layer));
  --kit-selected-ink:color-mix(in srgb,var(--kit-interaction) 78%,var(--kit-ink));
  --kit-panel-shadow:none;
  --kit-ease-out:cubic-bezier(.23,1,.32,1);
  --kit-feedback:120ms;
  --kit-radius:10px;--kit-control-radius:8px;--kit-gutter:16px;
  color:var(--kit-ink);font:var(--kit-font-small);-webkit-font-smoothing:antialiased
}
:where(.kit-root,.kit-float) :where(*,*::before,*::after){box-sizing:border-box}
/* Keep resets below the specificity of the individual components. */
:where(.kit-root,.kit-float) :is(button,input,textarea){font:inherit;color:inherit}
:where(.kit-root,.kit-float) :focus-visible{outline:2px solid var(--kit-accent);outline-offset:-2px}
:where(.kit-root,.kit-float) [data-tone="accent"]{--kit-tone:var(--kit-accent);--kit-tone-ink:color-mix(in srgb,var(--kit-accent) 82%,var(--kit-ink))}
:where(.kit-root,.kit-float) [data-tone="done"]{--kit-tone:var(--kit-done);--kit-tone-ink:color-mix(in srgb,var(--kit-done) 82%,var(--kit-ink))}
:where(.kit-root,.kit-float) [data-tone="ok"]{--kit-tone:var(--kit-ok);--kit-tone-ink:color-mix(in srgb,var(--kit-ok) 82%,var(--kit-ink))}
:where(.kit-root,.kit-float) [data-tone="warn"]{--kit-tone:var(--kit-warn);--kit-tone-ink:var(--kit-warn-ink)}
:where(.kit-root,.kit-float) [data-tone="danger"]{--kit-tone:var(--kit-danger);--kit-tone-ink:color-mix(in srgb,var(--kit-danger) 82%,var(--kit-ink))}
:where(.kit-root,.kit-float) [data-tone="neutral"]{--kit-tone:var(--kit-ink-3);--kit-tone-ink:var(--kit-ink-2)}
.kit-root{flex:1;min-width:0;min-height:0;height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--kit-canvas);container-type:inline-size;container-name:kit-box}
[data-ds-dark-theme] :where(.kit-root,.kit-float){
  --kit-base:var(--dsw-alias-bg-base,#17181c);
  --kit-layer:var(--dsw-alias-bg-layer-1,var(--kit-base));
  --kit-surface:color-mix(in srgb,var(--kit-ink) 4%,var(--kit-layer))
}
.kit-icon{flex:none;display:block}
.kit-mono{font-family:var(--kit-mono);font-size:12px;overflow-wrap:anywhere}
.kit-faint{margin:0;color:var(--kit-ink-3);font:var(--kit-font-meta)}
.kit-eyebrow{font:var(--kit-font-eyebrow);color:var(--kit-ink-2)}
.kit-pulse{flex:none;width:5px;height:5px;border-radius:50%;background:currentColor;animation:kit-pulse 1.4s ease-in-out infinite}

/* A calm, consistent toolbar; identity colour is separate from status colour. */
.kit-header{flex:none;display:flex;align-items:center;gap:8px;height:48px;padding:0 10px 0 var(--kit-gutter);border-bottom:1px solid var(--kit-l1);background:var(--kit-layer)}
.kit-views{flex:none;display:inline-flex;align-items:center;gap:2px;padding:2px;border:1px solid var(--kit-l1);border-radius:var(--kit-control-radius);background:var(--kit-surface)}
.kit-views button{display:inline-flex;align-items:center;gap:5px;min-height:27px;padding:0 8px;border:0;border-radius:5px;background:transparent;color:var(--kit-ink-2);font:var(--kit-font-small);font-weight:600;white-space:nowrap;cursor:pointer;transition:background-color var(--kit-feedback) ease,color var(--kit-feedback) ease}
@media (hover:hover) and (pointer:fine){
  .kit-views button:not([aria-selected="true"]):hover,.kit-segment button:not([aria-pressed="true"]):hover:not(:disabled){background:var(--kit-hover);color:var(--kit-selected-ink)}
  .kit-icon-button:hover:not(:disabled):not([data-done="true"]){background:var(--kit-hover);color:var(--kit-selected-ink)}
  .kit-button:hover:not(:disabled){background:var(--kit-hover)}
}
.kit-views button[aria-selected="true"]{background:var(--kit-selected);color:var(--kit-selected-ink)}
.kit-views button[aria-selected="true"]:focus-visible{outline-offset:1px}
.kit-badge{min-width:18px;height:18px;padding:0 5px;border-radius:5px;background:var(--kit-hover);color:var(--kit-ink-2);font:var(--kit-font-micro);line-height:18px;text-align:center;font-variant-numeric:tabular-nums}
.kit-views button[aria-selected="true"] .kit-badge{background:color-mix(in srgb,currentColor 16%,transparent);color:inherit}
.kit-new-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--kit-accent)}
.kit-summary{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right;font:var(--kit-font-meta);color:var(--kit-ink-3)}
.kit-summary[data-tone],.kit-summary [data-tone]{color:var(--kit-tone-ink)}
.kit-icon-button{flex:none;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border:0;border-radius:var(--kit-control-radius);background:transparent;color:var(--kit-ink-2);cursor:pointer}
.kit-icon-button[data-done="true"]{background:color-mix(in srgb,var(--kit-ok) 10%,var(--kit-layer));color:color-mix(in srgb,var(--kit-ok) 75%,var(--kit-ink))}
.kit-icon-button,.kit-button,.kit-segment button{transition:background-color var(--kit-feedback) ease,color var(--kit-feedback) ease,opacity var(--kit-feedback) ease,scale 110ms var(--kit-ease-out)}
@media (prefers-reduced-motion:no-preference){
  :is(.kit-icon-button,.kit-button):not(:disabled):active:not(:focus-visible){scale:.96}
}
.kit-icon-button:disabled{opacity:.4;cursor:default}
.kit-icon-button[data-size="small"]{width:24px;height:24px;border-radius:6px}
.kit-icon-button[data-spin="true"] svg{animation:kit-spin .8s linear infinite}
.kit-icon-button[aria-expanded="true"]{background:var(--kit-hover);color:var(--kit-ink)}

/* Compact controls share one surface and retain explicit selected states. */
.kit-segment{flex:none;display:inline-flex;gap:2px;padding:2px;border:1px solid var(--kit-l1);border-radius:var(--kit-control-radius);background:var(--kit-surface)}
.kit-segment button{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 8px;border:0;border-radius:5px;background:transparent;color:var(--kit-ink-2);font:var(--kit-font-meta);font-weight:600;white-space:nowrap;cursor:pointer}
.kit-segment button[aria-pressed="true"]{background:var(--kit-selected);color:var(--kit-selected-ink)}
.kit-segment button:disabled{opacity:.45;cursor:default}
.kit-banner{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;margin:12px var(--kit-gutter) 0;color:var(--kit-ink-3);font:var(--kit-font-meta)}
.kit-banner[data-tone]{padding:10px 12px;border:1px solid color-mix(in srgb,var(--kit-tone) 20%,var(--kit-l1));border-radius:var(--kit-radius);background:color-mix(in srgb,var(--kit-tone) 6%,transparent);color:var(--kit-tone-ink);font:var(--kit-font-small)}

/* The body scrolls; a view can instead pin its own toolbar and scroll a child. */
.kit-body{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.kit-body[data-pinned="true"]{overflow:hidden}
.kit-scroll{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;padding-bottom:20px;scrollbar-width:thin}
.kit-scroll>*{flex:none}
.kit-scroll>.kit-empty{flex:1}
.kit-foot{flex:none;display:flex;align-items:center;gap:8px;min-height:42px;padding:8px var(--kit-gutter);border-top:1px solid var(--kit-l1);background:var(--kit-layer);color:var(--kit-ink-3);font:var(--kit-font-meta)}
.kit-foot-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Empty and loading states use the same rhythm as real content. */
.kit-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:32px 24px;text-align:center;color:var(--kit-ink-3)}
.kit-empty p{margin:0;max-width:300px}
.kit-empty-title{color:var(--kit-ink);font:var(--kit-font-strong)}
.kit-empty-hint{font:var(--kit-font-meta)}
.kit-blank{margin:0;padding:12px 14px;border:1px dashed var(--kit-l2);border-radius:var(--kit-radius);background:var(--kit-surface);color:var(--kit-ink-3)}
.kit-skeleton{display:flex;flex-direction:column;gap:10px;padding:16px var(--kit-gutter)}
.kit-skeleton span{height:60px;border-radius:var(--kit-radius);background:linear-gradient(90deg,var(--kit-l1),var(--kit-l2),var(--kit-l1));background-size:200% 100%;animation:kit-shimmer 1.2s ease-in-out infinite}
.kit-button{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 11px;border:1px solid var(--kit-l2);border-radius:var(--kit-control-radius);background:transparent;font-weight:500;white-space:nowrap;cursor:pointer}
.kit-button[aria-expanded="true"]{background:var(--kit-hover)}
.kit-button:disabled{opacity:.45;cursor:default}
.kit-button[data-size="small"]{height:26px;padding:0 8px;font-weight:400}
.kit-button[data-kind="primary"]{border-color:transparent;background:var(--dsw-alias-button-primary-fill,var(--kit-ink));color:var(--kit-base)}
.kit-button[data-kind="danger"]{border-color:transparent;background:var(--kit-danger);color:#fff}
.kit-button[data-kind="primary"]:hover:not(:disabled),.kit-button[data-kind="danger"]:hover:not(:disabled){opacity:.9}
.kit-button[data-kind="primary"]:hover:not(:disabled){background:var(--dsw-alias-button-primary-fill,var(--kit-ink))}
.kit-button[data-kind="danger"]:hover:not(:disabled){background:var(--kit-danger)}
.kit-button[data-kind="warning"]{border-color:color-mix(in srgb,var(--kit-danger) 30%,transparent);color:var(--kit-danger)}

/* Count tiles retain their semantic colour: a pale fill and a stronger edge. */
.kit-tiles{flex:none;display:flex;align-items:stretch;gap:6px;padding:14px var(--kit-gutter);border-bottom:1px solid var(--kit-l1)}
.kit-tile{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:8px;border:1px solid var(--kit-l2);border-radius:var(--kit-radius);background:var(--kit-layer);box-shadow:var(--kit-panel-shadow);text-align:left;cursor:pointer;transition:background-color 140ms var(--kit-ease-out),border-color 140ms var(--kit-ease-out)}
@media (hover:hover) and (pointer:fine){
  .kit-tile:hover{background:color-mix(in srgb,var(--kit-tone,var(--kit-ink-3)) 6%,var(--kit-layer));border-color:color-mix(in srgb,var(--kit-tone,var(--kit-ink-3)) 38%,var(--kit-layer))}
}
.kit-tile:active{background:var(--kit-selected)}
.kit-tile-top{display:flex;align-items:center;gap:6px;min-width:0;max-width:100%}
.kit-tile-top svg{flex:none;box-sizing:content-box;padding:3px;border-radius:5px;background:color-mix(in srgb,var(--kit-tone,var(--kit-ink-3)) 14%,transparent);color:var(--kit-tone-ink,var(--kit-ink-3))}
.kit-tile-count{min-width:0;overflow:hidden;text-overflow:ellipsis;font:600 16px/20px var(--kit-family);font-variant-numeric:tabular-nums;color:var(--kit-ink)}
.kit-tile-label{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 11.5px/16px var(--kit-family);color:var(--kit-ink-2)}
.kit-tile[data-off="true"]{border-color:var(--kit-l2);border-style:dashed;background:transparent;box-shadow:none}
.kit-tile[data-off="true"] svg{background:transparent;color:var(--kit-ink-3)}
.kit-tile[data-off="true"] .kit-tile-count{color:var(--kit-ink-3)}
.kit-tile[data-off="true"] .kit-tile-label{color:var(--kit-ink-3);text-decoration:line-through;text-decoration-color:currentColor}
.kit-tile[data-empty="true"] .kit-tile-count{color:var(--kit-ink-3)}

/* Sticky day headings, a quiet rail, readable event text and metadata. */
.kit-day{position:sticky;top:0;z-index:1;display:flex;align-items:baseline;gap:8px;margin:0;padding:14px var(--kit-gutter) 10px;background:var(--kit-canvas);font:var(--kit-font-eyebrow);color:var(--kit-ink-2)}
.kit-day-count{font-weight:400;font-variant-numeric:tabular-nums;color:var(--kit-ink-3)}
.kit-timeline{list-style:none;margin:0;padding:2px var(--kit-gutter) 6px}
.kit-timeline>li{position:relative;display:flex;gap:10px;padding:0 0 20px}
.kit-timeline>li:not(:last-child)::before{content:'';position:absolute;left:12.5px;top:30px;bottom:5px;width:1px;background:var(--kit-l1)}
.kit-timeline>li[data-fresh="true"]{animation:kit-drop 180ms var(--kit-ease-out) backwards}
.kit-tl-icon{flex:none;display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;border:1px solid color-mix(in srgb,var(--kit-tone,var(--kit-ink-3)) 20%,var(--kit-l1));background:color-mix(in srgb,var(--kit-tone,transparent) 6%,var(--kit-base));color:var(--kit-tone-ink,var(--kit-ink-3))}
.kit-tl-main{flex:1;min-width:0;padding-top:2px}
.kit-tl-text{color:var(--kit-ink-2);overflow-wrap:anywhere}
.kit-tl-text::after{content:'';display:table;clear:both}
.kit-tl-time{float:right;margin-left:10px;font:var(--kit-font-meta);line-height:20px;font-variant-numeric:tabular-nums;color:var(--kit-ink-3);white-space:nowrap}
.kit-tl-name{font-weight:600;color:var(--kit-ink)}
.kit-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.kit-chip{display:inline-flex;align-items:center;gap:4px;max-width:100%;height:22px;padding:0 7px;border:1px solid var(--kit-l1);border-radius:6px;background:var(--kit-surface);color:var(--kit-ink-2);font:var(--kit-font-meta);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kit-chip.kit-mono{font-family:var(--kit-mono);font-size:11.5px}
.kit-chip[data-tone]{border-color:color-mix(in srgb,var(--kit-tone) 25%,var(--kit-l1));color:var(--kit-tone-ink)}
.kit-chip[data-fill="true"]{background:color-mix(in srgb,var(--kit-tone,var(--kit-ink-3)) 7%,transparent)}
.kit-chip[data-dashed="true"]{border-style:dashed}
.kit-quote{margin-top:8px;padding:4px 8px;border:1px solid var(--kit-l1);border-radius:6px;background:var(--kit-surface);color:var(--kit-ink-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}

/* Keep labels at ordinary sidebar widths; only the tightest layout drops them. */
@container kit-box (max-width:340px){.kit-tiles{gap:4px}.kit-tile{padding:7px 5px}.kit-tile-top{gap:4px}.kit-tile-label{font-size:11px}}
@container kit-box (max-width:280px){.kit-tile{align-items:center}.kit-tile-top svg{padding:2px}.kit-tile-label{display:none}.kit-header{gap:5px}.kit-views button{padding-inline:6px}}
@container kit-box (max-width:300px){.kit-header .kit-summary{display:none}}
@media (hover:none){.kit-icon-button{min-width:30px;min-height:30px}}
@keyframes kit-spin{to{transform:rotate(360deg)}}
@keyframes kit-pulse{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes kit-shimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}
@keyframes kit-rise{from{opacity:.42;transform:translateY(-4px)}to{opacity:1;transform:none}}
@keyframes kit-drop{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}
/* Motion is decoration: every state is also written in words. */
@media (prefers-reduced-motion: reduce){
  :where(.kit-root,.kit-float),:where(.kit-root,.kit-float) :where(*,*::before,*::after){animation:none!important;transition:none!important}
}
`

    /** A stylesheet written with `kit-` names, under this card's own prefix. */
    const kitCss = text => text.replace(/\bkit-/gu, `${P}-`)

    function readStored(key) {
      try { return window.localStorage.getItem(key) } catch { return null }
    }

    function writeStored(key, value) {
      try { window.localStorage.setItem(key, value) } catch { /* storage is off; the choice lasts this page */ }
    }

    /** The kinds of activity a reader has hidden, kept across reloads: [hidden, toggle]. */
    function useHidden(key, kinds, initial = []) {
      const [hidden, setHidden] = useState(() => {
        try {
          const stored = readStored(key)
          const list = stored === null ? initial : JSON.parse(stored)
          return new Set(Array.isArray(list) ? list.filter(kind => kinds.includes(kind)) : initial)
        } catch { return new Set(initial) }
      })
      const toggle = useCallback(kind => setHidden((previous) => {
        const next = new Set(previous)
        if (next.has(kind)) next.delete(kind)
        else next.add(kind)
        writeStored(key, JSON.stringify([...next]))
        return next
      }), [key])
      return [hidden, toggle]
    }

    function Icon({ size = 14, d, children, className, ...rest }) {
      return h('svg', { className: `${P}-icon${className ? ` ${className}` : ''}`, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, ...rest },
        d ? h('path', { d }) : null, children)
    }

    /** The header's view switch, as underlined words: `views` is [{ key, label, title?, badge?, dot? }]. */
    function ViewTabs({ views, value, onChange, label }) {
      return h('div', { className: `${P}-views`, role: 'tablist', 'aria-label': label },
        views.map(view => h('button', {
          key: view.key,
          type: 'button',
          role: 'tab',
          'aria-selected': value === view.key ? 'true' : 'false',
          title: view.title,
          onClick: () => onChange(view.key),
        },
        view.label,
        view.badge ? h('span', { className: `${P}-badge` }, view.badge) : null,
        view.dot ? h('span', { className: `${P}-new-dot`, 'aria-hidden': true }) : null)))
    }

    /** An either-or control: `options` is [{ key, label, title?, icon?, disabled? }]. */
    function Segment({ options, value, onChange, label, title }) {
      return h('div', { className: `${P}-segment`, role: 'group', 'aria-label': label, title },
        options.map(option => h('button', {
          key: option.key,
          type: 'button',
          'aria-pressed': value === option.key ? 'true' : 'false',
          'aria-label': option.title,
          disabled: option.disabled === true,
          onClick: () => onChange(option.key),
        }, option.icon ?? null, option.label)))
    }

    /** One kind of activity as a neutral tile: its glyph, its count, its name. A click hides or shows the kind. */
    function Tile({ tone, icon, count, label, title, shown, onToggle }) {
      return h('button', {
        type: 'button',
        className: `${P}-tile`,
        'data-tone': tone,
        'data-off': shown ? undefined : 'true',
        'data-empty': count === 0 ? 'true' : undefined,
        'aria-pressed': shown ? 'true' : 'false',
        title,
        onClick: onToggle,
      },
      h('span', { className: `${P}-tile-top` }, icon, h('span', { className: `${P}-tile-count` }, String(count))),
      h('span', { className: `${P}-tile-label` }, label))
    }

    /** The heading over one day of a timeline, with how many rows it holds. */
    function DayHead({ label, count }) {
      return h('h3', { className: `${P}-day` }, label, h('span', { className: `${P}-day-count` }, String(count)))
    }

    // ==== side-card kit: end ======================================================
      const TAB_ID = 'dsh-context-panel:context'
      const POLL_MS = 2500
      const VIEW_KEY = 'dsh-context-panel:card-view'
      const HIDDEN_TOOLS_KEY = 'dsh-context-panel:tools-hidden'
      const HIDDEN_SKILLS_KEY = 'dsh-context-panel:skills-hidden'
      const TOOL_KINDS = ['builtin', 'plugin', 'mcp', 'other']
      const SKILL_KINDS = ['project', 'user', 'plugin', 'connector', 'builtin', 'custom', 'other']
      const TOOL_TONE = { builtin: 'accent', plugin: 'done', mcp: 'ok', other: 'neutral' }
      const SKILL_TONE = { project: 'ok', custom: 'ok', plugin: 'done', connector: 'done', user: 'accent', builtin: 'accent', other: 'neutral' }
      const ICON = {
        tool: 'm14 6 4 4M3 21l6-6M14 3a6 6 0 0 0-7 7l-4 4 7 7 4-4a6 6 0 0 0 7-7l-4 4-7-7 4-4Z',
        skills: 'M12 3 3 7.5 12 12l9-4.5L12 3ZM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5',
        builtin: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 9l3 3-3 3M13 15h3',
        plugin: 'M12 3.4 20 7.7v8.6L12 20.6 4 16.3V7.7zM4 7.7 12 12l8-4.3M12 12v8.6',
        mcp: 'M12 2v4M8 6h8v4a4 4 0 0 1-8 0zM12 14v8M9 19h6',
        other: 'M5 12h.01M12 12h.01M19 12h.01',
        project: 'M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z',
        user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20a8 8 0 0 1 16 0',
        connector: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
        custom: 'M12 3v18M3 12h18',
        search: 'M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM16 16l4 4',
        chevron: 'm6 9 6 6 6-6',
        refresh: 'M20 11a8 8 0 1 0-2.3 6.7M20 5v6h-6',
        arrow: 'M5 12h14m-6-6 6 6-6 6',
      }

      const toolKindOf = item => (typeof item?.kind === 'string' && Object.hasOwn(TOOL_TONE, item.kind) ? item.kind : 'other')
      const skillKindOf = item => (typeof item?.kind === 'string' && Object.hasOwn(SKILL_TONE, item.kind) ? item.kind : 'other')

      function matchesQuery(item, query, t) {
        const needle = query.trim().toLowerCase()
        if (needle === '') return true
        const haystack = `${item.name}\n${item.description ?? ''}\n${originLabel(item.origin, t)}\n${(item.groups ?? []).join(' ')}`.toLowerCase()
        return haystack.includes(needle)
      }

      /** The tab glyph: the Context Panel's stacked layers. */
      function TabGlyph(size = 16) {
        const s = typeof size === 'number' ? size : 16
        return h('span', { className: `${P}-tab-glyph`, 'aria-hidden': true },
          h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
            h('path', { d: 'M12 3 3 7.5 12 12l9-4.5L12 3Z', fill: 'currentColor', fillOpacity: 0.1 }),
            h('path', { d: 'm3 12 9 4.5 9-4.5' }),
            h('path', { d: 'm3 16.5 9 4.5 9-4.5', opacity: 0.55 })))
      }

      /** Poll the session's usage while the card is visible and the window is in front. */
      function useUsage(sessionId, visible) {
        // The snapshot is tagged with the session it belongs to, so switching
        // sessions never shows the previous session's tools for a frame.
        const [snapshot, setSnapshot] = useState(null)
        const alive = useRef(true)
        const target = useRef(sessionId)
        target.current = sessionId
        const sequence = useRef(0)

        const load = useCallback(async ({ force = false } = {}) => {
          const id = target.current
          if (typeof id !== 'string' || id === '') return
          const seq = ++sequence.current
          try {
            const value = await call('usage/state', { sessionId: id, force })
            if (!alive.current || sequence.current !== seq || target.current !== id) return
            setSnapshot({ id, data: value, error: null })
          } catch (failure) {
            if (!alive.current || sequence.current !== seq || target.current !== id) return
            const message = failure instanceof Error ? failure.message : String(failure)
            setSnapshot(current => current !== null && current.id === id
              ? { ...current, error: message }
              : { id, data: null, error: message })
          }
        }, [])

        useEffect(() => {
          alive.current = true
          return () => { alive.current = false }
        }, [])

        useEffect(() => {
          // A new session view starts a fresh answer: earlier in-flight replies are dropped.
          sequence.current += 1
          if (!visible || typeof sessionId !== 'string' || sessionId === '') return undefined
          load({ force: true })
          const timer = setInterval(() => {
            if (document.visibilityState === 'visible') load()
          }, POLL_MS)
          const onFocus = () => load()
          window.addEventListener('focus', onFocus)
          return () => {
            clearInterval(timer)
            window.removeEventListener('focus', onFocus)
          }
        }, [visible, sessionId, load])

        const reload = useCallback(() => load({ force: true }), [load])
        const current = snapshot !== null && snapshot.id === sessionId ? snapshot : null
        return { data: current === null ? null : current.data, error: current === null ? null : current.error, reload }
      }

      /** One expandable tool or skill block with description, call-share bar, metadata and detail drawer. */
      function ItemCard({ item, section, totalCalls, maxCalls, open, onToggle, t, onOpen }) {
        const isTools = section === 'tools'
        const kind = isTools ? toolKindOf(item) : skillKindOf(item)
        const tone = isTools ? TOOL_TONE[kind] : SKILL_TONE[kind]
        const pct = totalCalls > 0 ? Math.max(1, Math.round((item.calls / totalCalls) * 100)) : 0
        const barWidth = maxCalls > 0 ? Math.max(6, Math.round((item.calls / maxCalls) * 100)) : 0
        const groups = Array.isArray(item.groups) ? item.groups : []
        const status = isTools
          ? (item.restricted === true ? { label: t('card.restricted'), tone: 'warn' }
            : item.gone === true ? { label: t('card.outOfContext'), tone: 'warn' }
              : item.unknown === true ? { label: t('card.status.unknown'), tone: 'neutral' }
                : { label: t('card.status.available'), tone: 'ok', quiet: true })
          : (item.hidden === true ? { label: t('card.hiddenNow'), tone: 'warn' }
            : item.gone === true ? { label: t('card.notInCatalog'), tone: 'warn' }
              : item.unknown === true ? { label: t('card.status.unknown'), tone: 'neutral' }
                : { label: t('card.status.listed'), tone: 'ok', quiet: true })
        const hasKind = typeof item.kind === 'string' && item.kind !== ''
        const kindLabel = hasKind ? t(`kind.${item.kind}`) : null
        const originName = originLabel(item.origin, t)
        const sourceText = originName !== '' && originName !== kindLabel ? originName : null
        const tokens = typeof item.tokens === 'number' && item.tokens > 0 ? item.tokens : null
        const desc = typeof item.description === 'string' && item.description.trim() !== '' ? item.description.trim() : ''
        const sectionName = t(`section.${section}`)
        const spokenParts = [kindLabel, sourceText, status.quiet ? null : status.label].filter(Boolean)
        const metaText = spokenParts.length === 0 ? '' : ', ' + spokenParts.join(', ')
        const ariaLabel = t('card.row.aria', { name: item.name, count: item.calls, meta: metaText })
        const countTitle = t(isTools
          ? (item.calls === 1 ? 'card.calls.one' : 'card.calls.other')
          : (item.calls === 1 ? 'card.loads.one' : 'card.loads.other'), { count: item.calls })
        const shownGroups = groups.slice(0, 2)
        const extraGroups = groups.length - shownGroups.length
        const sourceDisplay = [kindLabel, sourceText].filter(Boolean).join(' · ')

        return h('li', { className: `${P}-card`, 'data-tone': tone, 'data-open': open ? 'true' : undefined },
          h('button', {
            type: 'button',
            className: `${P}-card-main`,
            'aria-expanded': open ? 'true' : 'false',
            'aria-label': ariaLabel,
            onClick: onToggle,
          },
            h('span', { className: `${P}-card-heading` },
              h('span', { className: `${P}-card-name`, 'data-mono': isTools ? 'true' : undefined }, item.name),
              h('span', { className: `${P}-card-right` },
                h('span', { className: `${P}-count-pill`, title: countTitle }, `×${item.calls}`),
                h('span', { className: `${P}-card-chevron`, 'aria-hidden': true }, h(Icon, { size: 12, d: ICON.chevron })))),
            open || desc === '' ? null : h('span', { className: `${P}-card-desc` }, desc),
            h('span', { className: `${P}-bar`, 'aria-hidden': true }, h('span', { style: { width: `${barWidth}%` } })),
            h('span', { className: `${P}-card-foot` },
              h('span', { className: `${P}-card-chips` },
                kindLabel === null ? null : h('span', { className: `${P}-origin-badge` }, kindLabel),
                isTools && sourceText !== null ? h('span', { className: `${P}-chip` }, sourceText) : null,
                !isTools ? shownGroups.map(group => h('span', { key: group, className: `${P}-chip` }, group)) : null,
                !isTools && extraGroups > 0 ? h('span', { className: `${P}-chip` }, `+${extraGroups}`) : null,
                status.quiet ? null : h('span', { className: `${P}-chip`, 'data-tone': status.tone }, status.label)),
              h('span', { className: `${P}-card-stats` },
                isTools && totalCalls > 0 ? h('span', { className: `${P}-stat-pct` }, `${pct}%`) : null,
                isTools && totalCalls > 0 && tokens !== null ? h('span', { className: `${P}-stat-sep`, 'aria-hidden': true }, '·') : null,
                tokens === null ? null : h('span', { className: `${P}-stat-tok` }, t('card.tokens.short', { tokens: formatTokens(tokens) }))))),
          open ? h('div', { className: `${P}-card-open` },
            h('p', { className: `${P}-card-deck`, 'data-muted': desc === '' ? 'true' : undefined }, desc === '' ? t('card.noDescription') : desc),
            h('dl', { className: `${P}-kv` },
              sourceDisplay === '' ? null : h('div', { className: `${P}-kv-row` },
                h('dt', null, t('card.detail.source')),
                h('dd', null, sourceDisplay)),
              h('div', { className: `${P}-kv-row` },
                h('dt', null, t('card.detail.usage')),
                h('dd', null, t(isTools ? 'card.share.calls' : 'card.share.loads', { calls: item.calls, pct, total: totalCalls }))),
              tokens === null ? null : h('div', { className: `${P}-kv-row` },
                h('dt', null, t('card.detail.cost')),
                h('dd', null, t(isTools ? 'card.tokens.req' : 'card.tokens.catalog', { tokens: formatTokens(tokens) }))),
              isTools && typeof item.layer === 'string' && item.layer !== '' ? h('div', { className: `${P}-kv-row` },
                h('dt', null, t('card.detail.layer')),
                h('dd', null, t(`card.layer.${item.layer}`))) : null,
              !isTools && groups.length > 0 ? h('div', { className: `${P}-kv-row` },
                h('dt', null, t('card.detail.groups')),
                h('dd', null, groups.join(' · '))) : null,
              h('div', { className: `${P}-kv-row` },
                h('dt', null, t('card.detail.status')),
                h('dd', { 'data-tone': status.tone }, status.label))),
            h('div', { className: `${P}-card-actions` },
              h('button', {
                type: 'button',
                className: `${P}-button ${P}-open-btn`,
                'data-size': 'small',
                onClick: onOpen,
              }, t('card.open.section', { section: sectionName }), h(Icon, { size: 12, d: ICON.arrow })))) : null)
      }

      function makeCard(ctx, bound) {
        const openPage = pageOpener(ctx)
        return function ContextCard({ sessionId, visible }) {
          const t = bound
          const usage = useUsage(sessionId, visible !== false)
          const [view, setViewState] = useState(() => readStored(VIEW_KEY) === 'skills' ? 'skills' : 'tools')
          const [spinning, setSpinning] = useState(false)
          const [query, setQuery] = useState('')
          const [openName, setOpenName] = useState(null)
          const [hiddenTools, toggleToolKind] = useHidden(HIDDEN_TOOLS_KEY, TOOL_KINDS, [])
          const [hiddenSkills, toggleSkillKind] = useHidden(HIDDEN_SKILLS_KEY, SKILL_KINDS, [])
          const spinTimer = useRef(null)
          const cardAlive = useRef(true)
          const setView = useCallback(next => {
            setViewState(next)
            setQuery('')
            setOpenName(null)
            writeStored(VIEW_KEY, next)
          }, [])

          useEffect(() => {
            setQuery('')
            setOpenName(null)
          }, [sessionId])

          useEffect(() => {
            cardAlive.current = true
            return () => {
              cardAlive.current = false
              if (spinTimer.current !== null) {
                clearTimeout(spinTimer.current)
                spinTimer.current = null
              }
            }
          }, [])

          if (typeof sessionId !== 'string' || sessionId === '') {
            return h('div', { className: `${P}-root` },
              h('div', { className: `${P}-empty` }, TabGlyph(28), h('p', { className: `${P}-empty-title` }, t('card.noSession'))))
          }

          const data = usage.data
          const tools = data?.tools ?? null
          const skills = data?.skills ?? null
          const contextTools = data?.context?.tools ?? null
          const contextSkills = data?.context?.skills ?? null
          const available = contextTools === null ? null : contextTools.available
          const listed = contextSkills === null ? null : contextSkills.listed
          const isTools = view === 'tools'
          const activeTotal = isTools ? available : listed
          const activeTokens = isTools ? (contextTools?.tokens ?? 0) : (contextSkills?.tokens ?? 0)
          const activeBucket = data === null ? null : (isTools ? tools : skills)
          const items = activeBucket === null ? [] : activeBucket.used
          const totalCalls = activeBucket === null ? 0 : activeBucket.calls
          const maxCalls = items.reduce((top, item) => Math.max(top, item.calls), 0)

          // Per-origin counts for the interactive filter tiles.
          const kindStats = {}
          for (const item of items) {
            const kind = isTools ? toolKindOf(item) : skillKindOf(item)
            const bucket = kindStats[kind] ?? (kindStats[kind] = { count: 0, calls: 0 })
            bucket.count += 1
            bucket.calls += item.calls
          }

          const toolTileKinds = kindStats.other?.count > 0 ? TOOL_KINDS : ['builtin', 'plugin', 'mcp']
          const skillTileKinds = SKILL_KINDS.filter(kind => (kindStats[kind]?.count ?? 0) > 0)
          const activeTiles = data === null || items.length === 0
            ? []
            : isTools
              ? toolTileKinds
              : (skillTileKinds.length >= 2 ? skillTileKinds : [])
          const hiddenSet = isTools ? hiddenTools : hiddenSkills
          const toggleKind = isTools ? toggleToolKind : toggleSkillKind

          const kindFiltered = activeTiles.length === 0
            ? items
            : items.filter(item => !hiddenSet.has(isTools ? toolKindOf(item) : skillKindOf(item)))
          const shown = kindFiltered.filter(item => matchesQuery(item, query, t))
          const shownCalls = shown.reduce((sum, item) => sum + item.calls, 0)
          const hiddenCount = items.length - kindFiltered.length
          const coveragePct = activeTotal !== null && activeTotal > 0
            ? Math.min(100, Math.round((activeBucket?.distinct ?? 0) / activeTotal * 100))
            : 0

          const summaryText = data === null
            ? null
            : isTools
              ? available === null
                ? t(tools.distinct === 1 ? 'card.tools.summaryAlone.one' : 'card.tools.summaryAlone.other', { used: tools.distinct })
                : t('card.tools.summary', { used: tools.distinct, total: available })
              : listed === null
                ? t(skills.distinct === 1 ? 'card.skills.summaryAlone.one' : 'card.skills.summaryAlone.other', { used: skills.distinct })
                : t('card.skills.summary', { used: skills.distinct, total: listed })
          const summaryTitle = data === null
            ? undefined
            : isTools
              ? (available === null ? undefined : t('card.tools.summaryTitle', { used: tools.distinct, total: available }))
              : (listed === null ? undefined : t('card.skills.summaryTitle', { used: skills.distinct, total: listed }))

          const openSection = () => openPage(view)
          const refresh = () => {
            setSpinning(true)
            usage.reload().finally(() => {
              if (!cardAlive.current) return
              if (spinTimer.current !== null) clearTimeout(spinTimer.current)
              spinTimer.current = setTimeout(() => {
                spinTimer.current = null
                setSpinning(false)
              }, 400)
            })
          }

          const onHeaderKeyDown = event => {
            if (event.target?.getAttribute?.('role') !== 'tab') return
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            setView(isTools ? 'skills' : 'tools')
          }

          const sectionStats = data === null ? '' : [
            t(isTools ? (totalCalls === 1 ? 'card.calls.one' : 'card.calls.other') : (totalCalls === 1 ? 'card.loads.one' : 'card.loads.other'), { count: totalCalls }),
            activeTokens > 0 ? t('card.tokens.short', { tokens: formatTokens(activeTokens) }) : null,
          ].filter(Boolean).join(' · ')

          let body
          if (data === null) {
            body = usage.error === null
              ? h('div', { className: `${P}-skeleton`, role: 'status', 'aria-label': t('card.loading') }, [0, 1, 2].map(index => h('span', { key: index })))
              : h('div', { className: `${P}-empty`, role: 'alert' },
                h('p', { className: `${P}-empty-title` }, t('card.error.title')),
                h('p', { className: `${P}-empty-hint` }, t('card.error.load', { message: usage.error })))
          } else if (items.length === 0) {
            body = h('div', { className: `${P}-empty` },
              TabGlyph(28),
              h('p', { className: `${P}-empty-title` }, t(`card.${view}.emptyTitle`)),
              h('p', { className: `${P}-empty-hint` }, t(`card.${view}.emptyHint`)))
          } else {
            const listContent = kindFiltered.length === 0
              ? h('p', { className: `${P}-blank` }, t('card.filter.allHidden'))
              : shown.length === 0
                ? h('p', { className: `${P}-blank` }, t('card.search.none', { query }))
                : h('ul', { className: `${P}-list` },
                  shown.map(item => h(ItemCard, {
                    key: item.name,
                    item,
                    section: view,
                    totalCalls,
                    maxCalls,
                    open: openName === item.name,
                    onToggle: () => setOpenName(current => current === item.name ? null : item.name),
                    t,
                    onOpen: openSection,
                  })))
            body = h('div', { className: `${P}-scroll` },
              h('div', { className: `${P}-list-wrap` },
                items.length > 5 || query !== '' ? h('label', { className: `${P}-search` },
                  h(Icon, { size: 13, d: ICON.search }),
                  h('input', {
                    value: query,
                    placeholder: t(`card.search.${view}`),
                    'aria-label': t(`card.search.${view}`),
                    onChange: event => setQuery(event.target.value),
                    onKeyDown: event => { if (event.key === 'Escape') setQuery('') },
                  })) : null,
                h('section', { className: `${P}-section`, 'data-tone': isTools ? 'accent' : 'ok' },
                  h('header', { className: `${P}-section-head` },
                    h('span', { className: `${P}-section-mark`, 'aria-hidden': true }, h(Icon, { size: 13, d: isTools ? ICON.tool : ICON.skills })),
                    h('span', { className: `${P}-eyebrow` }, t(`card.${view}.title`)),
                    h('span', { className: `${P}-section-count`, title: summaryTitle }, sectionStats)),
                  activeTotal !== null && activeTotal > 0
                    ? h('div', { className: `${P}-meter`, 'aria-hidden': true }, h('span', { style: { width: `${coveragePct}%` } }))
                    : null,
                  listContent)))
          }

          const groups = contextSkills?.groups ?? []
          const hiddenNote = hiddenCount > 0 ? t('card.filter.hiddenCount', { count: hiddenCount }) : null
          const foot = data === null
            ? t('card.foot.note')
            : !isTools && contextSkills !== null
              ? [
                contextSkills.preset === 'all'
                  ? t('card.foot.groupsAll')
                  : groups.length === 0
                    ? t('card.foot.groupsNone')
                    : t('card.foot.groups', { groups: groups.join(' + ') }),
                hiddenNote,
              ].filter(Boolean).join(' · ')
              : items.length === 0
                ? t('card.foot.note')
                : [
                  t(shown.length === 1
                    ? (isTools ? 'card.foot.toolsOne' : 'card.foot.skillsOne')
                    : (isTools ? 'card.foot.toolsOther' : 'card.foot.skillsOther'), { shown: shown.length, calls: shownCalls }),
                  hiddenNote,
                ].filter(Boolean).join(' · ')

          return h('div', { className: `${P}-root` },
            h('div', { className: `${P}-header`, onKeyDown: onHeaderKeyDown },
              h(ViewTabs, {
                label: t('card.view.label'),
                value: view,
                onChange: setView,
                views: [
                  { key: 'tools', label: t('card.view.tools'), badge: data === null ? null : String(tools.distinct) },
                  { key: 'skills', label: t('card.view.skills'), badge: data === null ? null : String(skills.distinct) },
                ],
              }),
              h('span', { className: `${P}-summary`, title: summaryTitle },
                summaryText === null ? null : h('span', { className: `${P}-summary-main` }, summaryText),
                data !== null && activeTokens > 0 ? h('span', { className: `${P}-summary-sep`, 'aria-hidden': true }, '·') : null,
                data !== null && activeTokens > 0 ? h('span', { className: `${P}-summary-tok` }, t('card.tokens.short', { tokens: formatTokens(activeTokens) })) : null),
              h('button', {
                type: 'button',
                className: `${P}-icon-button`,
                title: t('card.refresh'),
                'aria-label': t('card.refresh'),
                'aria-busy': spinning ? 'true' : undefined,
                'data-spin': spinning ? 'true' : undefined,
                onClick: refresh,
              }, h(Icon, { size: 14, d: ICON.refresh }))),
            usage.error !== null && data !== null
              ? h('div', { className: `${P}-banner`, 'data-tone': 'danger', role: 'alert' }, h('span', null, t('card.error.load', { message: usage.error })))
              : null,
            activeTiles.length === 0
              ? null
              : h('div', { className: `${P}-tiles`, role: 'group', 'aria-label': t('card.filter.label') },
                activeTiles.map(kind => {
                  const stat = kindStats[kind] ?? { count: 0, calls: 0 }
                  const isOff = hiddenSet.has(kind)
                  const label = t(`kind.${kind}`)
                  const hint = t(isTools ? 'card.filter.hint' : 'card.filter.skillsHint', { count: stat.count, calls: stat.calls })
                  return h(Tile, {
                    key: kind,
                    tone: isTools ? TOOL_TONE[kind] : SKILL_TONE[kind],
                    icon: h(Icon, { size: 12, d: ICON[kind] ?? ICON.other }),
                    count: stat.count,
                    label,
                    title: `${label} — ${hint} · ${t(isOff ? 'card.filter.show' : 'card.filter.hide')}`,
                    shown: !isOff,
                    onToggle: () => toggleKind(kind),
                  })
                })),
            h('div', { className: `${P}-body`, 'data-pinned': data !== null && items.length > 0 ? 'true' : undefined }, body),
            h('div', { className: `${P}-foot` },
              h('span', { className: `${P}-foot-text`, title: !isTools && groups.length > 0 ? groups.join(' + ') : undefined }, foot),
              h('button', {
                type: 'button',
                className: `${P}-link`,
                title: t('card.open.section', { section: t(`section.${view}`) }),
                'aria-label': t('card.open.section', { section: t(`section.${view}`) }),
                onClick: openSection,
              }, t('card.open'), h(Icon, { size: 12, d: ICON.arrow }))))
        }
      }

      const OWN_CSS = `
/* Identity hue and semantic origin palette — light and dark tuned for >=4.5:1 contrast. */
.${P}-root,.${P}-tab-glyph{--${P}-brand:#3d6fbf;--${P}-ease:cubic-bezier(.22,1,.36,1);--${P}-builtin:#2867bc;--${P}-plugin:#7950ad;--${P}-mcp:#087968;--${P}-other:#64748b}
[data-ds-dark-theme] :is(.${P}-root,.${P}-tab-glyph){--${P}-brand:#93bdf2;--${P}-builtin:#8cbcff;--${P}-plugin:#c8a6ff;--${P}-mcp:#6edbc3;--${P}-other:#94a3b8}
.${P}-tab-glyph{display:inline-flex;align-items:center;justify-content:center;color:var(--${P}-brand)}
.${P}-root :is(.${P}-section,.${P}-card,.${P}-tile)[data-tone="accent"]{--${P}-tone:var(--${P}-builtin)}
.${P}-root :is(.${P}-section,.${P}-card,.${P}-tile)[data-tone="done"]{--${P}-tone:var(--${P}-plugin)}
.${P}-root :is(.${P}-section,.${P}-card,.${P}-tile)[data-tone="ok"]{--${P}-tone:var(--${P}-mcp)}
.${P}-root :is(.${P}-section,.${P}-card,.${P}-tile)[data-tone="neutral"]{--${P}-tone:var(--${P}-other)}
.${P}-root :is(.${P}-section,.${P}-card,.${P}-tile)[data-tone]{--${P}-tone-ink:color-mix(in srgb,var(--${P}-tone) 76%,var(--${P}-ink))}

/* Header summary: brand-tinted coverage ratio + quiet token footprint. */
.${P}-summary{display:flex;align-items:baseline;justify-content:flex-end;gap:5px;min-width:0;overflow:hidden;font-variant-numeric:tabular-nums}
.${P}-summary-main{color:var(--${P}-ink-2);font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.${P}-summary-sep,.${P}-summary-tok{flex:none;color:var(--${P}-ink-3);white-space:nowrap}
@container ${P}-box (max-width:340px){.${P}-summary-sep,.${P}-summary-tok{display:none}}

/* Filter tiles: match Memory & Sessions tactile feel with crisp press scale. */
.${P}-root .${P}-tile{transition:background-color 150ms var(--${P}-ease),border-color 150ms var(--${P}-ease),transform 140ms var(--${P}-ease),opacity 150ms var(--${P}-ease)}
.${P}-root .${P}-tile:not([data-off="true"]){background:var(--${P}-surface);border-color:var(--${P}-l2)}
@media (hover:hover) and (pointer:fine){
  .${P}-root .${P}-tile:not([data-off="true"]):hover{background:color-mix(in srgb,var(--${P}-tone) 8%,var(--${P}-base));border-color:color-mix(in srgb,var(--${P}-tone) 34%,var(--${P}-l2))}
}
.${P}-root .${P}-tile:active,.${P}-icon-button:active,.${P}-open-btn:active,.${P}-link:active{transform:scale(0.97)}

/* Search bar & section header + 3px coverage meter (aligned with Memory side card). */
.${P}-list-wrap{padding:14px var(--${P}-gutter) 16px}
.${P}-search{display:flex;align-items:center;gap:8px;height:34px;margin-bottom:14px;padding:0 10px;border:1px solid var(--${P}-l2);border-radius:var(--${P}-control-radius,8px);background:var(--${P}-layer);color:var(--${P}-ink-2);transition:border-color 150ms var(--${P}-ease),box-shadow 150ms var(--${P}-ease)}
.${P}-search:focus-within{border-color:var(--${P}-accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--${P}-accent) 12%,transparent)}
.${P}-search input{flex:1;min-width:0;height:100%;padding:0;border:0;outline:0;background:transparent;color:var(--${P}-ink);font:400 13px/20px var(--${P}-family)}
.${P}-search input::placeholder{color:var(--${P}-ink-3);opacity:1}
.${P}-section-head{display:flex;align-items:center;gap:8px;min-height:28px}
.${P}-section-head .${P}-eyebrow{color:var(--${P}-ink);font-size:13px;font-weight:650}
.${P}-section-mark{display:inline-flex;padding:4px;border-radius:6px;background:color-mix(in srgb,var(--${P}-tone) 15%,transparent);color:var(--${P}-tone-ink)}
.${P}-section-count{margin-left:auto;font:var(--${P}-font-meta);font-variant-numeric:tabular-nums;color:var(--${P}-tone-ink);white-space:nowrap}
.${P}-meter{height:3px;margin:6px 0 10px;border-radius:2px;background:var(--${P}-l1);overflow:hidden}
.${P}-meter span{display:block;height:100%;border-radius:2px;background:color-mix(in srgb,var(--${P}-tone) 88%,transparent);transition:width 240ms var(--${P}-ease)}
.${P}-blank{margin:12px 2px;font:var(--${P}-font-small);color:var(--${P}-ink-2)}

/* Rich expandable item cards (Memory NoteCard elevation & typographic rhythm). */
.${P}-list{list-style:none;margin:0;padding:0;border:1px solid var(--${P}-l2);border-radius:var(--${P}-radius);background:var(--${P}-layer);box-shadow:var(--${P}-panel-shadow);overflow:hidden}
.${P}-list>li+li{border-top:1px solid var(--${P}-l1)}
.${P}-card{position:relative;transition:background-color 150ms var(--${P}-ease)}
.${P}-card[data-open="true"]{background:color-mix(in srgb,var(--${P}-tone) 4%,var(--${P}-layer))}
.${P}-card-main{display:flex;flex-direction:column;gap:6px;width:100%;padding:12px 13px;border:0;background:transparent;text-align:left;color:var(--${P}-ink);cursor:pointer;transition:background-color var(--${P}-feedback) ease}
@media (hover:hover) and (pointer:fine){
  .${P}-card-main:hover{background:color-mix(in srgb,var(--${P}-tone) 5%,transparent)}
  .${P}-card-main:hover .${P}-card-chevron{color:var(--${P}-tone-ink)}
}
.${P}-card-main:active{background:color-mix(in srgb,var(--${P}-tone) 9%,transparent)}
.${P}-card-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;width:100%}
.${P}-card-name{min-width:0;font:650 13.5px/20px var(--${P}-family);color:var(--${P}-ink);overflow-wrap:anywhere}
.${P}-card-name[data-mono="true"]{font-family:var(--${P}-mono);font-size:12.5px;font-weight:600;line-height:19px}
.${P}-card-right{flex:none;display:inline-flex;align-items:center;gap:6px}
.${P}-count-pill{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:5px;background:color-mix(in srgb,var(--${P}-tone) 11%,transparent);color:var(--${P}-tone-ink);font:600 12px/18px var(--${P}-mono);font-variant-numeric:tabular-nums}
.${P}-card-chevron{flex:none;display:inline-flex;color:var(--${P}-ink-3);transition:transform 165ms var(--${P}-ease),color 140ms var(--${P}-ease)}
.${P}-card[data-open="true"] .${P}-card-chevron{transform:rotate(180deg);color:var(--${P}-tone-ink)}
.${P}-card-desc{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;font:400 12.5px/19px var(--${P}-family);color:var(--${P}-ink-2)}
.${P}-bar{display:block;width:100%;height:2.5px;border-radius:2px;background:color-mix(in srgb,var(--${P}-ink) 6%,transparent);overflow:hidden}
.${P}-bar>span{display:block;height:100%;border-radius:2px;background:color-mix(in srgb,var(--${P}-tone) 70%,transparent);transition:width 240ms var(--${P}-ease)}
.${P}-card-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;width:100%}
.${P}-card-chips{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0}
.${P}-origin-badge{display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:5px;background:color-mix(in srgb,var(--${P}-tone) 11%,transparent);color:var(--${P}-tone-ink);font:600 11px/18px var(--${P}-family);white-space:nowrap}
.${P}-card-chips .${P}-chip{height:20px;padding:0 6px;font-size:11px;line-height:18px;border-radius:5px;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${P}-card-stats{flex:none;display:inline-flex;align-items:center;gap:4px;font:var(--${P}-font-meta);font-size:11px;font-variant-numeric:tabular-nums;color:var(--${P}-ink-3);white-space:nowrap}
.${P}-stat-pct{font-weight:600;color:var(--${P}-ink-2)}

/* Expanded detail drawer. */
.${P}-card-open{margin:0 13px;padding:10px 0 13px;border-top:1px solid var(--${P}-l1)}
.${P}-card:not(:has(> .${P}-card-main:focus-visible)) > .${P}-card-open{animation:${P}-rise 170ms var(--${P}-ease-out) backwards}
.${P}-card-main:focus-visible .${P}-card-chevron{transition:none}
.${P}-card-deck{margin:0 0 10px;font:400 12.5px/19px var(--${P}-family);color:var(--${P}-ink-2);overflow-wrap:anywhere}
.${P}-card-deck[data-muted="true"]{font-style:italic;color:var(--${P}-ink-3)}
.${P}-kv{display:grid;gap:5px;margin:0;padding:8px 10px;border-radius:var(--${P}-control-radius,8px);background:var(--${P}-base);border:1px solid var(--${P}-l1)}
.${P}-kv-row{display:flex;align-items:baseline;justify-content:space-between;gap:10px;min-width:0;font:var(--${P}-font-meta)}
.${P}-kv-row dt{flex:none;color:var(--${P}-ink-3)}
.${P}-kv-row dd{margin:0;min-width:0;text-align:right;color:var(--${P}-ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.${P}-kv-row dd[data-tone="ok"]{color:color-mix(in srgb,var(--${P}-ok) 80%,var(--${P}-ink));font-weight:500}
.${P}-kv-row dd[data-tone="warn"]{color:var(--${P}-warn);font-weight:600}
.${P}-card-actions{display:flex;justify-content:flex-end;margin-top:10px}
.${P}-open-btn{display:inline-flex;align-items:center;gap:5px;min-height:30px;border-radius:var(--${P}-control-radius,8px);transition:background-color 150ms var(--${P}-ease),border-color 150ms var(--${P}-ease),transform 140ms var(--${P}-ease)}

/* Footer link. */
.${P}-link{flex:none;display:inline-flex;align-items:center;gap:4px;padding:0;border:0;background:transparent;color:var(--${P}-accent);font:var(--${P}-font-meta);font-weight:600;white-space:nowrap;cursor:pointer;border-radius:4px;transition:color 140ms var(--${P}-ease),transform 140ms var(--${P}-ease)}
@media (hover:hover) and (pointer:fine){
  .${P}-link:hover{color:var(--${P}-selected-ink)}
}
`

      const CSS = `${kitCss(KIT_CSS)}${OWN_CSS}`
      return { makeCard, TabGlyph, CSS, TAB_ID }
    })()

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
        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.dataset.contextPanelCard = ''
          tag.textContent = contextCard.CSS
          document.head.appendChild(tag)
          return () => { tag.remove() }
        }, 'context-panel: card styles')
        const t = ctx.locale.bind(NS)
        const Page = makePage(t)
        const ComposerSkills = makeComposerChip(ctx, t)
        const ContextCard = contextCard.makeCard(ctx, t)

        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'dsh-context-panel',
          order: 50,
          locale: NS,
          inject: sessionId => ({ contextPanelSessionId: sessionId }),
        }, ComposerSkills))

        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, Page))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 30, label: () => t('title'), locale: NS,
        }, props => h('span', { className: 'dcp-sidebar-icon' }, h(PanelIcon, { size: typeof props?.size === 'number' ? props.size : undefined }))))

        // The Context side card: a tab beside Files, Tasks and Side chat (or in DSH's
        // own right sidebar without Better Sidebar), like the Memory and Sessions cards.
        const CARD_TAB_ID = contextCard.TAB_ID
        const descriptor = {
          id: CARD_TAB_ID,
          title: () => t('card.title'),
          description: () => t('card.description'),
          icon: contextCard.TabGlyph,
          order: 37,
          single: true,
        }
        let sideCard = false
        let dropNative = () => {}
        ctx.inject(['betterSidebar'], scoped => {
          sideCard = true
          // Better Sidebar mirrors its tabs into the native sidebar itself.
          dropNative()
          scoped.effect(() => scoped.betterSidebar.registerTab({
            ...descriptor,
            component: ({ scope, visible }) => h(ContextCard, { sessionId: scope?.sessionId ?? null, visible }),
          }), 'context-panel: context side card tab')
          scoped.effect(() => () => { sideCard = false }, 'context-panel: context side card presence')
        })
        // Without Better Sidebar, the same view is a tab of DSH's own right sidebar.
        // Waiting a moment lets a Better Sidebar that loads later claim the tab first.
        // DSH's right sidebar reports visibility through the slot-owned tab hook
        // (`useTabInfo`); `props.visible` is a Better Sidebar prop.
        function NativeContextCard(props) {
          const info = props.useTabInfo()
          return h(ContextCard, { sessionId: typeof props.sessionId === 'string' ? props.sessionId : null, visible: info.tab.visible })
        }
        ctx.inject(['sidebarRightTabs'], scoped => {
          let disposeNative
          const timer = setTimeout(() => {
            if (sideCard) return
            const disposeType = scoped.sidebarRightTabs.register({
              id: CARD_TAB_ID,
              kind: CARD_TAB_ID,
              title: () => t('card.title'),
              guide: [{ id: CARD_TAB_ID, order: 37, title: () => t('card.title'), description: () => t('card.description'), icon: () => contextCard.TabGlyph(16) }],
            })
            const disposeSlot = scoped.slots.inject('sidebar.right.pane.tab', () => scoped.slots.register({ name: 'sidebar.right.pane.tab', key: CARD_TAB_ID, locale: NS }, NativeContextCard))
            disposeNative = () => {
              disposeNative = undefined
              try { disposeType?.() } catch { /* already gone */ }
              try { disposeSlot?.() } catch { /* already gone */ }
            }
            dropNative = () => disposeNative?.()
          }, 1500)
          scoped.effect(() => () => {
            clearTimeout(timer)
            disposeNative?.()
          }, 'context-panel: native right tab')
        })
      },
    }
  },
})
