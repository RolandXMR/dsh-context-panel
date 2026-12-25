# dsh-context-panel — plan

Repo: https://github.com/RolandXMR/dsh-context-panel (empty; local checkout at `~/Desktop/Workspace/DSH/plugins/dsh-context-panel`).
Status: step 1 (skills) implemented in 0.1.0. See README.md for the shipped design. Deviations from this plan:
- Definitions use `enabled` instead of `default`.
- The UI is plain `client.js` with no esbuild step.
- Routes are `/api/context-panel/*`.

0.2.0: the UI calls skillsets "skill groups" and is titled "Context Panel". A group can hold everything else (`rest: true`). Built-in All/None presets are stored as the `*` override (`/skills all|none`, route `skills/preset`, tool skillset `all`). The tab and the page were redesigned and rescale with container queries.

0.3.0: a composer button (slot `conversation.input.left`) opens a popover with presets and group switches; bare `/skills` opens a popupSelect picker (`commandUi.decorate`). State routes accept `brief: true` (no skill list) for these light views.

0.4.0: groups are plain lists (`id`, `title`, `include`); `enabled` and `rest` are gone. New sessions start with the `default` group (or every group if none is named so). The catalog is the union of the selected groups, each skill once. None lists nothing, and skills in no group are listed while any group is selected. The skills button and `/skills` show one checklist: All, each group, None.

0.5.0: the page has two views, **All Skills** and Groups. All Skills lists every skill with its source (this project, custom folders, your skills folders, installed plugins, built into DSH, other), filters by source, group and text, and opens a detail view (package, folder, file, loader, preset or profile layer, shadowed same-name skill, invocation, instructions via `skills/detail`) with per-skill group checkboxes and a bulk add. Sources come from `lib/skills/sources.js`.

0.6.0: read-only **Tools** and **MCP** sections on the page and in the right-sidebar tab (`lib/tools/`). Tools are listed with source, registry layer, size, last-request inclusion and restrictions, and open a detail view with parameters and schema. MCP servers are listed with status, where they are set up, connection without secrets, and tools. Tool sources are worked out by `lib/tools/origins.js`, because the registry keeps no owner. The user chose view-only over per-session switches for now.

0.7.0: the All Skills and Tools list views own the page height instead of the page body scrolling: the source column and the list scroll independently, and the column folds away with a chevron in its header (a **Sources** button in the toolbar restores it). Every source group in the column folds its own entries with a caret, because the Tools view lists many plugin sources; fold state is remembered per section. The composer chip's All preset label is title-cased to match the view name.

0.8.0: MCP controls (`lib/tools/mcp-control.js`, route `mcp/set`). On/off is global and saved: Loader-entry servers through `pluginManager.setPluginEnabled`, MCP-manager servers through `configEditor.edit` of `servers.<name>.enabled`. Connect restarts the entry's fiber or calls `mcpManager.restart`. Plugin-registered servers get connect only. The client polls `mcp/state` after an action while any server is connecting.

0.8.1: the source column loses its small print and its carets. The precedence note under the column is gone, and clicking a source group heading folds its entries (the heading used to be a source filter; the narrow-layout source picker still filters by group).

0.8.2: the page opens on **All Skills** instead of Groups. Motion follows DSH instead of being absent: the source column folds by animating `--dcp-src-w` (a registered property) and the gap, a source group folds its own entries with `grid-template-rows`, chevrons rotate, detail bodies and view switches fade in, and hover backgrounds ease; durations and easing come from `--ds-transition-duration`, `-fast`, `-slow` and `--ds-ease-in-out`, with literal fallbacks, and the existing `prefers-reduced-motion` rule covers all of it.

0.8.3: the first view of the Skills section is named **Library** instead of All Skills, in both languages (`view.library`); the composer chip still says All Skills, because it names the session's All preset rather than the view.

0.8.4: the source column of Library and Tools gets a clearer hierarchy. Group headings became small-caps section titles (11.5px, 700, letter-spacing, secondary colour) with a hairline above and a hover that raises them to the primary colour; their entries are inset 32px with a 1px rail under the group icon, which replaced the per-row indent spacer.

0.8.5: the tool source buckets are named Builtin, Plugin, MCP and Other (zh 内置 / 插件 / MCP / 其他) instead of Built into DSH / Installed plugins / MCP servers / Other, which reads better under the small-caps headings and in the narrow column. Skill sources keep their own names.

