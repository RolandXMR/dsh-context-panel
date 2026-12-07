# dsh-context-panel

A [DeepSeek Harness](https://github.com/deepseek-ai) plugin for choosing what goes into an agent's context: skills now, tools and the system prompt later.

## Why

Every session sends its full skill catalog with each request. With about 200 internal-platform skills installed, that catalog is around 24k tokens, and most tasks need none of them.

## What it does (0.3: skills)

- **Skill groups.** Group skills by name or glob (`bytedance-*`). Each group is on or off by default for new sessions, and one group can hold **everything else** (`rest: true`), i.e. every skill no other group includes. A skill is listed when it is in a group that is on, or in no group at all. Any other skill is **hidden**:
  - it is not in the catalog, and the `skill` tool refuses it;
  - the agent can still find and load it with the `skillset` tool;
  - you can still run it as `/name`.
- **Presets.** Built-in **All** (every group on) and **None** (every group off); **Default** returns to each group's own setting. `all` and `none` are reserved ids.
- **Per session.** You can switch groups in three places:
  - **Message box → skills button**, next to the permission chip: the active groups at a glance, and a popover with All / Default / None and a switch per group.
  - **Bare `/skills`:** a searchable picker of presets and groups (the same popup style as `/permission`).
  - **Right sidebar → Context Panel** tab: catalog budget meter, All / Default / None presets, and one card per group with its switch, cost, and skills.
  - **Typed commands:** `/skills status` shows the status. `/skills on <id>`, `/skills off <id>`, `/skills all`, `/skills none` and `/skills reset` change the session.
  - **The agent's `skillset` tool:** `list`, `search`, `load`, `enable`, `disable` (skillset `all` switches every group).
- **Per profile.** The **Context Panel** entry in the left sidebar opens the page where you define groups, with a live preview of matched skills and their cost. Saving writes the `context-panel` row of the profile's `cordis.patch.yml`.

Skill files are never moved or edited, so Claude Code and other tools that share `~/.agents/skills` are unaffected.

## How it works

| Piece | Mechanism |
|---|---|
| Hiding | A skill provider registered in each agent's own registry layer re-lists hidden skills with `modelInvocable: false`. The nearest layer wins, so the catalog and the `skill` tool skip them, while `get()` delegates to the preset layer so `/name` still loads them. Any error hides nothing. |
| Session state | Overrides by group id, plus `*` for the All/None presets (an explicit id beats `*`). A session projection (`contextPanel`) folds `/skills` `command/run` + `command/done` events and successful `skillset` tool results, whose `meta` carries the complete overrides. Resume, replay and fork restore it from the log, and no files are written. |
| Subagents | A session that never changed its own skillsets follows its live parent session. |
| Catalog updates | A change invalidates the registry cache once. The host appends one replacement catalog at the next step, so the cached prefix stays intact. |
| Definitions | Volatile `skillsets` config, saved through the host config editor. Open sessions pick it up without a plugin restart. |
| UI | `client.js` (no build step): a `conversation.input.left` composer button with a portal popover, a `commandUi.decorate` popupSelect on `/skills`, a keyed right-sidebar tab, a `sidebar.panellist` entry plus a `main` page, `--dsw-alias-*` tokens, container queries so both views rescale to their width, and zh/en locale. It talks to `POST /api/context-panel/skills/{state,switch,preset,reset,save}`. A switch runs `/skills` through the command runtime, so it is logged like a typed command. |

## Layout

```
index.js                 Host entry: Config, projection, skills module, routes
client.js                browser half (right tab + page)
lib/core/                skillsets (pure matching), state (projection), agents, scope, tokens, api
lib/skills/              runtime, mask, command, tool, routes, format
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
        enabled: false
        include: [bytedance-*, bytedcli]
      - id: general
        title: General
        enabled: true
        rest: true        # every skill no other group includes
        include: []
```

## License

MIT
