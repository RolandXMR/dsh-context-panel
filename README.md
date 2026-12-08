# dsh-context-panel

A [DeepSeek Harness](https://github.com/deepseek-ai) plugin that shows what is in an agent's context — every skill it can load, every tool it can call, every MCP server behind those tools — and lets you switch skill groups per session and MCP servers on or off.

![The Library view filtered to the Default group: a sources column, then the group's skills with their source, groups and catalog size](docs/images/library.png)

*The screenshots are rendered from this plugin's own stylesheet against sample data, not captured from a running profile. Skill and source names are real; counts, and the extra MCP servers shown to illustrate the reconnecting and off states, are illustrative.*

## What you get

| View | What it shows | What you can do |
|---|---|---|
| **Skills → Library** | Every skill DSH can load, its source, its groups, its catalog size | Filter by source, group or text; open a skill for its package, folder, file, loader and instructions; tick the groups it belongs to |
| **Skills → Groups** | The skill groups defined for the profile, with a live preview of what each one matches | Create, edit, delete and save groups |
| **Tools** | Every tool the model can call, where it came from, who has it, its size per request | Read-only, with a full detail view per tool |
| **MCP** | Every MCP server, its status, where it is set up, the tools it adds | Turn a server on or off, connect or reconnect it |

The page is a left-sidebar entry plus a `main` page (`client.js#L2638`). The session-level version of it is a right-sidebar tab (`client.js#L2643`); the same groups are also switched from a button next to the message box (`client.js#L2615`) and from a searchable `/skills` picker (`client.js#L2623`). A system-prompt section is planned and disabled (`client.js#L1120`).

## Install in a DSH profile

The plugin is a normal bundle. Point the profile at a checkout or a published package, and list it in `dsh.profile.bundles` — two entries in the profile's `package.json` (other entries omitted):

```json
{
  "dependencies": { "dsh-context-panel": "link:/path/to/dsh-context-panel" },
  "dsh": { "profile": { "bundles": [ "dsh-context-panel" ] } }
}
```

`plugin_manager install_bundle <spec>` (or **Plugins → Add plugin** in the app) installs a package as a bundle of the running profile; a directory path works for a checkout. Requirements: DSH `>=0.2.2-rc.5 <0.3.0`, Node `>=22` (`package.json`).

What to expect after a refresh: a **Context Panel** row in the left sidebar, a **Context Panel** tab in the right sidebar, a skills button in each open session's composer, and `/skills`. The page opens on **Skills → Library**; the tab opens on its Skills section, which lists the session's groups and their switches. Both need an open session for skills and tools, because both are read through a session's agent preset and workspace; MCP servers are profile-wide.

`cordis.patch.yml` in this package inserts one Host row with an empty `skillsets` list. The browser half needs no build step and no separate install: `package.json` declares `dsh.client` (`platform: web`, the client packages it injects), and DSH loads `client.js` into the page.

**Reloading.** Host changes (`index.js`, `lib/`) take effect when the plugin is reloaded. `client.js` changes take effect on a page refresh. Saved skill groups are neither: the `skillsets` config field is volatile, so a save updates the running plugin and open sessions use it from their next step (`index.js#L38`, `lib/skills/index.js`).

## The two halves

| Half | Files | Job |
|---|---|---|
| Host | `index.js`, `lib/` | Config schema, the session projection, the skill mask, the `skillset` tool, `/skills`, the tool and MCP readers, and the JSON routes under `/api/context-panel` |
| Browser | `client.js` | The page, the right-sidebar tab, the composer button and the `/skills` picker; one file, loaded as `window.__ModuleLoader__.load(...)` (`client.js#L21`), plain React with `h = React.createElement` |

The browser half imports nothing from `lib/`. The helpers it needs — glob matching, group membership, the `default` rule, small display formatters — are copied into `client.js#L574-L614`, with `lib/core/skillsets.js` as the reference for the matching rules. That is deliberate: `client.js` is served as one file to the browser, and an import from `lib/` would have to be bundled first. The cost is that the pattern syntax and the reserved ids exist twice; a change belongs in both copies and in `test/smoke.mjs`.

The panel is written against DSH's own design tokens (`--dsw-alias-*`, `--ds-transition-duration*`) and container queries, so it follows the host theme and rescales to the width it is given (`client.js#L686`, `client.js#L979-L1015`).

## Library

Every skill DSH can load, from every source the registry merges. Each row gives the skill's name, its one-line description, its source, the groups whose patterns match it, and its estimated size in the catalog (`client.js#L1592`).

- **The sources column** lists each kind with a count, and each source under it with its own count: a folder path for project, custom and user skills, a package name for plugins, the package title for built-in ones, plus a package version when there is one. Clicking a source filters the list; clicking a kind heading filters to the kind and folds its entries away, and a kind holding the selected source stays open (`client.js#L1505`). The chevron in the column header folds the whole column, and **Sources** in the toolbar brings it back (`client.js#L1521-L1537`).
- **The toolbar** filters by group (`Any group`, each group, `In no group`), sorts by name, source or catalog size, searches names and descriptions, and adds every shown skill to a group in one step (`client.js#L1647`).
- **A row opens** into a detail view: description, source with the folder or package and version, the file path with a copy button, the loader that provides it, whether it is available to every agent preset or only the session's, who can invoke it (the model from the catalog, you as `/name`, or both), a warning when it replaces a same-name skill from another source, one checkbox per group, and the skill's instructions fetched on demand from `skills/detail` (`client.js#L1389`).
- **Saving.** Group checkboxes and the bulk add edit a draft. The footer shows unsaved changes and writes them with **Save**, which calls `skills/save` and updates the profile's plugin config; **Revert** drops the draft. Where the profile cannot write plugin config, the footer says so and Save stays disabled (`client.js#L2392`).

The **Groups** tab next to it is where the definitions themselves are edited: title, id, name patterns with suggestions, a live preview of the matched skills and their cost, and the same Save button (`client.js#L2326`).

### Narrow layouts

![The same Library view at 560 px wide: the sources column is replaced by a select](docs/images/narrow.png)

Below 820 px of panel width the source column is dropped and the same sources appear as a select in the toolbar; below 640 px the list rows lose their column headers and stack their source and groups under the name (`client.js#L988-L1011`). The right-sidebar tab is narrower still, so it has its own breakpoints at 300 px and 460 px (`client.js#L979-L987`).

## Tools

![The Tools view: total per request, a bar split by source, and the tool list](docs/images/tools.png)

Every tool the session's agent can call, with its source (Builtin, Plugin, MCP, Other), the layer it is registered in — all sessions, the agent preset, or this session only — and its estimated size per request (`client.js#L1895`). The bar above the list splits the total by source, and the summary names how many tools were in the session's last request.

The size is `JSON.stringify({ name, description, parameters })` estimated at one token per CJK character and one per 3.4 characters otherwise, which is the part of a definition the model receives (`lib/tools/runtime.js#L28`).

A row opens into its full description, a parameter table, the raw JSON schema, the owning package and version, whether it was in the last request, and whether it replaces a profile tool of the same name (`client.js#L1835`). Tools the session is restricted from — by plan mode or a subagent's limits — are listed separately below, marked `hidden here` (`client.js#L1953`). Nothing here switches a tool: the view is read-only.

## MCP

![The MCP view: three server cards with status, where they are set up, and their tools](docs/images/mcp.png)

Every MCP server in the profile, whether it is connected, where it is set up (this profile's `cordis.patch.yml`, a bundle, the MCP server settings, or a plugin at runtime), its transport and endpoint or command, and the tools it adds (`client.js#L1969`). Header and environment values are listed by name only; their values never leave the Host (`lib/tools/runtime.js`).

Each card carries the two controls the plugin has:

- **On/off.** Saved in the profile and applied to every session. A server that is its own Loader entry is switched through the plugin manager, the way Settings → Plugins does it; a server in the MCP server settings has its `enabled` field changed through the config editor, with its other fields kept (`lib/tools/mcp-control.js`).
- **Connect** — **Retry now** while reconnecting, **Reconnect** inside a connected server's details. It opens a new connection and resets the retry count: the MCP manager's `restart(name)` for a managed server, a restart of the server's plugin for a Loader entry.

After an action the view polls `mcp/state` until no server is still connecting, at most 45 s (`client.js#L2044`). A server a plugin adds while it runs can be connected but not switched off here, and a preset's server cannot be switched at all; the card says which and why. MCP servers add tools, not skills.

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
        include: [bytedance-*, bytedcli, bits-code-guard, bytediff-denoising,
                  psm-onboarding, cpu-optimization-benefit, codexhost-delegation]
      - id: default          # new sessions start with this group
        title: Default
        include: [answer-me-with-html, code-quality-gate, dsh-browser, dsh-doc,
                  office, office-docx, office-pptx, office-xlsx,
                  paper-reading-workflow, session-handoff, ui-ux-pro-max]
```

- **Ids** are lowercase letters, digits, `-` and `_`, at most 48 characters, unique, and not `all` or `none` (`lib/core/skillsets.js#L30`).
- **`include`** holds exact names and globs, with `*` and `?` as the wildcards: `bytedance-*` and `office*` are both valid patterns (`lib/core/skillsets.js#L101`). A pattern that matches nothing is flagged in the editor, and the page offers to add the skills that are in no group.
- **New sessions** start with the group whose id is `default`; without such a group they start with every group (`lib/core/skillsets.js#L79`).
- **A session selects any number of groups.** Its catalog is the union, each skill once, plus the skills in no group while at least one group is selected. Selecting no group lists nothing. Everything else is **hidden**: not in the catalog, and the `skill` tool refuses it — but the `skillset` tool can still find and load it, and you can still run it as `/name` (`lib/core/skillsets.js#L136`, `lib/skills/mask.js#L1`).
- **All** and **None** are built-in presets stored as a single `*` override; an explicit group id still beats `*`, and **Reset** returns to the new-session selection (`lib/core/skillsets.js#L152`).
- **Per session**, the selection is changed from the skills button in the composer, the `/skills` picker, the right-sidebar tab, typed `/skills on <id>` / `off <id>` / `all` / `none` / `reset` / `status`, or the agent's own `skillset` tool. The UI paths run `/skills` through the command runtime, so a switch is logged as the user's own command; the tool records the same overrides in its result's `meta`. The session projection folds both, so a switch survives resume, replay and fork, and no files are written (`lib/skills/routes.js#L31`, `lib/core/state.js#L94`). A subagent follows its parent session until it changes its own groups.
- **What a group costs** is the sum of its skills' catalog lines, each estimated as `` - `name`: description `` with the description cut to 500 characters, one token per CJK character and one per 4 characters otherwise (`lib/core/tokens.js#L36`). That is the same number the tab's meter, the page footer, the group card and `/skills status` show: the cost of listing a group, not of loading a skill's body.

## Where a skill comes from

`lib/skills/sources.js` classifies every skill the registry returns, from its `source` label, its file or folder, its owning package and its provider name (`lib/skills/sources.js#L236`). The six kinds, in the order DSH prefers them when two sources provide the same name:

| Kind | Where | Note |
|---|---|---|
| Project | `<project>/.dsh/skills`, `<project>/.agents/skills` | The project is the nearest ancestor of the session's folder with `.git`; only sessions in that workspace see them |
| Custom | `customSkillDirs` of the skill loader | An agent preset that ships skills points this at its packaged `skills/` folder, which is how `dsh-doc` is listed |
| User | `~/.dsh/skills`, `~/.agents/skills` | Read in every workspace; the detail view names other agents that share the folder, e.g. `~/.claude/skills` linking to `~/.agents/skills` |
| Plugin | a plugin package installed in the profile | Labelled by package name, with the plugin's own title as the tooltip, plus the version of a `link:` install |
| Builtin | skill files packaged in the app, or a provider from an `@deepseek-ai/*` package the profile did not install | The Office skills, and provider-only skills such as the DSH badge when its bundle is mounted |
| Other | anything else | A provider the panel cannot trace to a file or package |

Three rules explain where a skill lands:

1. A skill with a file is classified by the folder that holds it: inside an app path it is Builtin, inside an installed plugin package it is Plugin, inside one of the profile's own skill folders it is Project, Custom or User.
2. A skill with no file is classified by its provider name or the package that registered it: a known built-in provider or an app path is Builtin, a package installed in the profile is Plugin, and the rest is Other (`lib/skills/sources.js#L304`).
3. When two sources provide the same name, the nearer layer wins — Project, then Custom, then User, then Builtin and Plugin, because a preset's own folders are a nearer registry layer than host plugins. The Library marks the winner and names the source it hides (`client.js#L1668`).

A folder DSH reads that holds no skills is not listed in the column, exactly as in the Tools column: the column shows sources that hold something, and the table above is the reference for where skills can go (`client.js#L1370`). Skill files are never moved or edited, so another tool that shares `~/.agents/skills` is unaffected.

## Files

```
index.js                 Host entry: Config, projection, skills and tools modules, routes
client.js                Browser half: page, right-sidebar tab, composer button, /skills picker
lib/core/                skillsets (matching), state (projection), agents, scope, tokens, api
lib/skills/              runtime, sources, mask, command (/skills), tool (skillset), routes, format
lib/tools/               runtime (tools, layers, MCP servers), origins, mcp-control, routes
docs/images/             the screenshots in this README
docs/DETAIL.md           the same features in a shorter walkthrough
test/smoke.mjs           12 tests over pure matching, fake registries and fake session logs
```

`npm run check` runs `node --check` over every source file and then the smoke tests.

## Troubleshooting

**A scrolling list that does not scroll.** `.dcp-lib-scroll` is a flex column, and a flex child shrinks to fit before it overflows. With 212 skills the list was squeezed to the column's height, `overflow: hidden` clipped it, `scrollHeight === clientHeight`, and neither axis had anything to scroll (0.8.11). Its children now carry `flex: none`, so the list keeps its natural height and the container owns the y-axis; the source column needed the same rule for a long source list (`client.js#L881-L885`, `client.js#L848-L849`). If a scroll container inside a flex column shows no scrollbar, check the children's flex shrinking first.

**A route refusing a name the catalog can produce.** `skills/detail` validated the name against a pattern without `_`, while group matching allows `bytedance_tce` and the registry can list it — so the panel answered `Invalid skill name.` for a skill it had just shown (0.8.12). `SKILL_NAME` now spans the registry's name space; it is a hygiene check only, because the name reaches `skills.get()` and never a path (`lib/skills/routes.js#L29`, `test/smoke.mjs` `route guards`). Keep route guards and catalog name rules in step.

## For agents

**Routes.** Every route is `POST /api/context-panel/<route>` with a JSON body, and answers `{ ok: true, value }` or `{ ok: false, error: { message } }` (`lib/core/api.js#L5`). They sit behind the host's `/api` access check.

| Route | Body | Returns |
|---|---|---|
| `skills/state` | `{ sessionId?, profile?, brief?, sources? }` | Catalog counts, per-group `count`/`tokens`/`active`, preset, `masking`, `complete`, `inherited`, `configWritable`; the skill entries unless `brief`; the folders DSH reads and skill layers with `sources` |
| `skills/detail` | `{ sessionId?, name }` | One skill's instructions, its token estimate and resource folder (bounded to 40 000 characters) |
| `skills/switch` | `{ sessionId, skillset, on, brief? }` | Runs `/skills on\|off <id>`, then the new state |
| `skills/preset` | `{ sessionId, preset: "all"\|"none"\|"default", brief? }` | Runs `/skills all\|none\|reset`, then the new state |
| `skills/reset` | `{ sessionId }` | Runs `/skills reset`, then the new state |
| `skills/save` | `{ skillsets, sources?, sessionId? }` | Validates and writes the plugin config row, then the profile-wide state |
| `tools/state` | `{ sessionId? }` | Tools with source, layer, size, last-request inclusion, restricted tools, per-kind totals |
| `tools/detail` | `{ sessionId?, name }` | Description, parameter rows, raw JSON schema, size split between description and parameters, time limit, parallel-call support |
| `mcp/state` | `{ sessionId? }` | Servers with status, where they are set up, transport, endpoint or command, tools, and what can be done to each |
| `mcp/set` | `{ name, action: "enable"\|"disable"\|"connect" }` | The action's result; `restart: true` when the change lands at the next DSH start |

**The tool the plugin registers** is `skillset`, with `action` one of `list`, `search`, `load`, `enable`, `disable`; `query` narrows a search, `name` loads a skill's body, `skillset` is a group id or `all` (`lib/skills/tool.js#L84`). Hidden skills are what it exists for: it searches and loads skills the catalog no longer lists.

**The command** is `/skills`, with `status`, `on <id>`, `off <id>`, `all`, `none` and `reset` (`lib/skills/command.js#L19`).

**The config key** is `skillsets` on the `context-panel` row of the profile's `cordis.patch.yml`: `[{ id, title, include: [] }]`, volatile, saved through the host config editor (`index.js#L38`). Session state is not config: it is the projection `contextPanel`, folded from `/skills` command events and successful `skillset` tool results whose `meta` carries the complete overrides (`lib/core/state.js#L21`).

## License

MIT