0.8.6: plugin sources are labelled by package name (`dsh-context-panel`, `dsh-session-handoff`) instead of the package's `locale/*.json` title (Context Panel, Session handoff), in both the Library and the Tools column and in the skill and tool rows; the title moves into the tooltip, so `Installed plugins · dsh-session-handoff · Session handoff`. Built-in packages keep their English title as the label, with the package name in the tooltip.

0.8.7: skill sources follow the Tools naming rule — one short word per group: Project, Custom, User, Plugin, Builtin, Other (zh 项目 / 自定义 / 用户 / 插件 / 内置 / 其他) instead of This project, Custom folders, Your skills folders, Installed plugins, Built into DSH. The explanations the long labels carried stay as each heading's tooltip (`kind.*.hint`), the group order is unchanged (it mirrors DSH's own precedence), and a source entry still shows its folder path, its plugin package, or a built-in's title.

0.8.8: the source column of Library keeps one side note only, the package version (`v0.8.8`); "not created", "empty" and "`Claude Code` also uses it" are gone, along with the three `root.*` strings. A folder with no skills is already drawn in the tertiary colour, and the skill's detail view still names the other agents sharing the folder (`d.shared`) and a linked entry (`d.linkedTo`), so nothing is lost that the column was the only place for.

0.8.9: a skill folder that holds no skills is parked in one **Empty** group (zh 空目录) at the foot of the Library's source column, folded by default and greyed like the empty entries it collects, instead of sitting inside its own kind. The Library therefore reads like the Tools column — only sources with something in them stay open — while the folders DSH reads remain one click away as a place to put skills. The Tools column keeps its own rule (it lists only sources the session has tools from: there is no registry of empty tool sources, and an idle MCP server is shown in the MCP view instead).

0.8.10: the **Empty** group goes away again: a folder with no skills is not listed at all, so the Library column carries only sources that hold skills, the same rule the Tools column follows. The `kind.empty` strings and the icon that went with them are gone, and the folders DSH reads are still seeded into the column (that is what keeps their precedence rank and lets a folder entry merge with its skills), but zero-count entries are filtered out before rendering. The README table stays the reference for which folders DSH reads.

0.8.11: the Library list scrolls again. `.dcp-lib-scroll` is a flex column, and a flex child shrinks before it overflows, so with 212 skills the list was squeezed to the height of the column, cut off by `overflow:hidden`, and the column had nothing to scroll (`scrollHeight === clientHeight`). Its children now keep their natural height (`flex:none`) and the column owns the y-axis as intended; the Tools list shares that column and is fixed with it. The source column gets the same rule so a long source list cannot squash its own rows.

0.8.12: dead weight, and two guards that were wrong. The composer chip and the `/skills` picker ask for `brief` state, but the runtime still built every skill entry — one filesystem origin lookup per skill — for the route to drop, so a brief describe now counts the catalog without building entries and skips the global-layer read that only the Library needs. `headerTokens` (a full stringify of the tool list) and `params` were computed on every `tools/state` and never read; both are gone. The detail route refused skill names containing `_`, which the name matching in `core/skillsets.js` allows, so `SKILL_NAME` now spans the registry's name space (it is a hygiene check: the name reaches `skills.get()`, never a path). The two app-path predicates became one (`isAppPath`, exported from `skills/sources.js`) and the two CJK counters became one (`cjkCount`). Library and Tools now share the source column, its entries and the narrow-layout picker (`SourcesColumn`, `SourcesSelect`), with kind labels, hints and entry notes produced by the facet builders; the rendered DOM and classes are unchanged. Unused `.dcp-seg`, `.dcp-toggle*` and `.dcp-budget-label` rules and three strings left from removed features (`preset.label`, `preset.custom`, `page.patterns.none`) are deleted.

1.0.0: the first stable release. Nothing in the code changed for the number: the config surface (`skillsets`, the profile row), the HTTP routes under `/api/context-panel`, and the `skillset` tool are what a 1.x is allowed to keep. The docs were rewritten for a reader who arrives cold — a pitch and four rendered views at the top, install steps for a profile, the two halves (Host plugin, browser client) and why the client copies a few helpers instead of importing them, then one section per view, the skill-group rules, the source hierarchy, and a "For agents" block listing the routes so another agent can drive the panel without reading all of `client.js`. The screenshots come from the plugin's own stylesheet rendered against sample data, not from a capture of a running profile, because the GUI needs an authentication the built-in browser does not have; the README says so.

