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
 * - Tools and MCP sections (page and tab, read-only): every tool with its
 *   source, layer and size, and every MCP server with its status and tools.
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
        'chip.all': 'All Skills',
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
        'lang': 'en',
        'view.groups': 'Groups',
        'view.library': 'Library',
        'lib.subtitle': 'Every skill DSH can load here, where it comes from, and which groups list it. Group changes made here are saved with the Save button below.',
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
        'kind.builtin': 'Builtin',
        'kind.other': 'Other',
        'kind.project.hint': 'Skill folders inside the workspace {cwd}. Only sessions in this workspace see them.',
        'kind.custom.hint': 'Extra folders configured on the skill loader.',
        'kind.user.hint': 'Folders in your home directory, read in every workspace.',
        'kind.plugin.hint': 'Plugins you installed that bring their own skills. Removing the plugin removes them.',
        'kind.builtin.hint': 'Packaged with the app and updated with DSH.',
        'kind.other.hint': 'Registered by a plugin while running, without a file DSH can trace.',
        'kind.empty': 'Empty',
        'kind.empty.hint': 'Folders DSH reads that hold no skills right now.',
        'lib.noAgent': 'Open a session to see the skills: they are read through a session\'s agent preset and workspace.',
        'lib.group.any': 'Any group',
        'lib.group.none': 'In no group',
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
        'tools.subtitle': 'Every tool the model can call, where it comes from, and how much of each request it takes. A tool\'s name, description and parameters are sent with every request. This view is read-only.',
        'tools.noAgent': 'Open a session to see its tools: they are read through a session\'s agent preset.',
        'tools.viewing': 'As seen by session {id} (agent preset: {preset}).',
        'tools.summary': '{count} tools · ~{tokens} tokens per request',
        'tools.sent': 'Last request: {count} tools · ~{tokens} tokens',
        'tools.count': '{shown} of {total} tools · ~{tokens} tokens',
        'tools.search': 'Search tool names and descriptions',
        'tools.layer.any': 'Available to: any',
        'tools.hiddenHead': 'Hidden from this session ({count})',
        'tools.hiddenNote': 'These tools are registered, but this session is restricted from them (for example by plan mode or a subagent\'s limits), so they are not sent.',
        'tools.empty': 'No tool matches these filters.',
        'tools.open': 'All tools',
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
        'mcp.subtitle': 'MCP servers in this profile, whether they are connected, and the tools each adds to every request. Turn a server on or off, or connect it again. MCP servers add tools, not skills.',
        'mcp.empty': 'No MCP servers are set up. Add one with a configuration bundle (the dsh-doc skill explains how) or in Settings.',
        'mcp.summary': '{count} servers · {tools} tools · ~{tokens} of the ~{all} tokens all tools take per request',
        'mcp.tools': '{count} tools · ~{tokens} tokens',
        'mcp.noTools': 'No tools right now.',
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
        'mcp.definedIn': 'Set up in',
        'mcp.in.profile': 'Your profile settings ({file})',
        'mcp.in.bundle': 'The {title} bundle',
        'mcp.in.settings': 'MCP server settings',
        'mcp.in.plugin': 'A plugin, while it runs',
        'mcp.in.removed': 'Removed; cleanup pending',
        'mcp.in.unknown': 'Unknown',
        'mcp.transport': 'Transport',
        'mcp.endpoint': 'Endpoint',
        'mcp.command': 'Command',
        'mcp.headers': 'Headers',
        'mcp.env': 'Environment',
        'mcp.hiddenValues': 'values hidden',
        'mcp.connected': 'Connected',
        'mcp.nextRetry': 'Next attempt',
        'mcp.error': 'Last error',
        'mcp.toolsHead': 'Tools',
        'mcp.turnOn': 'Turn {name} on',
        'mcp.turnOff': 'Turn {name} off',
        'mcp.connect': 'Connect',
        'mcp.reconnect': 'Reconnect',
        'mcp.retryNow': 'Retry now',
        'mcp.busy.connect': 'Connecting…',
        'mcp.busy.enable': 'Turning on…',
        'mcp.busy.disable': 'Turning off…',
        'mcp.saved.restart': 'Saved. It takes effect the next time DSH starts.',
        'mcp.scope': 'On/off is saved in your profile and applies to every session. Connect opens a new connection and resets the retry count.',
        'mcp.offHint': 'Off: this server is not running and adds no tools.',
        'mcp.credHint': 'The server is waiting for credentials it references. Add them, then connect.',
        'mcp.note.plugin': 'A plugin adds this server while it runs. To turn the server off, turn off that plugin in Plugins.',
        'mcp.note.preset': 'This server comes from an agent preset or is defined more than once, so it cannot be switched here.',
        'mcp.note.protected': 'This server cannot be switched off here.',
        'mcp.note.no-manager': 'Plugin management is not available in this profile, so this server cannot be switched here.',
        'mcp.note.no-editor': 'MCP settings cannot be edited in this profile, so this server cannot be switched here.',
        'mcp.note.removed': 'This server was removed; DSH is still cleaning up after it.',
        'mcp.note.unknown': 'The panel cannot tell what runs this server, so it cannot control it.',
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
        'lang': 'zh',
        'view.groups': '分组',
        'view.library': '技能库',
        'lib.subtitle': 'DSH 在这里能加载的每个技能、它的来源，以及哪些分组会列出它。在这里修改分组后，用下方的「保存」按钮保存。',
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
        'kind.builtin': '内置',
        'kind.other': '其他',
        'kind.project.hint': '工作区 {cwd} 里的技能目录，只有这个工作区的会话能看到。',
        'kind.custom.hint': '在技能加载器上额外配置的目录。',
        'kind.user.hint': '主目录下的文件夹，在所有工作区都会读取。',
        'kind.plugin.hint': '你安装的插件自带的技能，移除插件后这些技能也会消失。',
        'kind.builtin.hint': '随应用打包，随 DSH 更新。',
        'kind.other.hint': '插件在运行时注册的技能，没有可追溯的文件。',
        'kind.empty': '空目录',
        'kind.empty.hint': 'DSH 会读取、但目前没有技能的目录。',
        'lib.noAgent': '请先打开一个会话：技能要通过会话的 Agent 预设和工作区读取。',
        'lib.group.any': '任意分组',
        'lib.group.none': '不在任何分组',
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
        'tools.subtitle': '模型可以调用的每个工具、它的来源，以及它在每次请求中占用多少。每个工具的名称、描述和参数都会随每次请求发送。此视图只读。',
        'tools.noAgent': '请先打开一个会话：工具要通过会话的 Agent 预设读取。',
        'tools.viewing': '以会话 {id} 的视角显示（Agent 预设：{preset}）。',
        'tools.summary': '{count} 个工具 · 每次请求约 {tokens} tokens',
        'tools.sent': '上次请求：{count} 个工具 · 约 {tokens} tokens',
        'tools.count': '显示 {shown}/{total} 个工具 · 约 {tokens} tokens',
        'tools.search': '搜索工具名称和描述',
        'tools.layer.any': '适用范围：全部',
        'tools.hiddenHead': '本会话中被隐藏（{count}）',
        'tools.hiddenNote': '这些工具已注册，但本会话被限制使用（例如计划模式或子智能体的限制），因此不会发送。',
        'tools.empty': '没有符合筛选条件的工具。',
        'tools.open': '全部工具',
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
        'mcp.subtitle': '此配置档中的 MCP 服务器、连接状态，以及每个服务器在每次请求中添加的工具。可以开关服务器，或重新连接。MCP 服务器提供工具，不提供技能。',
        'mcp.empty': '还没有设置 MCP 服务器。可以用配置包添加（dsh-doc 技能有说明），或在设置中添加。',
        'mcp.summary': '{count} 个服务器 · {tools} 个工具 · 占全部工具每次请求约 {all} tokens 中的约 {tokens}',
        'mcp.tools': '{count} 个工具 · 约 {tokens} tokens',
        'mcp.noTools': '目前没有工具。',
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
        'mcp.definedIn': '设置位置',
        'mcp.in.profile': '你的配置档设置（{file}）',
        'mcp.in.bundle': '{title} 配置包',
        'mcp.in.settings': 'MCP 服务器设置',
        'mcp.in.plugin': '某个插件在运行时添加',
        'mcp.in.removed': '已移除，等待清理',
        'mcp.in.unknown': '未知',
        'mcp.transport': '传输方式',
        'mcp.endpoint': '地址',
        'mcp.command': '命令',
        'mcp.headers': '请求头',
        'mcp.env': '环境变量',
        'mcp.hiddenValues': '值已隐藏',
        'mcp.connected': '连接时间',
        'mcp.nextRetry': '下次尝试',
        'mcp.error': '最近错误',
        'mcp.toolsHead': '工具',
        'mcp.turnOn': '开启 {name}',
        'mcp.turnOff': '关闭 {name}',
        'mcp.connect': '连接',
        'mcp.reconnect': '重新连接',
        'mcp.retryNow': '立即重试',
        'mcp.busy.connect': '连接中…',
        'mcp.busy.enable': '开启中…',
        'mcp.busy.disable': '关闭中…',
        'mcp.saved.restart': '已保存，下次启动 DSH 时生效。',
        'mcp.scope': '开关会保存到你的配置档，对所有会话生效。“连接”会建立新连接并重置重试次数。',
        'mcp.offHint': '已关闭：这个服务器没有运行，不提供任何工具。',
        'mcp.credHint': '服务器在等待它引用的凭据。添加凭据后再连接。',
        'mcp.note.plugin': '这个服务器由某个插件在运行时添加。要关闭它，请在插件页关闭那个插件。',
        'mcp.note.preset': '这个服务器来自智能体预设，或被定义了不止一次，因此无法在这里开关。',
        'mcp.note.protected': '这个服务器无法在这里关闭。',
        'mcp.note.no-manager': '此配置档不支持插件管理，因此无法在这里开关这个服务器。',
        'mcp.note.no-editor': '此配置档无法编辑 MCP 设置，因此无法在这里开关这个服务器。',
        'mcp.note.removed': '这个服务器已被移除，DSH 仍在清理。',
        'mcp.note.unknown': '面板无法确定是什么在运行这个服务器，因此无法控制它。',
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

    // ---- skill sources -----------------------------------------------------------

    /** Source kinds in the order the loader prefers them for a duplicate name. */
    const KIND_ORDER = ['project', 'custom', 'user', 'plugin', 'builtin', 'other']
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
      if (origin?.kind !== 'plugin') return undefined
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
      if (origin.kind !== 'plugin') return name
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
        builtin: 'M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 0v18M4 7l8 4 8-4',
        mcp: 'M5 5h14v5H5zM5 14h14v5H5zM8 7.5h.01M8 16.5h.01M12 10v4',
        empty: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z M9 13h6',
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

    const BORDER = 'var(--dsw-alias-border-l2,rgba(127,127,127,.2))'
    const CSS = `
.dcp-root{container-type:inline-size;container-name:dcp;min-height:100%;font-size:13px;line-height:1.45;color:var(--dsw-alias-label-primary,inherit);box-sizing:border-box;-webkit-font-smoothing:antialiased}
/* motion: DSH's own durations and easing, with literal fallbacks for the web build */
.dcp-root{--dcp-dur:var(--ds-transition-duration,.2s);--dcp-dur-fast:var(--ds-transition-duration-fast,.1s);--dcp-dur-slow:var(--ds-transition-duration-slow,.3s);--dcp-ease:var(--ds-ease-in-out,cubic-bezier(.4,0,.2,1));--dcp-ease-out:cubic-bezier(.2,.8,.2,1)}
@keyframes dcp-view-in{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}
@keyframes dcp-reveal{from{opacity:0;transform:translateY(-2px)}to{opacity:1;transform:none}}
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
.dcp-callout[data-tone="error"]{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d33) 9%,transparent);color:var(--dsw-alias-state-error-primary,#d33)}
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
.dcp-group-toggle{flex:1;min-width:0;display:flex;align-items:center;gap:6px;border:0;background:transparent;text-align:left;padding:6px 6px;border-radius:7px;cursor:pointer;transition:background var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-group-toggle:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dcp-group-toggle:disabled{cursor:default;background:transparent}
.dcp-chev{color:var(--dsw-alias-label-tertiary,inherit);transition:transform var(--dcp-dur) var(--dcp-ease)}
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
/* List views own the height: the sources column and the list scroll apart. */
.dcp-page-body[data-split="true"]{overflow:hidden}
.dcp-page-body[data-split="true"]>.dcp-page-inner{height:100%;display:flex;flex-direction:column;min-height:0}
.dcp-page-inner{max-width:1120px;margin:0 auto;padding:16px 32px 24px;animation:dcp-view-in var(--dcp-dur-fast) var(--dcp-ease-out) 1}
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

/* page views: Library | Groups */
.dcp-subtabs{display:flex;gap:20px;border-bottom:1px solid ${BORDER}}
.dcp-subtab{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;padding:6px 0 9px;margin-bottom:-1px;border-bottom:2px solid transparent;font-size:13px;font-weight:500;cursor:pointer;color:var(--dsw-alias-label-secondary,inherit);transition:color var(--dcp-dur-fast) var(--dcp-ease),border-color var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-subtab:hover{color:var(--dsw-alias-label-primary,inherit)}
.dcp-subtab[aria-selected="true"]{color:var(--dsw-alias-label-primary,inherit);border-bottom-color:var(--dsw-alias-label-primary,currentColor)}
.dcp-count{font-size:11px;font-weight:500;color:var(--dsw-alias-label-tertiary,inherit);font-variant-numeric:tabular-nums}
.dcp-tag[data-tone="warn"]{background:var(--dsw-alias-state-warn-tertiary,rgba(220,160,0,.14));color:var(--dsw-alias-state-warn-label,inherit)}

/* all skills */
/* the column keeps its width in a registered property, so folding it can be animated */
@property --dcp-src-w{syntax:"<length>";inherits:false;initial-value:250px}
.dcp-lib{--dcp-src-w:250px;display:grid;grid-template-columns:var(--dcp-src-w) minmax(0,1fr);gap:20px;align-items:stretch;flex:1;min-height:0;transition:--dcp-src-w var(--dcp-dur-slow) var(--dcp-ease),gap var(--dcp-dur-slow) var(--dcp-ease)}
.dcp-lib[data-sources="closed"]{--dcp-src-w:0px;gap:0}
.dcp-facets{display:flex;flex-direction:column;gap:1px;min-height:0;min-width:0;overflow-y:auto;overscroll-behavior:contain;padding:0 8px 8px 0;border-right:1px solid ${BORDER};transition:opacity var(--dcp-dur-fast) var(--dcp-ease),border-color var(--dcp-dur-fast) var(--dcp-ease),visibility 0s linear 0s}
.dcp-lib[data-sources="closed"]>.dcp-facets{overflow:hidden;opacity:0;visibility:hidden;border-right-color:transparent;transition:opacity var(--dcp-dur-fast) var(--dcp-ease),border-color var(--dcp-dur-fast) var(--dcp-ease),visibility 0s linear var(--dcp-dur-slow)}
.dcp-facets-head{display:flex;align-items:center;gap:6px;padding:4px 4px 2px 10px}
.dcp-facets-head .dcp-nav-label{flex:1;min-width:0;padding:6px 0 4px}
.dcp-facets-fold{display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary,inherit);cursor:pointer}
.dcp-facets-fold:hover{color:var(--dsw-alias-label-primary,inherit);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}
.dcp-facets-fold:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#3b82f6);outline-offset:1px}
.dcp-facets-open{display:inline-flex;align-items:center;gap:6px;flex:none;border:1px solid var(--dsw-alias-border-l3,rgba(127,127,127,.3));background:transparent;border-radius:8px;padding:5px 9px;font:inherit;font-size:12px;color:var(--dsw-alias-label-secondary,inherit);cursor:pointer;white-space:nowrap;animation:dcp-reveal var(--dcp-dur-fast) var(--dcp-ease-out) 1}
.dcp-facets-open:hover{color:var(--dsw-alias-label-primary,inherit);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dcp-facets-open:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#3b82f6);outline-offset:1px}
.dcp-facet{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;text-align:left;padding:5px 10px;border-radius:7px;cursor:pointer;font-size:13px;transition:background var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-facet:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dcp-facet[aria-current="true"]{background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.16))}
.dcp-facet:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#3b82f6);outline-offset:-2px}
.dcp-facet-entries{position:relative;display:flex;flex-direction:column;gap:1px;min-height:0;overflow:hidden;padding-left:32px}
/* a rail under the group icon, so the entries read as that group's children */
.dcp-facet-entries::before{content:"";position:absolute;left:17px;top:0;bottom:2px;border-left:1px solid ${BORDER}}
/* fold: the entries collapse to their own height instead of popping in and out */
.dcp-fold{display:grid;grid-template-rows:1fr;visibility:visible;transition:grid-template-rows var(--dcp-dur) var(--dcp-ease),visibility 0s linear 0s}
.dcp-fold[data-open="false"]{grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows var(--dcp-dur) var(--dcp-ease),visibility 0s linear var(--dcp-dur)}
/* group headings read as section titles: small caps, a rule above, quieter than the entries */
.dcp-facet-kind{position:relative;margin-top:16px;padding-top:3px;padding-bottom:3px;font-size:11.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-facet-kind::before{content:"";position:absolute;left:10px;right:10px;top:-8px;border-top:1px solid ${BORDER}}
.dcp-facet-kind:hover{color:var(--dsw-alias-label-primary,inherit)}
.dcp-facet-kind .dcp-facet-n{font-size:11px;letter-spacing:0;font-weight:600}
.dcp-facet-main{flex:1;min-width:0;display:flex;flex-direction:column}
.dcp-facet-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-facet-note{font-size:11px;color:var(--dsw-alias-label-tertiary,inherit);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dcp-facet-n{flex:none;font-size:11px;color:var(--dsw-alias-label-tertiary,inherit);font-variant-numeric:tabular-nums}
.dcp-facet[data-empty="true"] .dcp-facet-label{color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-kind-icon{color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-lib-main{display:flex;flex-direction:column;gap:10px;min-width:0;min-height:0}
.dcp-lib-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:10px;padding-right:6px}
.dcp-lib-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dcp-lib-tools .dcp-search{flex:1;min-width:200px}
.dcp-select{font:inherit;font-size:12px;color:inherit;background:var(--dsw-alias-bg-layer-1,transparent);border:1px solid var(--dsw-alias-border-l3,rgba(127,127,127,.3));border-radius:8px;padding:5px 8px;cursor:pointer;max-width:220px}
.dcp-facets-select{display:none}
.dcp-select:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#3b82f6);outline-offset:1px}
.dcp-lib-meta{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;font-size:12px}
.dcp-lib-list{border:1px solid ${BORDER};border-radius:10px;background:var(--dsw-alias-bg-layer-1,transparent);overflow:hidden}
.dcp-lib-cols,.dcp-lib-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(120px,190px) minmax(90px,160px) 52px;gap:12px;align-items:center;padding:8px 12px}
.dcp-lib-cols{font-size:11px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,inherit);padding-top:7px;padding-bottom:7px;border-bottom:1px solid ${BORDER}}
.dcp-lib-item+.dcp-lib-item{border-top:1px solid ${BORDER}}
.dcp-lib-row{width:100%;border:0;background:transparent;text-align:left;cursor:pointer;transition:background var(--dcp-dur-fast) var(--dcp-ease)}
.dcp-lib-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.06))}
.dcp-lib-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#3b82f6);outline-offset:-2px}
.dcp-lib-item[data-open="true"]>.dcp-lib-row{background:var(--dsw-alias-card-fill,rgba(127,127,127,.06))}
.dcp-lib-name{display:flex;flex-direction:column;gap:2px;min-width:0}
.dcp-lib-title{display:flex;align-items:center;gap:6px;min-width:0}
.dcp-lib-title>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;font-size:12.5px}
.dcp-lib-desc{font-size:12px;color:var(--dsw-alias-label-secondary,inherit);overflow:hidden;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical}
.dcp-lib-src{display:flex;align-items:center;gap:6px;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-lib-src>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcp-lib-groups{display:flex;flex-wrap:wrap;gap:4px;min-width:0}
.dcp-lib-size{text-align:right;font-size:12px;color:var(--dsw-alias-label-tertiary,inherit);font-variant-numeric:tabular-nums}
.dcp-detail{display:flex;flex-direction:column;gap:14px;padding:6px 16px 16px;background:var(--dsw-alias-card-fill,rgba(127,127,127,.06));animation:dcp-reveal var(--dcp-dur-fast) var(--dcp-ease-out) 1}
.dcp-detail-desc{max-width:760px}
.dcp-facts{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:7px 18px;margin:0;font-size:12.5px}
.dcp-facts dt{color:var(--dsw-alias-label-secondary,inherit)}
.dcp-facts dd{margin:0;min-width:0;overflow-wrap:anywhere}
.dcp-path{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.dcp-checks{display:flex;flex-wrap:wrap;gap:6px 18px}
.dcp-checkrow{display:inline-flex;align-items:center;gap:6px;cursor:pointer}
.dcp-checkrow[data-disabled="true"]{cursor:default}
.dcp-checkrow input{margin:0;accent-color:var(--dsw-alias-brand-primary,#3b82f6)}
.dcp-code{margin:0;max-height:380px;overflow:auto;padding:10px 12px;border-radius:8px;border:1px solid ${BORDER};background:var(--dsw-alias-bg-layer-1,transparent);white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}

/* tools + MCP */
.dcp-tools-page{display:flex;flex-direction:column;gap:18px;flex:1;min-height:0}
.dcp-tools-page>.dcp-budget{flex:none}
.dcp-subtabs-empty{border-bottom-color:transparent;height:0}
.dcp-stackwrap{display:flex;flex-direction:column;gap:6px}
.dcp-stack{display:flex;height:8px;border-radius:4px;overflow:hidden;background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.16));gap:2px}
.dcp-stack>span{display:block;height:100%;min-width:3px;transition:width .25s ease}
.dcp-root [data-kind="builtin"]:is(span,i){background:var(--dsw-alias-chart-system,#8b95a7)}
.dcp-root [data-kind="plugin"]:is(span,i){background:var(--dsw-alias-chart-messages,#3b82f6)}
.dcp-root [data-kind="mcp"]:is(span,i){background:var(--dsw-alias-chart-tools,#8b5cf6)}
.dcp-root [data-kind="other"]:is(span,i){background:var(--dsw-alias-state-idle-primary,rgba(127,127,127,.45))}
.dcp-legend{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12px}
.dcp-legend-item{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font-variant-numeric:tabular-nums}
.dcp-legend-item i{display:inline-block;width:8px;height:8px;border-radius:2px}
.dcp-lib-cols.dcp-tool-row,.dcp-lib-row.dcp-tool-row{grid-template-columns:minmax(0,1fr) minmax(120px,190px) minmax(96px,150px) 52px}
.dcp-lib-item[data-dim="true"] .dcp-lib-title .dcp-mono{color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-prose{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}
.dcp-params{display:flex;flex-direction:column;border:1px solid ${BORDER};border-radius:10px;background:var(--dsw-alias-bg-layer-1,transparent)}
.dcp-param{display:flex;flex-direction:column;gap:3px;padding:8px 12px}
.dcp-param+.dcp-param{border-top:1px solid ${BORDER}}
.dcp-param-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.dcp-param-name{font-weight:600}
.dcp-param-type{color:var(--dsw-alias-label-secondary,inherit);overflow-wrap:anywhere}
.dcp-param-desc{font-size:12px;color:var(--dsw-alias-label-secondary,inherit)}
.dcp-tag[data-tone="ok"]{background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2a9d6f) 13%,transparent);color:var(--dsw-alias-state-success-primary,inherit)}
.dcp-tag[data-tone="error"]{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d33) 12%,transparent);color:var(--dsw-alias-state-error-primary,#d33)}
.dcp-tag[data-tone="off"]{color:var(--dsw-alias-label-tertiary,inherit)}
.dcp-status-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-label-tertiary,#999)}
.dcp-status-dot[data-tone="ok"]{background:var(--dsw-alias-state-success-primary,#2a9d6f)}
.dcp-status-dot[data-tone="warn"]{background:var(--dsw-alias-state-warn-primary,#d9a400)}
.dcp-status-dot[data-tone="error"]{background:var(--dsw-alias-state-error-primary,#d33)}
.dcp-mcp-view{display:flex;flex-direction:column;gap:12px}
.dcp-mcp .dcp-mcp-body{border-top:1px solid ${BORDER};padding-top:12px}
.dcp-mcp-tools{max-height:300px}
.dcp-mcp-connect{padding:3px 10px;flex:none}
.dcp-mcp-actions{display:flex;gap:8px;flex-wrap:wrap}
.dcp-mcp-msg{padding:0 12px 10px}
.dcp-mcp-inline{padding:0 12px 10px 42px;margin-top:-6px}
.dcp-mcp[data-off="true"] .dcp-group-title .dcp-mono{opacity:.6}
.dcp-mcp .dcp-group-title{flex-wrap:wrap;row-gap:2px}
.dcp-mcp .dcp-group-title>span:first-child{flex:0 1 auto;min-width:3ch}
.dcp-skill-btn{border:0;background:transparent;padding:0;text-align:left;cursor:pointer}
.dcp-skill-btn:hover{text-decoration:underline}
.dcp-tab-detail{border-top:1px solid ${BORDER}}
.dcp-tab-detail .dcp-detail{padding:10px 12px 12px}
.dcp-tab-detail .dcp-facts{grid-template-columns:1fr;gap:2px}
.dcp-tab-detail .dcp-facts dd{margin-bottom:6px}

.dcp-tkind{display:flex;flex-direction:column;gap:4px}
.dcp-tgroups{border:1px solid ${BORDER};border-radius:10px;background:var(--dsw-alias-bg-layer-1,transparent);overflow:hidden}
.dcp-tgroup+.dcp-tgroup{border-top:1px solid ${BORDER}}
.dcp-tgroup-row{display:flex;align-items:center;gap:6px;width:100%;border:0;background:transparent;text-align:left;padding:7px 10px 7px 6px;cursor:pointer;min-height:34px}
.dcp-tgroup-row:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.06))}
.dcp-tgroup-row:disabled{cursor:default}
.dcp-tgroup-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.dcp-tgroup-meta{flex:none;font-size:11.5px;color:var(--dsw-alias-label-tertiary,inherit);font-variant-numeric:tabular-nums}
.dcp-tab-detail .dcp-prose{max-height:220px;overflow:auto}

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
  .dcp-lib,.dcp-lib[data-sources="closed"]{grid-template-columns:1fr}
  .dcp-facets{display:none}
  .dcp-lib-tools .dcp-facets-select{display:block;max-width:none;flex:1 1 100%}
}
@container dcp (max-width:640px){
  .dcp-lib-cols{display:none}
  .dcp-lib-row{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px}
  .dcp-lib-row.dcp-tool-row{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px}
  .dcp-tool-row .dcp-lib-src{grid-column:1/-1}
  .dcp-lib-size{grid-row:1;grid-column:2}
  .dcp-lib-src,.dcp-lib-groups{grid-column:1/-1}
  .dcp-facts{grid-template-columns:1fr;gap:2px}
  .dcp-facts dd{margin-bottom:6px}
  .dcp-subtabs{gap:14px}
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
.dcp-chip-chev{display:inline-flex;flex:none;color:var(--dsw-alias-label-caption,#999);transition:transform var(--dcp-dur) var(--dcp-ease)}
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

    const SECTIONS = ['skills', 'tools', 'mcp']
    function SectionTabs({ t, value = 'skills', onChange }) {
      const soon = key => h('button', { type: 'button', className: 'dcp-section', role: 'tab', 'aria-selected': 'false', 'aria-disabled': 'true', disabled: true, title: t('section.soon'), key },
        t(`section.${key}`))
      return h('div', { className: 'dcp-sections', role: 'tablist' },
        ...SECTIONS.map(key => h('button', {
          key, type: 'button', className: 'dcp-section', role: 'tab', 'aria-selected': value === key ? 'true' : 'false',
          onClick: () => onChange?.(key),
        }, t(`section.${key}`))),
        soon('prompt'))
    }

    function Meter({ part, whole, label }) {
      return h('div', { className: 'dcp-meter', role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(percent(part, whole)), 'aria-label': label },
        h('span', { style: { width: `${percent(part, whole)}%` } }))
    }

    function SkillRows({ skills, t, limit, onMore, dim = true }) {
      const shown = limit === undefined ? skills : skills.slice(0, limit)
      return [
        ...shown.map(skill => h('li', {
          key: skill.name,
          className: 'dcp-skill',
          'data-hidden': dim && skill.hidden ? 'true' : 'false',
          title: skill.origin ? `${skill.description}\n\n${t('tip.source', { source: originText(skill.origin, t) })}` : skill.description,
        },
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

    function makeSessionTab(ctx, bound) {
      const openPage = pageOpener(ctx)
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
        const [section, setSection] = useState('skills')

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
        const top = [h(SectionTabs, { key: 'tabs', t, value: section, onChange: setSection })]
        if (sessionId === '') return root([...top, h('div', { key: 'none', className: 'dcp-muted' }, t('noSession'))])
        if (section === 'tools') return root([...top, h(ToolsTabView, { key: 'tools', t, sessionId, logged, openPage })])
        if (section === 'mcp') return root([...top, h(McpView, { key: 'mcp', t, sessionId, compact: true })])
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
            h('button', { type: 'button', className: 'dcp-btn dcp-btn-primary', onClick: () => openPage('skills') }, h(PlusIcon), t('empty.action'))))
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
          h('div', null, h('button', { type: 'button', className: 'dcp-link', onClick: () => openPage('skills') }, t('edit'), h(ArrowIcon)))))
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

    // ---- all skills (library) ---------------------------------------------------------

    function bySource(t) {
      return (x, y) => (KIND_ORDER.indexOf(x.origin?.kind) - KIND_ORDER.indexOf(y.origin?.kind))
        || originLabel(x.origin, t).localeCompare(originLabel(y.origin, t))
        || x.name.localeCompare(y.name)
    }

    /** Sources column: every kind and entry with its count; known empty folders stay visible. */
    function buildFacets(skills, roots, t) {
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
          entries: [...bucket.entries.values()].sort((a, b) => (b.count - a.count)
            || ((a.root?.rank ?? 99) - (b.root?.rank ?? 99))
            || String(a.label).localeCompare(String(b.label))),
        }))
      // A folder holding no skills is a place to put skills, not a source of
      // anything listed: park those in one group at the foot, folded by default.
      const parked = []
      for (const bucket of buckets) {
        bucket.entries = bucket.entries.filter(entry => {
          if (entry.root === undefined || entry.count > 0) return true
          parked.push(entry)
          return false
        })
      }
      const shown = buckets.filter(bucket => bucket.entries.length > 0)
      if (parked.length > 0) {
        shown.push({
          kind: 'empty', count: parked.length,
          entries: parked.sort((a, b) => ((a.root?.rank ?? 99) - (b.root?.rank ?? 99))
            || String(a.label).localeCompare(String(b.label))),
        })
      }
      return shown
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

      const toggleBody = () => {
        const next = !showBody
        setShowBody(next)
        if (next && body === null) {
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
            onClick: () => copyText(skill.path).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }, () => {}),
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

    /** Sources column: its own scroll axis and a fold control, shared by both list views. */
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
    const foldedGroups = { skills: new Set(['empty']), tools: new Set() }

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
          key: `row:${kind}`, type: 'button', className: 'dcp-facet dcp-facet-kind', onClick: foldable ? onFold : undefined,
          'aria-expanded': foldable ? (hidden ? 'false' : 'true') : undefined, 'aria-controls': foldable ? id : undefined,
          title: foldable ? t(hidden ? 'lib.groupOpen' : 'lib.groupFold', { label }) : title,
        }, h(KindIcon, { kind }), h('span', { className: 'dcp-facet-label' }, label), h('span', { className: 'dcp-facet-n' }, count)),
        h('div', { key: `entries:${kind}`, className: 'dcp-fold', 'data-open': hidden ? 'false' : 'true' },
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
      const facets = useMemo(() => buildFacets(all, data.roots, t), [all, data, t])

      const shown = useMemo(() => {
        const needle = query.trim().toLowerCase()
        const list = all.filter(skill => {
          if (facet.startsWith('kind:')) { if ((skill.origin?.kind ?? 'other') !== facet.slice(5)) return false }
          else if (facet !== 'all' && skill.origin?.key !== facet) return false
          const ids = memberOf.get(skill.name) ?? []
          if (group === 'none' && ids.length > 0) return false
          if (group !== 'any' && group !== 'none' && !ids.includes(group)) return false
          return needle === '' || skill.name.includes(needle) || skill.description.toLowerCase().includes(needle)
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

      const facetButton = (key, current, label, count, extra, note, title) => h('button', {
        key, type: 'button', className: 'dcp-facet', 'aria-current': current ? 'true' : 'false', 'data-empty': count === 0 ? 'true' : 'false', title,
        onClick: () => { setFacet(key); setOpenName(null); setLimit(200) },
      }, extra, h('span', { className: 'dcp-facet-main' }, h('span', { className: 'dcp-facet-label' }, label), note ? h('span', { className: 'dcp-facet-note' }, note) : null),
      h('span', { className: 'dcp-facet-n' }, count))

      const column = h('nav', { className: 'dcp-facets', id: 'dcp-sources', 'aria-label': t('lib.sources') },
        h(SourcesHead, { t, onFold: sources.fold, buttonRef: sources.headRef }),
        facetButton('all', facet === 'all', t('lib.allSources'), all.length, null),
        ...facets.flatMap(bucket => facetGroup({
          t, kind: bucket.kind, label: t(`kind.${bucket.kind}`), title: t(`kind.${bucket.kind}.hint`, { cwd: data.cwd ?? '' }),
          count: bucket.count, current: facet, folded: folds.folded(bucket.kind),
          onFold: () => folds.toggle(bucket.kind),
          entries: bucket.entries.map(entry => {
            // One note only: the package version. An empty or missing folder is
            // already drawn in the tertiary colour; the detail view says the rest.
            const note = entry.origin?.package?.version ? `v${entry.origin.package.version}` : undefined
            return facetButton(entry.key, facet === entry.key, entry.label, entry.count, null, note,
              entry.root?.display ?? originTooltip(entry.origin, t))
          }),
        })))

      const activeKind = facet.startsWith('kind:') ? facet.slice(5) : facet === 'all' ? null : facets.find(bucket => bucket.entries.some(entry => entry.key === facet))?.kind
      const pickFacet = key => { setFacet(key); setOpenName(null); setLimit(200) }
      const tools = h('div', { className: 'dcp-lib-tools' },
        sources.open ? null : h(SourcesOpen, { t, onUnfold: sources.unfold, buttonRef: sources.openRef }),
        h('select', { className: 'dcp-select dcp-facets-select', 'aria-label': t('lib.sources'), value: facet, onChange: event => pickFacet(event.target.value) },
          h('option', { value: 'all' }, `${t('lib.allSources')} (${all.length})`),
          ...facets.flatMap(bucket => [
            bucket.kind === 'empty' ? null : h('option', { key: `kind:${bucket.kind}`, value: `kind:${bucket.kind}` }, `${t(`kind.${bucket.kind}`)} (${bucket.count})`),
            ...bucket.entries.map(entry => h('option', { key: entry.key, value: entry.key }, `\u00a0\u00a0\u00a0${entry.label} (${entry.count})`)),
          ])),
        h(SearchBox, { value: query, onChange: value => { setQuery(value); setLimit(200) }, placeholder: t('lib.search') }),
        h('select', { className: 'dcp-select', 'aria-label': t('col.groups'), value: group, onChange: event => setGroup(event.target.value) },
          h('option', { value: 'any' }, t('lib.group.any')),
          ...draft.map(set => h('option', { key: set.id, value: set.id }, groupTitle(set))),
          h('option', { value: 'none' }, t('lib.group.none'))),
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
        if (skill.shadows) tags.push(h('span', { key: 's', className: 'dcp-tag', 'data-tone': 'warn' }, t('tag.wins')))
        return h('div', { key: skill.name, className: 'dcp-lib-item', role: 'listitem', 'data-open': open ? 'true' : 'false' },
          h('button', { type: 'button', className: 'dcp-lib-row', 'aria-expanded': open ? 'true' : 'false', onClick: () => setOpenName(open ? null : skill.name) },
            h('span', { className: 'dcp-lib-name' },
              h('span', { className: 'dcp-lib-title' }, h('span', { className: 'dcp-mono' }, skill.name), ...tags),
              h('span', { className: 'dcp-lib-desc' }, skill.description)),
            h('span', { className: 'dcp-lib-src', title: originText(skill.origin, t) }, h(KindIcon, { kind: skill.origin?.kind ?? 'other' }), h('span', null, originLabel(skill.origin, t))),
            h('span', { className: 'dcp-lib-groups' }, ids.length === 0
              ? h('span', { className: 'dcp-faint' }, '—')
              : ids.map(id => h('span', { key: id, className: 'dcp-tag' }, groupTitle(draft.find(set => set.id === id) ?? { id })))),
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
    /** Section the page opens on next (set by the session tab's links). */
    let pendingSection = null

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
    function whenText(ms, t) {
      if (typeof ms !== 'number') return ''
      try {
        const diff = Math.round((ms - Date.now()) / 1000)
        const rtf = new Intl.RelativeTimeFormat(t('lang'), { numeric: 'auto' })
        const abs = Math.abs(diff)
        if (abs < 60) return rtf.format(diff, 'second')
        if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
        if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
        return rtf.format(Math.round(diff / 86400), 'day')
      } catch {
        return new Date(ms).toLocaleString()
      }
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
        h('div', { className: 'dcp-budget-head' },
          h('span', { className: 'dcp-budget-value' }, t('tools.summary', { count: data.total.count, tokens: formatTokens(data.total.tokens) })),
          data.sent ? h('span', { className: 'dcp-budget-tokens' }, t('tools.sent', { count: data.sent.count, tokens: formatTokens(data.sent.tokens) })) : null),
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
        entries: [...bucket.entries.values()].sort((a, b) => (b.tokens - a.tokens) || a.label.localeCompare(b.label)),
      }))
    }

    function LayerText({ tool, data, t }) {
      return tool.layer === 'preset' && data.agentPreset ? t('layer.presetNamed', { preset: data.agentPreset }) : t(`layer.${tool.layer}`)
    }

    function ToolTags({ tool, t }) {
      const tags = []
      if (tool.hidden) tags.push(h('span', { key: 'h', className: 'dcp-tag', 'data-tone': 'warn' }, t('tag.hidden')))
      else if (tool.sent === false) tags.push(h('span', { key: 'n', className: 'dcp-tag' }, t('tag.notSent')))
      if (tool.shadows) tags.push(h('span', { key: 's', className: 'dcp-tag', 'data-tone': 'warn' }, t('tag.replaces')))
      return tags
    }

    function ParamTable({ rows, t }) {
      if (rows.length === 0) return h('div', { className: 'dcp-faint' }, t('td.noParams'))
      return h('div', { className: 'dcp-params', role: 'table', 'aria-label': t('td.params') }, rows.map(row => h('div', { key: row.name, className: 'dcp-param', role: 'row' },
        h('div', { className: 'dcp-param-head', role: 'cell' },
          h('span', { className: 'dcp-mono dcp-param-name' }, row.name),
          h('span', { className: 'dcp-mono dcp-param-type' }, row.type),
          h('span', { className: 'dcp-tag', 'data-tone': row.required ? 'accent' : undefined }, row.required ? t('td.required') : t('td.optional')),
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
            h('span', { className: 'dcp-lib-title' }, h('span', { className: 'dcp-mono' }, tool.name), ...ToolTags({ tool, t })),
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

      const facetButton = (key, label, count, extra, note, title) => h('button', {
        key, type: 'button', className: 'dcp-facet', 'aria-current': facet === key ? 'true' : 'false', title, onClick: () => pick(key),
      }, extra, h('span', { className: 'dcp-facet-main' }, h('span', { className: 'dcp-facet-label' }, label), note ? h('span', { className: 'dcp-facet-note' }, note) : null),
      h('span', { className: 'dcp-facet-n' }, count))
      const column = h('nav', { className: 'dcp-facets', id: 'dcp-sources', 'aria-label': t('lib.sources') },
        h(SourcesHead, { t, onFold: sources.fold, buttonRef: sources.headRef }),
        facetButton('all', t('lib.allSources'), data.tools.length, null, `~${formatTokens(data.total.tokens)}`),
        ...facets.flatMap(bucket => facetGroup({
          t, kind: bucket.kind, label: t(`tkind.${bucket.kind}`), title: t(`tkind.${bucket.kind}.hint`),
          count: bucket.count, current: facet, folded: folds.folded(bucket.kind),
          onFold: () => folds.toggle(bucket.kind),
          entries: bucket.entries.map(entry => facetButton(entry.key, entry.label, entry.count, null,
            `~${formatTokens(entry.tokens)}${bucket.kind === 'plugin' && entry.origin?.package?.version ? ` · v${entry.origin.package.version}` : ''}`, originTooltip(entry.origin, t))),
        })))

      const bar = h('div', { className: 'dcp-lib-tools' },
        sources.open ? null : h(SourcesOpen, { t, onUnfold: sources.unfold, buttonRef: sources.openRef }),
        h('select', { className: 'dcp-select dcp-facets-select', 'aria-label': t('lib.sources'), value: facet, onChange: event => pick(event.target.value) },
          h('option', { value: 'all' }, `${t('lib.allSources')} (${data.tools.length})`),
          ...facets.flatMap(bucket => [
            h('option', { key: `kind:${bucket.kind}`, value: `kind:${bucket.kind}` }, `${t(`tkind.${bucket.kind}`)} (${bucket.count})`),
            ...bucket.entries.map(entry => h('option', { key: entry.key, value: entry.key }, `\u00a0\u00a0\u00a0${entry.label} (${entry.count})`)),
          ])),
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
      if (state === 'connecting' || state === 'reconnecting') return 'warn'
      if (state === 'failed' || state === 'waiting-credentials') return 'error'
      return 'off'
    }

    const MCP_TRANSITIONAL = new Set(['connecting', 'reconnecting'])

    function McpServerCard({ server, t, open, onToggle, compact, busy, failure, notice, onAction }) {
      // While a connect or turn-on is in flight, show it as connecting rather than the stale state.
      const status = busy === 'connect' || busy === 'enable' ? { state: 'connecting' } : server.status ?? { state: 'unknown' }
      const control = server.control ?? { enabled: true, toggle: false, connect: false }
      const visible = server.tools.filter(tool => !tool.hidden)
      const statusText = [t(`mcp.s.${status.state}`) || status.state]
      if (status.state === 'reconnecting' && typeof status.attempt === 'number') statusText.push(t('mcp.attempt', { attempt: status.attempt, max: status.maxAttempts ?? '?' }))
      const facts = []
      const fact = (key, label, ...value) => facts.push(h('dt', { key: `${key}:t` }, label), h('dd', { key: `${key}:d` }, ...value))
      const where = server.definedIn ?? { kind: 'unknown' }
      fact('in', t('mcp.definedIn'), where.kind === 'profile' ? t('mcp.in.profile', { file: where.file ?? 'cordis.patch.yml' })
        : where.kind === 'bundle' ? t('mcp.in.bundle', { title: pickTitle(where.origin?.title, t) || where.origin?.package?.name || '?' })
          : t(`mcp.in.${where.kind}`))
      if (server.transport) fact('transport', t('mcp.transport'), h('span', { className: 'dcp-mono' }, server.transport))
      if (server.url) fact('url', t('mcp.endpoint'), h('span', { className: 'dcp-mono' }, server.url))
      if (server.command) fact('cmd', t('mcp.command'), h('span', { className: 'dcp-mono' }, [server.command, ...(server.args ?? [])].join(' ')))
      if (server.headers?.length > 0) fact('headers', t('mcp.headers'), h('span', { className: 'dcp-mono' }, server.headers.join(', ')), h('span', { className: 'dcp-faint' }, ` (${t('mcp.hiddenValues')})`))
      if (server.env?.length > 0) fact('env', t('mcp.env'), h('span', { className: 'dcp-mono' }, server.env.join(', ')), h('span', { className: 'dcp-faint' }, ` (${t('mcp.hiddenValues')})`))
      if (status.connectedAt) fact('at', t('mcp.connected'), whenText(status.connectedAt, t))
      if (status.nextRetryAtMs) fact('retry', t('mcp.nextRetry'), whenText(status.nextRetryAtMs, t))
      const reason = status.reason ? t(`mcp.reason.${status.reason}`) : ''

      // Connect is offered in the row whenever the server should be running but is not connected.
      const canConnect = control.connect && busy === undefined
      const rowConnect = canConnect && status.state !== 'connected' && status.state !== 'connecting'
      const connectLabel = status.state === 'reconnecting' ? t('mcp.retryNow') : status.state === 'connected' ? t('mcp.reconnect') : t('mcp.connect')
      const connectButton = (extra) => h('button', {
        type: 'button', className: `dcp-btn${extra ?? ''}`, disabled: !canConnect, onClick: () => onAction(server.name, 'connect'),
      }, connectLabel)

      return h('div', { className: 'dcp-group dcp-mcp', 'data-active': status.state === 'connected' ? 'true' : 'false', 'data-off': control.enabled ? 'false' : 'true' },
        h('div', { className: 'dcp-group-row' },
          h('button', { type: 'button', className: 'dcp-group-toggle', 'aria-expanded': open ? 'true' : 'false', onClick: onToggle },
            h(Chevron, { 'data-open': open ? 'true' : 'false', className: 'dcp-icon dcp-chev' }),
            h('span', { className: 'dcp-status-dot', 'data-tone': statusTone(status.state), 'aria-hidden': true }),
            h('span', { className: 'dcp-group-text' },
              h('span', { className: 'dcp-group-title' }, h('span', { className: 'dcp-mono' }, server.name), h('span', { className: 'dcp-tag', 'data-tone': statusTone(status.state) }, statusText.join(' · '))),
              h('span', { className: 'dcp-group-sub' }, busy !== undefined ? t(`mcp.busy.${busy}`)
                : visible.length > 0 ? t('mcp.tools', { count: visible.length, tokens: formatTokens(server.tokens) }) : t('mcp.noTools')))),
          rowConnect && !compact ? connectButton(' dcp-mcp-connect') : null,
          control.toggle ? h(Switch, {
            checked: control.enabled,
            busy: busy === 'enable' || busy === 'disable',
            disabled: busy !== undefined,
            label: t(control.enabled ? 'mcp.turnOff' : 'mcp.turnOn', { name: server.name }),
            onChange: on => onAction(server.name, on ? 'enable' : 'disable'),
          }) : null),
        rowConnect && compact ? h('div', { className: 'dcp-mcp-inline' }, connectButton(' dcp-mcp-connect')) : null,
        failure ? h('div', { className: 'dcp-mcp-msg' }, h(Callout, { tone: 'error' }, failure)) : null,
        notice ? h('div', { className: 'dcp-mcp-msg' }, h(Callout, { tone: 'info' }, notice)) : null,
        open ? h('div', { className: 'dcp-detail dcp-mcp-body' },
          !control.enabled ? h('div', { className: 'dcp-muted' }, t('mcp.offHint')) : null,
          control.enabled && (reason || status.lastError) ? h(Callout, { tone: statusTone(status.state) === 'error' ? 'error' : 'warn' },
            reason ? h('div', null, reason) : null,
            status.lastError ? h('div', null, h('strong', null, `${t('mcp.error')}: `), h('span', { className: 'dcp-mono' }, status.lastError)) : null) : null,
          status.state === 'waiting-credentials' ? h('div', { className: 'dcp-muted' }, t('mcp.credHint')) : null,
          status.derived ? h('div', { className: 'dcp-faint' }, t('mcp.statusUnknown')) : null,
          h('dl', { className: 'dcp-facts' }, ...facts),
          control.connect && status.state === 'connected' ? h('div', { className: 'dcp-mcp-actions' }, connectButton()) : null,
          control.note ? h('div', { className: 'dcp-faint' }, t(`mcp.note.${control.note}`)) : null,
          server.tools.length > 0 ? h('div', { className: 'dcp-field' },
            h('div', { className: 'dcp-label' }, t('mcp.toolsHead')),
            h('ul', { className: compact ? 'dcp-skills dcp-mcp-tools' : 'dcp-preview dcp-mcp-tools', style: { listStyle: 'none', margin: 0 } }, server.tools.map(tool => h('li', {
              key: tool.name, className: 'dcp-skill', 'data-hidden': tool.hidden ? 'true' : 'false', title: tool.description,
            }, h('span', { className: 'dcp-skill-name dcp-mono' }, tool.raw ?? tool.name), h('span', { className: 'dcp-skill-tokens' }, `~${formatTokens(tool.tokens)}`))))) : null) : null)
    }

    function McpView({ t, sessionId, compact }) {
      const { data, error, loading, reload } = useRoute('mcp/state', { sessionId }, [sessionId])
      const [open, setOpen] = useState({})
      const [busy, setBusy] = useState({})
      const [failures, setFailures] = useState({})
      const [notices, setNotices] = useState({})
      const [pollUntil, setPollUntil] = useState(0)

      // After an action, follow the status until no server is still connecting (at most 45 s).
      const transitional = data !== null && data.servers.some(server => MCP_TRANSITIONAL.has(server.status?.state))
      useEffect(() => {
        if (loading || Date.now() >= pollUntil || (!transitional && Object.keys(busy).length === 0)) return undefined
        const timer = setTimeout(reload, 1500)
        return () => clearTimeout(timer)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [data, loading, pollUntil, busy])

      const act = (name, action) => {
        setBusy(state => ({ ...state, [name]: action }))
        setFailures(state => { const next = { ...state }; delete next[name]; return next })
        setNotices(state => { const next = { ...state }; delete next[name]; return next })
        call('mcp/set', { name, action }).then(result => {
          if (result?.restart) setNotices(state => ({ ...state, [name]: t('mcp.saved.restart') }))
          if (action !== 'disable') setOpen(state => ({ ...state, [name]: true }))
        }, err => {
          setFailures(state => ({ ...state, [name]: err.message }))
        }).finally(() => {
          setBusy(state => { const next = { ...state }; delete next[name]; return next })
          setPollUntil(Date.now() + 45_000)
          reload()
        })
      }

      if (data === null) {
        return error !== null
          ? h(Callout, { tone: 'error' }, error, ' ', h('button', { type: 'button', className: 'dcp-link', onClick: reload }, t('retry')))
          : h('div', { className: 'dcp-faint' }, t('loading'))
      }
      const tools = data.servers.reduce((sum, server) => sum + server.tools.filter(tool => !tool.hidden).length, 0)
      const tokens = data.servers.reduce((sum, server) => sum + server.tokens, 0)
      const controllable = data.servers.some(server => server.control?.toggle || server.control?.connect)
      return h('div', { className: 'dcp-mcp-view' },
        h('div', { className: 'dcp-budget-head' },
          h('span', { className: 'dcp-muted', style: { flex: 1, minWidth: 0 } }, t('mcp.summary', { count: data.servers.length, tools, tokens: formatTokens(tokens), all: formatTokens(data.total.tokens) })),
          h('button', { type: 'button', className: 'dcp-link', style: { flex: 'none' }, disabled: loading, onClick: reload }, t('mcp.refresh'))),
        !compact && data.total.tokens > 0 ? h(Meter, { part: tokens, whole: data.total.tokens, label: t('section.mcp') }) : null,
        error !== null ? h('div', { className: 'dcp-error' }, error) : null,
        data.servers.length === 0
          ? h('div', { className: 'dcp-empty dcp-muted' }, t('mcp.empty'))
          : h('div', { className: 'dcp-groups' }, data.servers.map(server => h(McpServerCard, {
            key: server.name, server, t, compact,
            busy: busy[server.name], failure: failures[server.name], notice: notices[server.name], onAction: act,
            open: open[server.name] ?? (!compact && data.servers.length <= 3),
            onToggle: () => setOpen(state => ({ ...state, [server.name]: !(state[server.name] ?? (!compact && data.servers.length <= 3)) })),
          }))),
        controllable ? h('div', { className: 'dcp-faint' }, t('mcp.scope')) : null)
    }

    /** Session tab: tools grouped by source, each group expandable. */
    function ToolsTabView({ t, sessionId, logged, openPage }) {
      const { data, error, reload } = useRoute('tools/state', { sessionId }, [sessionId, logged])
      const [open, setOpen] = useState({})
      const [query, setQuery] = useState('')
      const [show, setShow] = useState(null)
      const buckets = useMemo(() => {
        if (data === null) return []
        const needle = query.trim().toLowerCase()
        const tools = needle === '' ? data.tools : data.tools.filter(tool => tool.name.toLowerCase().includes(needle) || tool.description.toLowerCase().includes(needle))
        return buildToolFacets(tools, t)
      }, [data, query, t])
      if (data === null) {
        return error !== null
          ? h(Callout, { tone: 'error' }, error, ' ', h('button', { type: 'button', className: 'dcp-link', onClick: reload }, t('retry')))
          : h('div', { className: 'dcp-faint' }, t('loading'))
      }
      const filtering = query.trim() !== ''
      const entryRow = (bucket, group) => {
        const isOpen = filtering || open[group.key] === true
        const shown = group.tools.find(tool => tool.name === show)
        return h('div', { key: group.key, className: 'dcp-tgroup', 'data-open': isOpen ? 'true' : 'false' },
          h('button', { type: 'button', className: 'dcp-tgroup-row', 'aria-expanded': isOpen ? 'true' : 'false', disabled: filtering, onClick: () => setOpen(state => ({ ...state, [group.key]: !state[group.key] })) },
            h(Chevron, { 'data-open': isOpen ? 'true' : 'false', className: 'dcp-icon dcp-chev' }),
            h('span', { className: 'dcp-tgroup-label', title: group.origin?.package?.name }, group.label),
            h('span', { className: 'dcp-tgroup-meta' }, `${group.count} · ~${formatTokens(group.tokens)}`)),
          isOpen ? h('ul', { className: 'dcp-skills' }, group.tools.map(tool => h('li', {
            key: tool.name, className: 'dcp-skill', 'data-hidden': tool.sent === false ? 'true' : 'false',
            title: `${tool.description}${tool.sent === false ? `\n\n${t('tag.notSent')}` : ''}`,
          }, h('button', { type: 'button', className: 'dcp-skill-btn dcp-skill-name dcp-mono', 'aria-expanded': show === tool.name ? 'true' : 'false', onClick: () => setShow(show === tool.name ? null : tool.name) }, tool.name),
          h('span', { className: 'dcp-skill-tokens' }, `~${formatTokens(tool.tokens)}`)))) : null,
          isOpen && shown !== undefined ? h('div', { className: 'dcp-tab-detail' }, h(ToolDetail, { tool: shown, t, data, sessionId })) : null)
      }
      return h(React.Fragment, null,
        h(ToolsSummary, { data, t }),
        h(SearchBox, { value: query, onChange: setQuery, placeholder: t('tools.search') }),
        buckets.length === 0 ? h('div', { className: 'dcp-faint' }, t('tools.empty')) : buckets.map(bucket => h('section', { key: bucket.kind, className: 'dcp-tkind', 'aria-label': t(`tkind.${bucket.kind}`) },
          h('div', { className: 'dcp-head', title: t(`tkind.${bucket.kind}.hint`) },
            h(KindIcon, { kind: bucket.kind }),
            h('span', { className: 'dcp-head-title' }, t(`tkind.${bucket.kind}`)),
            h('span', { className: 'dcp-faint' }, t('mcp.tools', { count: bucket.count, tokens: formatTokens(bucket.tokens) }))),
          h('div', { className: 'dcp-tgroups' }, bucket.entries.map(entry => entryRow(bucket, entry))))),
        (data.hidden ?? []).length > 0 ? h('div', { className: 'dcp-faint' }, `${t('tools.hiddenHead', { count: data.hidden.length })}: ${data.hidden.map(tool => tool.name).join(', ')}`) : null,
        h('div', { className: 'dcp-foot' }, h('div', null, h('button', { type: 'button', className: 'dcp-link', onClick: () => openPage('tools') }, t('tools.open'), h(ArrowIcon)))))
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

        const head = h('header', { className: 'dcp-page-head' },
          h('div', { className: 'dcp-page-titlebar' }, h(PanelIcon, { size: 22 }), h('h1', { className: 'dcp-page-title' }, t('title'))),
          h('div', { className: 'dcp-page-sub' }, t(section === 'tools' ? 'tools.subtitle' : section === 'mcp' ? 'mcp.subtitle' : view === 'library' ? 'lib.subtitle' : 'page.subtitle')),
          h(SectionTabs, { t, value: section, onChange: setSection }),
          section === 'skills' ? h('div', { className: 'dcp-subtabs', role: 'tablist' }, ['library', 'groups'].map(key => h('button', {
            key, type: 'button', role: 'tab', className: 'dcp-subtab', 'aria-selected': view === key ? 'true' : 'false', onClick: () => setView(key),
          }, t(`view.${key}`), h('span', { className: 'dcp-count' }, key === 'groups' ? draft.length : (data?.skills?.length ?? ''))))) : h('div', { className: 'dcp-subtabs dcp-subtabs-empty', 'aria-hidden': true }))
        const shell = (inner, foot, split) => h('div', { className: 'dcp-root dcp-page' }, h(Style), head,
          h('div', { className: 'dcp-page-body', 'data-split': split === true ? 'true' : undefined },
            h('div', { className: 'dcp-page-inner', key: `${section}:${view}` }, inner)), foot ?? null)

        if (section === 'mcp') return shell(h(McpView, { t, sessionId: undefined }))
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

        if (view === 'library') {
          return shell(h(SkillLibrary, {
            t, data, draft, editable: data.configWritable,
            onDraft: next => setDraft(next),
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
          h('button', { type: 'button', className: 'dcp-link', onClick: () => { setOpen(false); openPage('skills') } }, t('chip.manage'), h(ArrowIcon))))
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
