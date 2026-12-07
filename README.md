# dsh-context-panel

A [DeepSeek Harness](https://github.com/deepseek-ai) plugin for choosing what goes into an agent's context. Skills can be grouped and switched per session. The Tools view is read-only; MCP servers can be turned on or off and connected again. A system prompt section is planned.

## Why

Every session sends its full skill catalog with each request. With about 200 internal-platform skills installed, that catalog is around 24k tokens, and most tasks need none of them. Every tool's name, description and parameters are sent with each request too, and it is hard to see where they all come from.

## What it does: skills

- **Skill groups.** A group is a title, an id and name patterns (`bytedance-*`). A skill can be in several groups. A session selects any number of groups and lists their union, each skill once. New sessions start with the group whose id is `default`. Skills in no group are listed while any group is selected. Any other skill is **hidden**:
  - it is not in the catalog, and the `skill` tool refuses it;
  - the agent can still find and load it with the `skillset` tool;
  - you can still run it as `/name`.
- **Presets.** **All** (every group) and **None** (no skills); **Reset** returns to the new-session selection. `all` and `none` are reserved ids.
- **Per session.** You can switch groups in three places:
  - **Message box → skills button**, next to the permission chip: the selection at a glance, and one checklist: All, each group (multi-select), None.
  - **Bare `/skills`:** the same list as a searchable picker (the same popup style as `/permission`).
  - **Right sidebar → Context Panel** tab: catalog budget meter, All / Default / None presets, and one card per group with its switch, cost, and skills.
  - **Typed commands:** `/skills status` shows the status. `/skills on <id>`, `/skills off <id>`, `/skills all`, `/skills none` and `/skills reset` change the session.
  - **The agent's `skillset` tool:** `list`, `search`, `load`, `enable`, `disable` (skillset `all` switches every group).
- **Per profile.** The **Context Panel** entry in the left sidebar opens a page with two views, starting on the **Library**:
  - **Library:** every skill DSH can load, with its **source**, groups and catalog size. Filter by source, group or text; open a skill for its details (package and version, folder, file path, which loader provides it, whether it is available to every agent preset or only the session's, whether it replaces a same-name skill from another source, who can invoke it) and its instructions. Tick groups per skill, or add every shown skill to a group.
  - **Groups:** define groups, with a live preview of matched skills and their cost. Saving writes the `context-panel` row of the profile's `cordis.patch.yml`.
  - **Both list views** (Library and Tools) give the source column its own scroll axis, so scrolling the list leaves the column where it is, and the column folds away with the chevron in its header (the **Sources** button in the toolbar brings it back). Inside the column a source group is a heading in small caps with a rule above it, and its sources hang under a rail beneath the group icon, so the pairs of group and source are easy to tell apart; clicking the heading folds its entries away and clicking again brings them back, which matters where a plugin group is long, and a group holding the selected source stays open. A folder DSH reads that holds no skills is not listed at all, so the column shows only the sources that hold something, exactly like the Tools column; the table below is the reference for where skills can go. Folding is animated with the same durations and easing as the rest of DSH, and stops animating when the system asks for reduced motion.

### Where skills come from

The skill registry merges several providers. The panel names each skill's source:

| Source | Where | Notes |
|---|---|---|
| Project | `<project>/.dsh/skills`, `<project>/.agents/skills` | The project is the nearest ancestor of the session's folder with `.git`. Only sessions in that workspace see them. |
| Custom | `customSkillDirs` of the skill loader | Shown by folder. A preset that ships its own skills points this at its packaged `skills/` folder, so those skills (`dsh-doc` in the standard preset) are listed here. |
| User | `~/.dsh/skills`, `~/.agents/skills` | Read in every workspace. The column adds no side note besides a package version; a skill's detail view says when its folder is also used by another agent (`~/.claude/skills` is a link to `~/.agents/skills`) and when the skill entry itself is a link. |
| Plugin | a plugin package in the profile | Found from the skill file's package, or the provider name. Named by its package (`dsh-session-handoff`), with the plugin's own title in the tooltip, plus the version and the source folder of a `link:` install. |
| Builtin | skill files packaged in the app (`app.asar`), or a provider named by an `@deepseek-ai/*` package that is not installed in the profile | The Office skills (`@deepseek-ai/dsh-skill-office`, provider `dsh-office`, `source: bundled`), and provider-only skills such as the DSH badge and plugin recommendations when their bundles are mounted. |
| Other | anything else | A provider the panel cannot trace to a file or package. |

The group headings are the same short names the Tools column uses (Builtin, Plugin, MCP, Other), turning the longer explanation into the heading's tooltip. A folder from the table above with no skills in it does not appear in the column at all. When two sources have a skill with the same name, one wins: Project, then Custom, then User, then Builtin and Plugin (the preset's own folders are a nearer registry layer than host plugins). The **Library** view marks a skill that replaces another one and names the hidden source.

Skill files are never moved or edited, so Claude Code and other tools that share `~/.agents/skills` are unaffected.

## Tools (0.6, read-only) and MCP (0.8, with controls)

The page and the right-sidebar tab have three sections: **Skills**, **Tools** and **MCP**.

- **Tools** lists every tool the session's agent can call, with:
  - where it comes from;
  - which sessions have it: all sessions (registered by a Host plugin), the agent preset, or this session only;
  - its estimated size per request (name, description and JSON parameters).

  A bar splits the total by source. Filter by source, availability or text, and sort by source, name or size. Open a tool to see:
  - its full description and parameter table, and the raw JSON schema;
  - its package and version;
  - whether it was in the session's last request;
  - whether it replaces a profile tool of the same name.

  Tools a session is restricted from, for example by plan mode, are listed separately. In the sidebar tab, the tools are grouped by source and every tool opens the same detail.
- **MCP** lists every MCP server:
  - its status: connected, connecting, reconnecting with the attempt count, failed with the reason and last error, needs credentials, or off;
  - where it is set up: your profile's `cordis.patch.yml`, a bundle, the MCP server settings, or a plugin at runtime;
  - its transport and endpoint or command. Header and environment values are never shown;
  - its tools and their size.

  Each server can be controlled from its card:
  - **On/off switch.** Saved in your profile and applied to every session. A server that is its own Loader entry (for example one in your `cordis.patch.yml`) is switched through the plugin manager, like Settings → Plugins does. A server in the MCP server settings has its `enabled` field changed through the config editor; its other fields are kept.
  - **Connect** (shown as **Retry now** while reconnecting, and **Reconnect** in a connected server's details). It opens a new connection and resets the retry count: the MCP manager's `restart(name)` for managed servers, or a restart of the server's plugin for a Loader entry.
  - A server that a plugin registers while it runs can be connected again but not switched off here; turn off that plugin instead. Servers from an agent preset cannot be switched here either; the card says why.

  After an action the view follows the status until the server stops connecting. MCP servers add tools, not skills.

### Where tools come from

| Source | How the panel finds it |
|---|---|
| MCP | The tool name `mcp__<server>__<tool>`, matched against the servers known to the Loader and the MCP manager. |
| Builtin | The owning package is inside the app or is an `@deepseek-ai/*` package. Most of these are mounted by the agent preset, for example `dsh-tool-fs` or `dsh-tool-subagent`. |
| Plugin | The owning package is installed in the profile, for example `dsh-browser`, `dsh-ui-ux-pro-max` or `dsh-session-handoff`. A plugin is listed by its package name; its display title is in the tooltip. |
| Other | Nothing running claims the tool. |

The tool registry does not record which plugin registered a tool, so the panel works it out:
1. A Loader entry whose config names the tool (`toolName: subagent_fork`) owns it.
2. Otherwise the panel searches the code of the plugins that are running for the tool name: the Host's Loader entries and the session's agent preset modules. A `name: 'read'` property beats a constant, which beats a passing mention. A package from the tool's own registry layer is preferred.
3. An unclaimed preset tool is credited to the agent preset.

The search index is built once per package and cached until the package changes.

## How it works

| Piece | Mechanism |
|---|---|
| Hiding | A skill provider registered in each agent's own registry layer re-lists hidden skills with `modelInvocable: false`. The nearest layer wins, so the catalog and the `skill` tool skip them, while `get()` delegates to the preset layer so `/name` still loads them. Any error hides nothing. |
| Session state | Overrides by group id, plus `*` for the All/None presets (an explicit id beats `*`). A session projection (`contextPanel`) folds `/skills` `command/run` + `command/done` events and successful `skillset` tool results, whose `meta` carries the complete overrides. Resume, replay and fork restore it from the log, and no files are written. |
| Subagents | A session that never changed its own skillsets follows its live parent session. |
| Catalog updates | A change invalidates the registry cache once. The host appends one replacement catalog at the next step, so the cached prefix stays intact. |
| Sources | `lib/skills/sources.js` classifies each registry summary from its `source` label, its file or resource folder (the owning package, profile packages first, app paths are built in) and its provider name; results are cached for a few seconds. A second registry read of the global layer alone tells preset skills from host ones and finds shadowed duplicates; it runs only for the Library view. |
| Definitions | Volatile `skillsets` config, saved through the host config editor. Open sessions pick it up without a plugin restart. |
| Tools and MCP | `lib/tools/`: `runtime.js` reads `ctx.tools.definitions()` for the global layer, the preset scope and the agent. Comparing the three gives each tool's layer, tools it shadows, and tools the agent is restricted from. The session's last `request/header` shows which tools were actually sent. `origins.js` attributes tools to packages. MCP status comes from `connectionStatusOf(fiber)` of the installation's `@deepseek-ai/dsh-mcp-client` for Loader entries and from `mcpManager.list()` for managed servers. Header values, environment values, URL credentials and query strings never leave the Host. `mcp-control.js` turns servers on or off and connects them through the owning service: `pluginManager.setPluginEnabled` or `fiber.restart()` for Loader entries, `configEditor.edit` (`servers.<name>.enabled`) or `mcpManager.restart` for managed servers. Routes: `POST /api/context-panel/tools/{state,detail}` and `mcp/{state,set}`. |
| UI | `client.js` (no build step): a `conversation.input.left` composer button with a portal popover, a `commandUi.decorate` popupSelect on `/skills`, a keyed right-sidebar tab, a `sidebar.panellist` entry plus a `main` page, `--dsw-alias-*` tokens, container queries so both views rescale to their width, and zh/en locale. It talks to `POST /api/context-panel/skills/{state,detail,switch,preset,reset,save}`. A switch runs `/skills` through the command runtime, so it is logged like a typed command. |

## Layout

```
index.js                 Host entry: Config, projection, skills and tools modules, routes
client.js                browser half (right tab + page)
lib/core/                skillsets (pure matching), state (projection), agents, scope, tokens, api
lib/skills/              runtime, sources, mask, command, tool, routes, format
lib/tools/               runtime (tools, layers, MCP servers), origins (tool → package), mcp-control (on/off, connect), routes
test/smoke.mjs           pure + fake-registry tests (npm run check)
```

Planned: `lib/prompt/` (system-prompt sections). Switching tools per session (via `agent.ctx.tools.restrict`) is possible, but the Tools view is read-only for now.

## Install

```
plugin_manager install_bundle /path/to/dsh-context-panel
```

Or use **Plugins → Add plugin** with the directory. Requires DSH `>=0.2.2-rc.5 <0.3.0`.

Example configuration in the profile `cordis.patch.yml`:

```yaml
- id: context-panel
  name: dsh-context-panel
  config:
    skillsets:
      - id: bytedance
        title: Bytedance
        include: [bytedance-*, bytedcli]
      - id: default         # new sessions start with this group
        title: Default
        include: [dsh-doc, office*, session-handoff]
```

## License

MIT