1.1.0: the right-sidebar tab is gone. The session-level view duplicated what the composer button, the `/skills` picker and the page already do, and it was the only reason the panel had a second set of narrow-layout rules. Removed with it: `makeSessionTab` and its `GroupCard`, `ToolsTabView` (the page's `ToolLibrary` does that job), the `compact` variants of `McpView` and `McpServerCard`, the `TAB_ID` type registration and the `sidebar.right.pane.tab` slot, the `@deepseek-ai/dsh-client-ui-sidebar-right` client injection, the `.dcp-tab`, `.dcp-tab-detail`, `.dcp-tgroup*`, `.dcp-tkind`, `.dcp-presets`, `.dcp-pill`, `.dcp-head*`, `.dcp-foot`, `.dcp-skills`, `.dcp-skill-btn` and `.dcp-mcp-inline` rules, the 460 px container query and the tab's own rules in the 300 px one, and the 20 strings only the tab read (`noSession`, `budget.listed|saved|all`, `guide.description`, `footnote`, `edit`, `empty.title|action`, `tools.open`, `select.label`, `preset.reset`, `session.changed`, `ungrouped*`, `inherited`, `noMask`, `incomplete`, `search`, `search.none`). The page, the composer button, the `/skills` command and the `skillset` tool are unchanged, as are the routes and the config surface.

1.3.0: the `/skills` command is gone, and the code was swept for dead weight. The composer button and the page were the only entry points anyone used, so the command, its `list`/`ls` aliases, its status table, the `commandUi` picker decoration and the `@deepseek-ai/dsh-client-ui-commands` client injection were all removed. A switch is still a log record — the routes in `lib/skills/routes.js` append the same `command/run` + `command/done` pair the command used to produce, as one batch append so the log never holds a run without its done, with a one-line outcome so the conversation row says which group changed — so replay, resume, fork and the projection fold are unchanged (the fold still reads the `enable`/`disable` words 1.0–1.1 logs may contain). The cached catalog is now invalidated from `sessionProjections.onEventChanged` (documented to run after every projection unit is driven) instead of the old `session/event` listener that compared views with a WeakMap; that removes the hidden dependency on listener order. Also removed: `lib/skills/format.js` (merged into the tool that was its only caller), the unused `ctx` parameter of `createTool`, `describe()` fields no consumer read (`sessionId`, `subagent`, `complete`, `overrides`, `problems`, `inherited`, `per-group overridden`), the unread tools/MCP view fields (`cwd`, `servers`, `detail.name`, per-server `entryId`, `manager`, `statusKnown`, `toolCount`), the dead `escape()` in `tools/origins.js`, the duplicate action check in `mcp/set`, the redundant `liveAgent` lookup before `resolveAgent`, `return` values nobody used (`perAgent`, `installSkills`, `installTools`, both `annotate()`s), fifteen `export` keywords with no importer, three dead client DICT keys plus the `cmd.*` picker strings, the no-op `Style()` component, `SkillRows`' unreachable `limit`/`onMore` branch, and four dead CSS declarations (`[data-tone="done"]`, `.dcp-dot[data-on]`, a shadowed `.dcp-card-head` background and a shadowed `row-gap`). Tests: 15 smoke (regressions for the recorded pair, for the one-shot catalog invalidation and for a refused pair that logs nothing), 16 MCP login, 17 panel UI (regressions that the command cannot come back, and that the tools section still names its session). The colour work of the same release is in README "Visual refresh (1.3.0)".

A final review pass for 1.3.0 fixed: route input checked before a session is opened, prototype names refused as presets, `skills/save` without a list refused instead of wiping the groups, a composer button that kept the previous session's state after a conversation switch, a superseded login marking its server failed, a saved login reported as failed when only the restart after it failed, a network blip hiding Login for five minutes (failed discovery now cached 30 s), a throwing callback-origin lookup, `expandTemplates` written into MCP-manager entries, one bad server stopping the background token refresh for the rest, untranslated and invalid ARIA labels in the composer popover and pattern chips, and case-sensitive skill search. It also removed never-matching CSS rules, duplicate selectors and dictionary keys, and unused parameters.

1.4.0: the panel gains a **Connectors** section backed by DSH's official `connectorAccounts` registry, with account phases, connector-provided copy and a connect/disconnect switch that delegates to the account's own operation and localized confirmation. Skills groups gain explicit `enabled` flags plus a built-in `Ungrouped` group for unmatched skills; it starts on, can be switched per session and never enters config drafts. The Skills UI is rebuilt around the mineral-signal visual system, a neutral metric strip, a rule composer with a custom skill-suggestion list instead of the native datalist, a collapsible matched-skills summary and title-cased composer labels. MCP on-demand servers list their complete remote tool catalog through a bounded `mcp/tools` probe, gated to `mcpManager`-managed servers and invalidated when a connection changes. Review fixed connector disconnect selecting reauthorize on an MCP-backed account, restored the Ungrouped matched-skill count/cost copy, stopped probing non-manager MCP servers, removed the dead `dcp-matches-head` CSS and `lib.group.none` dictionary key, and brought README, DETAIL and locale copy in line with the connector controls.
## 1. Purpose

One place to control **what goes into an agent's context**: skills, tools and the system prompt. Control works at two levels:

- **Profile level**: definitions such as skillsets, and later toolsets and prompt snippets.
- **Session level**: which of them are active in this session.

**Step 1 covers skills only.** Tools and system prompt get their slots in the layout and code structure now, but no behaviour.

### The problem step 1 solves

- Every new session lists about **213 skills, ~81k characters (roughly 20–25k tokens)**, and that list is sent with every request.
- 204 of them are `bytedance-*` skills from `~/.agents/skills` (96% of the size), and most tasks need none of them.
- That folder is shared with Claude Code (`~/.claude/skills` is a symlink to it), so the skill files must not be moved or edited.

### Relation to dsh-context, which is already installed

The two plugins are complementary, and step 1 must not collide with it.

| | dsh-context (bowenliang123) | dsh-context-panel (ours) |
|---|---|---|
| Role | **Observe**: stats, timeline, context browser, fleet | **Control**: choose what the context contains |
| Left-bar row | "Context Insights / 上下文洞察" | "Context Panel / 上下文面板" |
| Right-sidebar tab | "Context / 上下文", "Fleet" | "Context Panel / 上下文面板" |
| Slash command | `/context` | none: the command and its picker were dropped in 1.3.0 (the composer button and the page do the switching); **never `/context`** |

## 2. Research summary (step 1 relevant)

Full reports are in `/tmp/skillres/reports/{skill-hub,managers,folder}.md`. **None** of the existing skill plugins supports per-session control.

| Plugin | "Disable" or "group" mechanism | Scope | Take-away |
|---|---|---|---|
| dsh-skill-mcp-panel (removed) | Renames `SKILL.md`; groups only change the display | Global, on disk | Avoid: it would also hit Claude Code |
| dsh-skill-hub | Re-publishes skills in each **agent's layer** with `modelInvocable:false` | Global | **Reuse the per-agent layer technique** |
| @michengai/dsh-skills-manager | Same-name skill copies registered on `agent/created`; categories | Global | Reuse `token-count.js` (MIT); its layout is a reference |
| dsh-skill-folder | Rewrites the catalog text plus a `skill_search` tool | Global, soft hide | Copy the search idea; avoid the text rewrite (blocked on 0.2.2 anyway) |
| dsh-tool-folder | Folds the tool list per request | — | Does nothing on 0.2.2; for later tool work use `agent.ctx.tools.restrict` |
| skill-map / skill-explorer / knj | Display-only categories, or a frontmatter flag | Global | Its UI notes: never register into `rightbar`; use the keyed tab slot |

### Pitfalls to design against

- **Leaked per-agent registrations after a plugin reload** (skill-hub issue #24).
- **Hiding everything when the state file is unreadable** (skills-manager issue #63). This plugin must fail open instead.
- **Change-event loops at 100% CPU** (panel v2.3.5).
- **Bundling host `@deepseek-ai/*` packages**, which leaves a second copy in the profile.
- **Per-request lists or `system-prompt/assemble` rewrites**, which break the prompt cache.

## 3. Host mechanics, verified in the DSH 0.2.2-rc.5 source

- **Where skills come from.** Presets own skill discovery (the host's `skill-filesystem` row is disabled). The registry stacks layers global → preset → **agent**, and the nearest layer wins a same-name skill outright.
- **How the catalog is built.** On every `agent/pre-step`, `dsh-tool-skill` takes `snapshot({cwd, scope: agent})` and keeps the model-invocable skills. When their digest changes, it **appends** a replacement catalog, so the cached prefix stays intact.
- **Calling a hidden skill.** The `skill` tool refuses skills that are not model-invocable, but a user typing `/name` still works.
- **Agents.** Available hooks: `agent/created` (sources `startup|resume|clear|compact`), `agent/disposed` and `agents.list()`. The agent is its own scope key, and its parent scope is the preset. Session headers carry `parentSession`, `origin`, `isSeeded` (fork) and `agentPreset`.
- **Client slots.**
  - Left-bar row: `sidebar.panellist` plus a `main` page with the same key.
  - Right-sidebar tab: `ctx.sidebarRightTabs.register` plus `sidebar.right.pane.tab` and `.title` with the same key.
  - Plugin page card: `plugins.bundle.config`.
  - dsh-better-sidebar coexists with host right tabs; dsh-context uses this exact path.

## 4. Concepts

- **Skillset**: a named set of skills defined by patterns (an exact name or `prefix*`), with a profile-wide default of `on` or `off`.
- **Session skillsets**: the skillsets active in one session, which start from the defaults.
- **Visibility rule.** A skill is listed when it matches an active skillset, or when it matches no skillset at all. Any other skill is **hidden**: it is not in the catalog and the `skill` tool refuses it, but `/name` still loads it.

Initial definition (the `bytedance` grouping you confirmed):

```yaml
skillsets:
  - id: bytedance
    title: ByteDance internal platforms (bytedcli)
    default: off
    include: ['bytedance-*', 'bytedcli', 'bits-code-guard', 'bytediff-denoising',
              'psm-onboarding', 'cpu-optimization-benefit', 'codexhost-delegation']
  - id: research
    title: Paper reading
    default: off
    include: ['paper-reading-workflow']
```

Every other skill stays visible: code-quality-gate, dsh-doc, dsh-browser, office*, session-handoff, answer-me-with-html, ui-ux-pro-max and so on.

## 5. Layout

### 5.1 Package layout (modular, so tools and prompts slot in later)

```
dsh-context-panel/
├─ package.json            engines.dsh ">=0.2.2-rc.5 <0.3.0-0"; host packages as optional peers only;
│                          dsh.bundle.patch; dsh.client {platform: web, inject: [...]}; exports ./client
├─ cordis.patch.yml        insert { id: context-panel, name: dsh-context-panel } + default config
├─ index.js                host entry: Config schema, wires core + modules
├─ lib/
│  ├─ core/
│  │  ├─ agents.js         per-agent lifecycle: agent/created|disposed, existing agents, disposers kept
│  │  │                    in BOTH agent.ctx.effect and the plugin's own effect, keyed by agent object
│  │  ├─ state.js          per-session state = ctx.sessionProjections unit 'context-panel'
│  │  │                    (folds our command/tool events); exposes wire.view to the client
│  │  ├─ definitions.js    profile definitions (Config) + validation + pattern matching (pure)
│  │  ├─ api.js            host API for the client (typed remote or HTTP; see 5.4)
│  │  └─ tokens.js         token estimate (adapted from skills-manager token-count.js, MIT)
│  ├─ skills/              ← STEP 1
│  │  ├─ mask.js           per-agent skill provider that hides inactive-skillset skills
│  │  ├─ tool.js           agent tool `skillset` (list / search / load / enable / disable)
│  │  ├─ command.js        /skills
│  │  └─ catalog.js        effective catalog + cost for a session (feeds UI and tool)
│  ├─ tools/               later: toolsets via agent.ctx.tools.restrict, fixed per session
│  └─ prompt/              later: system-prompt view (sections) + per-session additions
├─ client/                 React sources (built by esbuild into lib/client.js, module-loader format)
│  ├─ index.jsx            registers slots; one shell, three section tabs
│  ├─ SessionTab.jsx       right-sidebar tab (session level)
│  ├─ Page.jsx             main page (profile level)
│  ├─ sections/Skills*.jsx Skills section for both surfaces
│  ├─ sections/Tools*.jsx, Prompt*.jsx   placeholders ("coming soon"), hidden by default
│  └─ ui/                  own small controls (switch, list row, badge) styled with --dsw-alias-* tokens
├─ skills/context-panel/SKILL.md   short agent usage note (itself ungrouped, ~300 chars)
├─ locale/en.json, locale/zh.json  all visible strings
├─ docs/DETAIL.md, docs/preview.svg, icon.svg, README.md, README.zh.md
└─ test/smoke.mjs          fake registry / agents / session log; pure matcher tests
```

### 5.2 UI layout: right-sidebar tab (session level, used most)

The tab is titled "Context Panel" and lives in the right sidebar beside Files, Changes and dsh-context's "Context".

```
┌ Context Panel ─────────────────────────────┐
│ [ Skills ]  Tools·soon   Prompt·soon       │  ← section tabs (step 1: Skills only)
├────────────────────────────────────────────┤
│ Skill catalog in this session              │
│ 22 listed · ~1.4k tokens   (hidden 211)    │  ← summary line
├────────────────────────────────────────────┤
│ Skillsets                                  │
│ ● bytedance      211 skills  ~20k tok  [○ ]│  ← switch = this session only
│ ● research         1 skill   ~0.1k tok [○ ]│
│ ○ ungrouped       22 skills  ~1.4k tok  —  │  ← always on, no switch
├────────────────────────────────────────────┤
│ 🔍 filter skills…                          │
│ ▸ bytedance (hidden)                       │  ← collapsible member lists
│ ▾ ungrouped                                │
│    code-quality-gate          ~90 tok      │
│    session-handoff           ~120 tok      │
│    …                                       │
├────────────────────────────────────────────┤
│ Turning a skillset on adds one updated     │  ← footnote on cost behaviour
│ skill list to this conversation.           │
│ Edit skillsets →  (opens the main page)    │
└────────────────────────────────────────────┘
```

- A switch runs the same path as `/skills on|off`, so the change is recorded in the session log and the UI simply re-renders from the projection.
- If no session is open, the tab shows a hint to open one.

### 5.3 UI layout: main page (profile level)

The page opens from the left-bar row "Context Panel" (`sidebar.panellist` row plus a `main` page, key `dsh-context-panel`). It is a full centre page, matching the host's Plugins page in spacing, rows and typography.

```
┌ Context Panel ──────────────────────────────────────────────────────────┐
│ [ Skills ]   Tools·soon   System prompt·soon                            │
├─────────────────────────┬───────────────────────────────────────────────┤
│ Skillsets        [+ New]│ bytedance                         [Delete]    │
│ ▸ bytedance   off  211  │ Title   [ByteDance internal platforms…     ]  │
│ ▸ research    off    1  │ Default [ off ▾ ]   (applies to new sessions) │
│ ─────────────           │ Patterns                                      │
│   ungrouped        22   │  [bytedance-*] [bytedcli] [bits-code-guard] + │
│                         │ Matches 211 skills · ~20k tokens              │
│                         │ ┌ preview ──────────────────────────────────┐ │
│                         │ │ bytedance-abase   ~95 tok   ~/.agents/…   │ │
│                         │ │ …                                         │ │
│                         │ └───────────────────────────────────────────┘ │
│                         │ Conflicts: none   Unmatched patterns: none    │
├─────────────────────────┴───────────────────────────────────────────────┤
│ Default catalog for new sessions: 22 skills · ~1.4k tokens (was ~20k)   │
└─────────────────────────────────────────────────────────────────────────┘
```

- **Left column:** skillset list plus a pseudo-row "ungrouped".
- **Right column:** an editor with a live preview of the matched skills and their cost.
- **Saving** writes the plugin's Config row in `cordis.patch.yml`, through the host config API. Live sessions are not changed retroactively; new defaults apply to new sessions.

### 5.4 Data flow

- **Session state.** The host projection's `wire.view` (`{skillsets:[{id, active, count, tokens}], listed, hidden}`) is read in the client through the slot's session selector. The client never folds events itself.
- **Session mutations.** The client calls a host API, `setSkillset(sessionId, id, on)`. The host runs `ctx.commands.execute(agent, '/skills on <id>')`, so the change is logged as a `command/run` event and the projection picks it up.
- **Definitions.** The client reads and writes them through a host API that validates and then updates the Config row.
- **API transport:** a typed remote service if the host allows a plugin to register one; otherwise HTTP routes under `/api/context-panel/*` behind the host's `/api` access check. Phase 0 decides which.

## 6. Skills module: behaviour

### 6.1 Masking, one provider per agent

1. **Registration.** On `agent/created`, and for agents already alive when the plugin loads, register a provider named `context-panel` into the agent's layer through `agent.ctx`. The disposer is kept twice, as in 5.1. A provider left over from an earlier load is replaced, never duplicated.
2. **`list()`.**
   - Take `base = ctx.skills.snapshot({cwd, scope: scopeParentOf(agent)})`, i.e. global plus preset without the mask, so there is no recursion.
   - Return only the **hidden** skills, as copies with `modelInvocable:false`; `userInvocable` is preserved.
   - Read the parent scope on every call, because a blank session can be recomposed under another preset.
3. **`get()`.** Delegate to `ctx.skills.get(name, {cwd, scope: parent})`, so `/name` keeps working.
4. **On a change,** call `control.invalidate()` once. The host then appends one replacement catalog, to that session only.
5. **Fail open.** Any error returns `[]`, which hides nothing, and is logged.
6. **Fallback,** if registering on `agent.ctx` is restricted: mount a tiny plugin with `inject:['skills']` into `agent.ctx`. That pattern is proven for tools by skill-mcp-panel.

### 6.2 Session state

- A projection folds `/skills` `command/run` events and successful `skillset` tool results. This gives resume and replay for free, and forks inherit through the copied log.
- **Subagents** start with their parent's active skillsets (`header.parentSession`; your answer is pending, and the plan assumes yes).
- **Fallback,** if the projection cannot see the needed fields: a JSON sidecar keyed by session id, with atomic writes, failing open.

### 6.3 Agent tool `skillset`

The schema is static, so it is cache-stable. Its description lists the skillsets once, for example `bytedance (211, ~20k tok, off)`.

| Action | Effect | Catalog change |
|---|---|---|
| `list` | Skillsets with on/off state, count and cost | none |
| `search {query}` | Keyword/BM25 search over **hidden** skills (name and description) | none |
| `load {name}` | Returns one hidden skill's full body, in the host `<skill_content>` format | none |
| `enable` / `disable {id}` | Switches a skillset for this session | one replacement catalog |

Intended flow for a ByteDance question: `search "tce deploy"`, then `load bytedance-tce`.

### 6.4 Command `/skills`

`/skills` shows a status table. `/skills on <id>`, `/skills off <id>` and `/skills reset` change this session.

## 7. Phases

| Phase | Scope | Done when |
|---|---|---|
| **0. Spike** (about 1 hour, in a throwaway session) | Mask on one agent; slot registration; API transport choice; config write path | The catalog shrinks, `/bytedance-tce` still loads, a plugin reload leaks nothing, and a tab renders |
| **1. Skills core** | definitions, mask, projection, `skillset` tool, `/skills`, smoke test | See verification below |
| **2. Skills UI** | right-sidebar tab, then the main page Skills editor | Toggles round-trip through the log; edits update Config; light and dark themes and zh/en |
| 3. Tools | toolsets via `agent.ctx.tools.restrict`, chosen at session start | later |
| 4. System prompt | read-only section view, then per-session additions | later |

### Phase 1 verification (live)

- **Catalog size.** A new session's catalog is about 4–6k characters instead of about 81k, measured from the session log.
- **Hidden skills.** `skill bytedance-tce` is refused while the skillset is off, while `skillset search`/`load` and `/bytedance-tce` work.
- **Switching.** `/skills on bytedance` appends exactly one replacement catalog, and `off` reverses it.
- **Persistence.** The state survives a DSH restart (resume), a fork inherits it, and a subagent inherits it.
- **Plugin toggles.** Turning the plugin off and on leaves no stale masks, and turning it off restores the full catalog.

## 8. Risks and open questions

- **Registry re-entrancy:** `snapshot()` is called from inside a provider's `list()`. The phase 0 spike settles it.
- **Config writes from the page:** the host API needs confirming. If no supported path exists, keep the definitions in `$DSH_HOME/context-panel/skillsets.json` and treat Config only as the seed.
- **Label confusion with dsh-context's "Context" tab:** the proposed label is "Context Panel / 上下文面板". Tell me if you prefer something else, e.g. "Context Control".
- **Pending answers:**
  1. Should subagents inherit the parent's skillsets? (Assumed: yes.)
  2. Should I commit this plan as the first commit of the repo?
