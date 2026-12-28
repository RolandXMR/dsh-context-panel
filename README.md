# dsh-context-panel

A [DeepSeek Harness](https://github.com/deepseek-ai) plugin that shows what is in an agent's context — every skill it can load, every tool it can call, every MCP server behind those tools, and the official connector accounts registered with DSH — and lets you switch skill groups per session and MCP servers on or off.

![The Library view filtered to the Default group: a sources column, then the group's skills with their source, groups and catalog size](docs/images/library.png)

*The screenshots are rendered from this plugin's own stylesheet against sample data, not captured from a running profile. Skill and source names are real; counts, and the extra MCP servers shown to illustrate the reconnecting and off states, are illustrative.*

## What you get

| View | What it shows | What you can do |
|---|---|---|
| **Skills → Library** | Every skill DSH can load, its source, its groups, its catalog size | Filter by source, group or text; open a skill for its package, folder, file, loader and instructions; tick the groups it belongs to |
| **Skills → Groups** | The skill groups defined for the profile, with a live preview of what each one matches | Create, edit, delete and save groups |
| **Tools** | Every tool the model can call, where it came from, who has it, its size per request | Read-only, with a full detail view per tool |
| **MCP** | Every MCP server, its loading mode and status, and the tools it injects or contains | Turn a server on or off, restart it, or log in where OAuth is supported |
| **Connectors** | Every account registered by an official connector, including its current phase and implementation kind | Connect or disconnect where the connector offers that operation; other account actions remain on its Plugins page |
| **Context side card** | A **Context** tab beside Files, Tasks and Side chat: the tools and skills this session has used, counted from its log, with how they relate to the session's current tools and skill catalog | Read-only; click a row or **Context Panel** to open that section of the panel |

The page is a left-sidebar entry plus a `main` page. Per session, the same groups are switched from a button next to the message box. The page has Skills, Tools, MCP and Connectors sections. The Context side card lives in Better Sidebar's side card (and falls back to DSH's own right sidebar).

## Install in a DSH profile

The plugin is a normal bundle. Point the profile at a checkout or a published package, and list it in `dsh.profile.bundles` — two entries in the profile's `package.json` (other entries omitted):

```json
{
  "dependencies": { "dsh-context-panel": "link:/path/to/dsh-context-panel" },
  "dsh": { "profile": { "bundles": [ "dsh-context-panel" ] } }
}
```

`plugin_manager install_bundle <spec>` (or **Plugins → Add plugin** in the app) installs a package as a bundle of the running profile; a directory path works for a checkout. Requirements: DSH `>=0.3.0-rc.5 <0.5.0`, Node `>=22` (`package.json`).

What to expect after a refresh: a **Context Panel** row in the left sidebar and a skills button in each open session's composer. The page opens on **Skills → Library**, and the skills and tools sections need an open session, because both are read through a session's agent preset and workspace; MCP servers are profile-wide.

`cordis.patch.yml` in this package inserts one Host row with an empty `skillsets` list. The browser half needs no build step and no separate install: `package.json` declares `dsh.client` (`platform: web`, the client packages it injects), and DSH loads `client.js` into the page.

**Reloading.** Host changes (`index.js`, `lib/`) take effect when the plugin is reloaded. `client.js` changes take effect on a page refresh. Saved skill groups are neither: the `skillsets` config field is volatile, so a save updates the running plugin and open sessions use it from their next step (`index.js#L38`, `lib/skills/index.js`).

## The two halves

| Half | Files | Job |
|---|---|---|
| Host | `index.js`, `lib/` | Config schema, the session projection, the skill mask, the `skillset` tool, the tool and MCP readers, and the JSON routes under `/api/context-panel` |
| Browser | `client.js` | The page and the composer button; one file, loaded as `window.__ModuleLoader__.load(...)` (`client.js#L17`), plain React with `h = React.createElement` |

The browser half imports nothing from `lib/`. The helpers it needs — glob matching, group membership, the `default` rule, small display formatters — are copied into `client.js#L548-L643`, with `lib/core/skillsets.js` as the reference for the matching rules. That is deliberate: `client.js` is served as one file to the browser, and an import from `lib/` would have to be bundled first. The cost is that the pattern syntax and the reserved ids exist twice; a change belongs in both copies and in `test/smoke.mjs`.

The panel is written against DSH's own design tokens (`--dsw-alias-*`, `--ds-transition-duration*`) and container queries, so it follows the host theme and rescales to the width it is given (`client.js#L662`, `client.js#L1007-L1038`).

## Context side card

The **Context** side card is built from the same side-card kit as the Memory, Sessions and Artifacts cards (one type scale, tinted stat tiles, quiet cards, the same selected/focus/reduced-motion states). It registers as a Better Sidebar tab (`betterSidebar.registerTab`, order 37) and falls back to a tab of DSH's own right sidebar (`sidebarRightTabs` + `sidebar.right.pane.tab`) without Better Sidebar.

- **Header:** a Tools / Skills switch with the number of distinct tools or skills used, a summary line that ties the counts to the Context Panel — *2 of 47 available* for tools, *2 of 22 listed* for skills — and a refresh button. It polls `/api/context-panel/usage/state` every 2.5 seconds while the tab is visible and the document is not hidden, and reloads when the window regains focus.
- **Tiles:** clickable origin-filter tiles count the used tools or skills per source kind (Builtin / Plugin / MCP, plus Other when present; skills only when two or more kinds are used). Clicking a tile hides or shows that kind and the footer reports how many rows are hidden.
- **Lists:** one row per used tool or skill, ranked by use count. A tool row shows its origin kind (Builtin / Plugin / MCP / Other), its source, and a *Not available now* or *Not in context* chip when the Context Panel no longer lists it; a skill row shows *Hidden now* or *Not in catalog* in the same situations. The skills footer names the active skill groups (or that every/none are on) and, when a tile hides rows, how many are hidden. Clicking a row expands its details in place (description, source, usage share, context cost, layer/groups and status); its **Open {section} in Context Panel** button, or the footer's **Context Panel** link, opens the Context Panel page at the Tools or Skills section (`pageOpener`).
- **Counting:** the host-only `contextPanelUsage` session projection folds `tool/call` and `tool/ptc-dispatch` events as one tool call each, successful `skill` tool calls, successful `skillset` calls with `action: 'load'`, and user `/name` invocations (`user/message` with `source.kind = 'skill-invocation'`); a failed skill load never counts, and pending loads are dropped at `turn/end`. The route joins those counts with the same `tools/state` and `skills/state` handlers the page uses (briefly cached, 4 seconds) so the row chips and summary match the Context Panel.

## Visual style (1.4.0)

The page, composer picker and panels use one premium instrument language: neutral
host surfaces, restrained typography, hairline dividers and a small mineral signal
for orientation. Skills uses violet, Tools teal, MCP blue and Connectors terracotta;
these signals mark the active rule, title mark, source and group rails, glyphs,
meters and selected rows instead of washing every card in a category colour.

- **Interaction** keeps the host-derived indigo accent for focus, links and primary
  actions. Green, amber and red remain reserved for real operational states such as
  connected, waiting or failed, with shape and copy carrying the same meaning.
- **Surface hierarchy** stays quiet: neutral cards with soft elevation, compact
  control geometry for inputs, chips, switches and primary actions, and selected
  rows that receive only a tinted rail and wash of the section signal.
- **Layout** is editorial rather than pill-shaped: the page header and top-level
  section switcher sit above the Skills Library/Groups tabs and the metrics strip.
  Skill Groups reads as a collection rail plus selected-group workspace, with impact
  metadata in the editor header and a labelled disclosure for the matched-skill
  preview. Narrow panels turn the rail into a compact scrollable row while keeping
  budget, unsaved state, Revert and Save together in the footer.
- **Accessibility and motion** follow the host theme, including the portalled
  composer picker; tab navigation works with Arrow keys, Home and End, focus stays
  visible, safe-area padding is respected, and reduced-motion disables transitions
  and animations.

The screenshots below predate this visual refresh.

## Library

Every skill DSH can load, from every source the registry merges. Each row gives the skill's name, up to two lines of its description, its source, the groups whose patterns match it, and its estimated size in the catalog (`client.js#L1587`).

- **The sources column** lists each kind with a count, and each source under it with its own count: a folder path for project, custom and user skills, a package name for plugins, the package title for built-in ones, plus a package version when there is one. Clicking a source filters the list; clicking a kind heading folds its entries away without changing the filter, and a kind holding the selected source stays open (`client.js#L1421`). The chevron in the column header folds the whole column, and **Sources** in the toolbar brings it back (`client.js#L1478`).
- **The toolbar** filters by group (`Any group`, each configured group, and the built-in `Ungrouped`), sorts by name, source or catalog size, searches names and descriptions, and adds every shown skill to a group in one step (`client.js#L1564`).
- **A row opens** into a detail view: description, source with the folder or package and version, the file path with a copy button, the loader that provides it, whether it is available to every agent preset or only the session's, who can invoke it (the model from the catalog, you as `/name`, or both), a warning when it replaces a same-name skill from another source, one checkbox per group, and the skill's instructions fetched on demand from `skills/detail` (`client.js#L1297`).
- **Saving.** Group checkboxes and the bulk add edit a draft. The footer shows unsaved changes and writes them with **Save**, which calls `skills/save` and updates the profile's plugin config; **Revert** drops the draft. Where the profile cannot write plugin config, the footer says so and Save stays disabled (`client.js#L2307`).

The **Groups** tab next to it is where the definitions themselves are edited: title, id, a **Start on new session** switch, name patterns with a custom skill-suggestion list, a matched-skills summary with count, cost, filter and a collapsible preview, and the same Save button (`client.js#L2260`).

### Narrow layouts

![The same Library view at 560 px wide: the sources column is replaced by a select](docs/images/narrow.png)

Below 820 px of panel width the source column is dropped and the same sources appear as a select in the toolbar; below 640 px the list rows lose their column headers and stack their source and groups under the name (`client.js#L1007-L1038`).

## Tools

![The Tools view: total per request, a bar split by source, and the tool list](docs/images/tools.png)

Every tool the session's agent can call, with its source (Builtin, Plugin, MCP, Other), the layer it is registered in — all sessions, the agent preset, or this session only — and its estimated size per request (`client.js#L1800`). The bar above the list splits the total by source, and the summary names how many tools were in the session's last request.

The size is `JSON.stringify({ name, description, parameters })` estimated at one token per CJK character and one per 3.4 characters otherwise, which is the part of a definition the model receives (`lib/tools/runtime.js#L27`).

A row opens into its full description, a parameter table, the raw JSON schema, the owning package and version, whether it was in the last request, and whether it replaces a profile tool of the same name (`client.js#L1752`). Tools the session is restricted from — by plan mode or a subagent's limits — are listed separately below, marked `hidden here` (`client.js#L1837`). Nothing here switches a tool: the view is read-only.

## MCP

![The MCP view: server cards with one merged tools list](docs/images/mcp.png)

Every MCP server in the profile appears as one card. Its header keeps the **on/off switch**, status, token summary, and available **Login** / **Restart** actions visible even when the card is collapsed. The open card contains one **Tools** list:

- eager tools are tagged **In Context**;
- on an on-demand server, `load_tools` is **In Context** and the tools it can load are **On Demand**;
- loaded tools show their description and estimated cost, while restricted tools are marked **Restricted**. Contained tool names come from the MCP manager's probe.

On-demand loading follows the server's `toolLoading` setting. The loader counts as an injected tool, while the `N of M loaded` count includes only the server's real tools. When a direct Loader-entry server is outside the MCP manager, its contained count still comes from the live status but the probe cannot supply the names.

In **1.2.0**, connection retries are labelled **Restart**, separately from **Login**. **1.2.1** fixes Desktop login opening: it opens the real authorization URL instead of an unsupported blank popup, and always offers an **Open login page** link. The MCP screenshot above shows the current card layout.

Each card offers the controls its server supports:

- **On/off.** Saved in the profile and applied to every session. A server that is its own Loader entry is switched through the plugin manager, the way Settings → Plugins does it; a server in the MCP server settings has its `enabled` field changed through the config editor, with its other fields kept (`lib/tools/mcp-control.js`).
- **Restart.** Opens a new connection **with the existing credential** and resets the retry count: the MCP manager's `restart(name)` for a managed server, a restart of the server's plugin for a Loader entry. It is not a sign-in action.
- **Login.** Offered for editable, enabled Streamable HTTP servers that advertise authorization-code OAuth, S256 PKCE and dynamic client registration. Login prepares the authorization URL and opens it in the browser (the system browser in Desktop). An **Open login page** link is always available if automatic opening does nothing. No blank popup or window handle is required. The Host exchanges the code, saves a grant in DSH's credential store, and edits only this server's Authorization header to a dedicated credential reference (a standalone MCP-client entry also gets `expandTemplates: true` so the reference resolves) before restarting it. Existing non-Authorization headers and other settings are preserved. Access and refresh tokens never reach the panel or profile YAML.

After a restart the view follows connection status for up to 45 seconds. Login is followed for up to ten minutes; expired, declined and failed logins are reported. If the authorization is saved but the restart after it fails, the login still counts as done and the card asks for a Restart. A `401` or rejected credential gets guidance explaining why Restart cannot repair authentication.

Login uses one exact callback on the **existing** WebServer, not another GUI or listener. Callback state is random, expiring and one-use, bound to the entry, endpoint and callback authority; code exchange uses PKCE and issuer checks. Saved refresh tokens are rotated through the credential store when a known access-token expiry approaches, only while that server is still bound to the panel's dedicated reference. Background refresh never opens a browser. The original credential reference is not deleted.

Login requires the installed MCP SDK's OAuth helpers, a writable credential store/config editor, and this GUI's HTTPS or loopback HTTP callback. Stdio servers, runtime-only or read-only entries, servers without advertised OAuth/DCR/S256, URLs containing credentials/query strings, pre-registered-only clients, and DPoP tokens are not supported by this login path; configure their credentials through their owning plugin or settings instead. Closing or reloading the panel plugin cancels unfinished logins. A server a plugin adds at runtime can be restarted but not switched off or logged in here. MCP servers add tools, not skills.

## Connectors

The **Connectors** section reads the official `connectorAccounts` registry and shows each registered connector account with its localized title, package, connection phase and connector-provided status text. Where the connector exposes a connect or disconnect operation, its switch starts that operation with the connector's own localized confirmation; other account actions remain on the connector's page under **Plugins**.

Notion appears in both places for different reasons: its connector is backed by a hosted MCP server, so **MCP** shows the server and tools while **Connectors** shows the account. Feishu is CLI + Skills backed, so it appears in **Connectors** (and provides the `feishu` skill) without being mislabelled as an MCP server.

## Skill groups

A group (a "skillset") is a title, an id, and a list of skill names or globs. A skill can be in several groups, and nothing on disk is touched: grouping only changes what a session's catalog lists.

The definitions are the `skillsets` key of the plugin's row in the profile's `cordis.patch.yml`:

```yaml
- id: context-panel
  name: dsh-context-panel
  config:
    skillsets:
      - id: bytedance
        title: Bytedance
        enabled: false
        include: [bytedance-*, bytedcli, bits-code-guard, bytediff-denoising,
                  psm-onboarding, cpu-optimization-benefit, codexhost-delegation]
      - id: default          # starts on in new sessions
        title: Default
        enabled: true
        include: [answer-me-with-html, code-quality-gate, dsh-browser, dsh-doc,
                  office, office-docx, office-pptx, office-xlsx,
                  paper-reading-workflow, session-handoff, ui-ux-pro-max]
```

- **Ids** are lowercase letters, digits, `-` and `_`, at most 48 characters, unique, and not `all` or `none` (`lib/core/skillsets.js#L30`).
- **`include`** holds exact names and globs, with `*` and `?` as the wildcards: `bytedance-*` and `office*` are both valid patterns (`lib/core/skillsets.js#L101`). A pattern that matches nothing is flagged in the editor, and the page offers to add the skills that are in no group.
- **`enabled`** chooses whether new sessions start with the group on. The Groups editor has a **Start on new session** switch for each group; saving writes explicit flags. When a config omits the flag, the legacy rule applies: the `default` group starts on, or every group when no `default` group exists.
- **Ungrouped** is a built-in group for skills that match no configured group. Select it from the composer alongside the other groups, or use `@ungrouped` with the `skillset` tool. Membership updates automatically when group definitions change.
- **New sessions** start with Ungrouped and every configured group whose `enabled` is true.
- **A session selects any number of groups.** Its catalog is the union of the selected groups, each skill once. With every group off, the catalog is empty. The `skillset` tool can still find and load hidden skills, and you can still run them as `/name` (`lib/skills/mask.js#L1`).
- **All** and **None** are built-in presets stored as a single `*` override; an explicit group id still beats `*`, and **Reset** returns to the new-session selection (`lib/core/skillsets.js#L152`).
- **Per session**, the selection is changed from the skills button in the composer or the agent's own `skillset` tool. The button's routes append one `command/run` + `command/done` pair to the session log (the same vocabulary a slash command would produce, and what older logs already contain); the tool records the same overrides in its result's `meta`. The session projection folds both, so a switch survives resume, replay and fork, and no files are written (`lib/skills/routes.js#L51`, `lib/core/state.js#L99`); the cached catalog is invalidated from `sessionProjections.onEventChanged`, which runs after the units are driven, so the next step sees the new selection (`lib/skills/index.js#L28`). A subagent follows its parent session until it changes its own groups. There is no `/skills` command to type: the button and the page are the only entry points.
- **What a group costs** is the sum of its skills' catalog lines, each estimated as `` - `name`: description `` with the description cut to 500 characters, one token per CJK character and one per 4 characters otherwise (`lib/core/tokens.js#L36`). That is the same number the composer button's popover and the page footer show: the cost of listing a group, not of loading a skill's body.

## Where a skill comes from

`lib/skills/sources.js` classifies every skill the registry returns, from its `source` label, its file or folder, its owning package and its provider name (`lib/skills/sources.js#L236`). The source categories shown in the Library:

| Kind | Where | Note |
|---|---|---|
| Project | `<project>/.dsh/skills`, `<project>/.agents/skills` | The project is the nearest ancestor of the session's folder with `.git`; only sessions in that workspace see them |
| Custom | `customSkillDirs` of the skill loader | An agent preset that ships skills points this at its packaged `skills/` folder, which is how `dsh-doc` is listed |
| User | `~/.dsh/skills`, `~/.agents/skills` | Read in every workspace; the detail view names other agents that share the folder, e.g. `~/.claude/skills` linking to `~/.agents/skills` |
| Connector | skills owned by a verified connector package | Feishu's opaque guides are identified through its official `feishu` provider and the installed `@deepseek-ai/dsh-feishu` package; same-name local skills keep their folder source |
| Plugin | a plugin package installed in the profile | Labelled by package name, with the plugin's own title as the tooltip, plus the version of a `link:` install |
| Builtin | skill files packaged in the app, or a provider from an `@deepseek-ai/*` package the profile did not install | The Office skills, and provider-only skills such as the DSH badge when its bundle is mounted |
| Other | anything else | A provider the panel cannot trace to a file or package |

Three rules explain where a skill lands:

1. A skill with a file is classified by the folder that holds it: inside an app path it is Builtin, inside an installed plugin package it is Plugin, inside one of the profile's own skill folders it is Project, Custom or User.
2. A skill with no file is classified by its provider name or the package that registered it: a known built-in provider or an app path is Builtin, a package installed in the profile is Plugin (or Connector when verified as such), and the rest is Other (`lib/skills/sources.js#L305`). A skill's name alone never establishes connector ownership.
3. When two sources provide the same name, the nearer layer wins — Project, then Custom, then User, then Builtin and Plugin, because a preset's own folders are a nearer registry layer than host plugins. The Library marks the winner and names the source it hides (`client.js#L1355`).

A folder DSH reads that holds no skills is not listed in the column, exactly as in the Tools column: the column shows sources that hold something, and the table above is the reference for where skills can go (`client.js#L1248`). Skill files are never moved or edited, so another tool that shares `~/.agents/skills` is unaffected.

## Files

```
index.js                 Host entry: Config, projection, skills and tools modules, routes
client.js                Browser half: page and composer button
lib/core/                skillsets (matching), state (projection), agents, scope, tokens, api
lib/skills/              runtime, sources, mask, tool (skillset), routes
lib/tools/               runtime, origins, mcp-control, mcp-login (OAuth), routes
lib/usage/               state (usage projection), routes behind the Context side card
docs/images/             the screenshots in this README
docs/DETAIL.md           the same features in a shorter walkthrough
test/smoke.mjs           19 tests over pure matching, fake registries and fake session logs
test/mcp-login.mjs       OAuth callback, storage, capability and lifetime regressions
test/mcp-ui.mjs          real client components and popup/API handlers against stubs
test/panel-ui.mjs        visual semantics, source grouping and keyboard navigation
test/usage.mjs           usage projection fold, state schema, ranking and usage route
test/card-ui.mjs         real Context side-card component and registration against stubs
test/mcp-oauth-sdk.mjs   real installed SDK against an ephemeral local OAuth server
```

`npm run check` runs `node --check` over every source file, the smoke/OAuth regressions and real-client component/handler, panel UI, usage projection/route and Context side-card tests. The separate SDK integration check uses the running installation: `ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/mcp-oauth-sdk.mjs` (requires `DSH_INSTALL_DIR`). It exercises discovery, registration, PKCE, callback exchange, credential publication and resource-preserving refresh without a real account.

## Troubleshooting

**A scrolling list that does not scroll.** `.dcp-lib-scroll` is a flex column, and a flex child shrinks to fit before it overflows. With 212 skills the list was squeezed to the column's height, `overflow: hidden` clipped it, `scrollHeight === clientHeight`, and neither axis had anything to scroll (0.8.11). Its children now carry `flex: none`, so the list keeps its natural height and the container owns the y-axis; the source column needed the same rule for a long source list (`client.js#L901`, `client.js#L861`). If a scroll container inside a flex column shows no scrollbar, check the children's flex shrinking first.

**A route refusing a name the catalog can produce.** `skills/detail` validated the name against a pattern without `_`, while group matching allows `bytedance_tce` and the registry can list it — so the panel answered `Invalid skill name.` for a skill it had just shown (0.8.12). `SKILL_NAME` now spans the registry's name space; it is a hygiene check only, because the name reaches `skills.get()` and never a path (`lib/skills/routes.js#L29`, `test/smoke.mjs` `route guards`). Keep route guards and catalog name rules in step.

## For agents

**Routes.** Every route is `POST /api/context-panel/<route>` with a JSON body, and answers `{ ok: true, value }` or `{ ok: false, error: { message } }` (`lib/core/api.js#L5`). They sit behind the host's `/api` access check.

| Route | Body | Returns |
|---|---|---|
| `skills/state` | `{ sessionId?, profile?, brief?, sources? }` | Catalog counts, per-group `count`/`tokens`/`active`, preset, `masking`, `configWritable` (a session that cannot be opened gets the profile defaults, never another session's selection); the skill entries unless `brief`; the folders DSH reads and skill layers with `sources` |
| `skills/detail` | `{ sessionId?, name }` | One skill's instructions, its token estimate and resource folder (bounded to 40 000 characters) |
| `skills/switch` | `{ sessionId, skillset, on, brief? }` | Logs `on\|off <id>`, then the new state |
| `skills/preset` | `{ sessionId, preset: "all"\|"none"\|"default", brief? }` | Logs `all\|none\|reset`, then the new state |
| `skills/reset` | `{ sessionId }` | Logs `reset`, then the new state |
| `skills/save` | `{ skillsets, sources?, sessionId? }` | Validates and writes the plugin config row (`skillsets` must be a list; `[]` clears it), then the profile-wide state |
| `tools/state` | `{ sessionId? }` | Tools with source, layer, size, last-request inclusion, restricted tools, per-kind totals |
| `tools/detail` | `{ sessionId?, name }` | Description, parameter rows, raw JSON schema, size split between description and parameters, time limit, parallel-call support |
| `mcp/state` | `{ sessionId? }` | Servers with status, where they are set up, transport, endpoint or command, tools, and what can be done to each |
| `mcp/set` | `{ name, action: "enable"\|"disable"\|"restart" }` | The action's result; legacy `connect` is an alias for `restart` |
| `mcp/login` | `{ name }` | User-only authorization initiation; returns an authorization URL, never credentials |
| `mcp/tools` | `{ name }` | Complete remote tool-name catalog from a bounded, read-only `mcpManager` probe (deduplicated; errors surface in the card) |
| `connectors/state` | `{}` | One credential-free snapshot of accounts registered with DSH's official connector account registry |
| `connectors/set` | `{ key, enabled, confirmed? }` | Starts the account's own connect or confirmed disconnect operation; returns `{ ok: true, pending: true }` |

**The tool the plugin registers** is `skillset`, with `action` one of `list`, `search`, `load`, `enable`, `disable`; `query` narrows a search, `name` loads a skill's body, `skillset` is a group id or `all` (`lib/skills/tool.js#L96`). Hidden skills are what it exists for: it searches and loads skills the catalog no longer lists.

**No slash command** is registered. A switch is a log record, not a typed line: the routes in `lib/skills/routes.js` append the `command/run` + `command/done` pair themselves, so the composer's command list stays out of the way while replay and fork still rebuild the selection.

**The config key** is `skillsets` on the `context-panel` row of the profile's `cordis.patch.yml`: `[{ id, title, include: [], enabled? }]` (`enabled` omitted keeps the legacy `default`-group rule), volatile, saved through the host config editor (`index.js#L38`). Session state is not config: it is the projection `contextPanel`, folded from the recorded switch pair and successful `skillset` tool results whose `meta` carries the complete overrides (`lib/core/state.js#L23`).

## License

MIT
