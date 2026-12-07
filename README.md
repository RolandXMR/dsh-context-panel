# dsh-context-panel

A [DeepSeek Harness](https://github.com/deepseek-ai) plugin for choosing what goes into an agent's context: skills now, tools and the system prompt later.

## Why

Every session sends its full skill catalog with each request. With about 200 internal-platform skills installed, that catalog is around 24k tokens, and most tasks need none of them.

## What it does (0.5: skills)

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
- **Per profile.** The **Context Panel** entry in the left sidebar opens a page with two views:
  - **Groups:** define groups, with a live preview of matched skills and their cost. Saving writes the `context-panel` row of the profile's `cordis.patch.yml`.
  - **All skills:** every skill DSH can load, with its **source**, groups and catalog size. Filter by source, group or text; open a skill for its details (package and version, folder, file path, which loader provides it, whether it is available to every agent preset or only the session's, whether it replaces a same-name skill from another source, who can invoke it) and its instructions. Tick groups per skill, or add every shown skill to a group.

### Where skills come from

The skill registry merges several providers. The panel names each skill's source:

| Source | Where | Notes |
|---|---|---|
| This project | `<project>/.dsh/skills`, `<project>/.agents/skills` | The project is the nearest ancestor of the session's folder with `.git`. Only sessions in that workspace see them. |
| Custom folders | `customSkillDirs` of the skill loader | Shown by folder. |
| Your skills folders | `~/.dsh/skills`, `~/.agents/skills` | Read in every workspace. The panel notes when another agent's folder (for example `~/.claude/skills`) is a link to `~/.agents/skills`, and when a skill entry is itself a link. |
| Installed plugins | a plugin package in the profile | Found from the skill file's package, or the provider name. Shows the plugin title, version, and the source folder of a `link:` install. |
| Built into DSH | packages inside the app | Office skills, the agent preset's `dsh-doc`, and a few experiment skills. |
| Other | anything else | A provider the panel cannot trace to a file or package. |

When two sources have a skill with the same name, one wins: this project, then custom folders, then your folders, then DSH and plugins (the preset's own folders are a nearer registry layer than host plugins). The **All skills** view marks a skill that replaces another one and names the hidden source.

Skill files are never moved or edited, so Claude Code and other tools that share `~/.agents/skills` are unaffected.

## How it works

| Piece | Mechanism |
|---|---|
| Hiding | A skill provider registered in each agent's own registry layer re-lists hidden skills with `modelInvocable: false`. The nearest layer wins, so the catalog and the `skill` tool skip them, while `get()` delegates to the preset layer so `/name` still loads them. Any error hides nothing. |
| Session state | Overrides by group id, plus `*` for the All/None presets (an explicit id beats `*`). A session projection (`contextPanel`) folds `/skills` `command/run` + `command/done` events and successful `skillset` tool results, whose `meta` carries the complete overrides. Resume, replay and fork restore it from the log, and no files are written. |
| Subagents | A session that never changed its own skillsets follows its live parent session. |
| Catalog updates | A change invalidates the registry cache once. The host appends one replacement catalog at the next step, so the cached prefix stays intact. |
| Sources | `lib/skills/sources.js` classifies each registry summary from its `source` label, its file or resource folder (the owning package, profile packages first, app paths are built in) and its provider name; results are cached for a few seconds. A second registry read of the global layer alone tells preset skills from host ones and finds shadowed duplicates; it runs only for the All skills view. |
| Definitions | Volatile `skillsets` config, saved through the host config editor. Open sessions pick it up without a plugin restart. |
| UI | `client.js` (no build step): a `conversation.input.left` composer button with a portal popover, a `commandUi.decorate` popupSelect on `/skills`, a keyed right-sidebar tab, a `sidebar.panellist` entry plus a `main` page, `--dsw-alias-*` tokens, container queries so both views rescale to their width, and zh/en locale. It talks to `POST /api/context-panel/skills/{state,detail,switch,preset,reset,save}`. A switch runs `/skills` through the command runtime, so it is logged like a typed command. |

## Layout

```
index.js                 Host entry: Config, projection, skills module, routes
client.js                browser half (right tab + page)
lib/core/                skillsets (pure matching), state (projection), agents, scope, tokens, api
lib/skills/              runtime, sources, mask, command, tool, routes, format
test/smoke.mjs           pure + fake-registry tests (npm run check)
```

Planned: `lib/tools/` (toolsets via `ctx.tools.restrict`) and `lib/prompt/` (system-prompt sections).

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
