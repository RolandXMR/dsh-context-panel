# Context Panel

Choose what goes into an agent's context. **Skills** can be grouped and switched per session. **Tools** has a read-only view, **MCP** servers can be controlled, and **Connectors** shows the official connector accounts registered with DSH.

## Visual style (1.4.0)

The panel uses one premium instrument language across Skills, Tools, MCP and
Connectors: neutral host surfaces, restrained typography, hairline dividers and a
small mineral signal for orientation. Skills uses violet, Tools teal, MCP blue and
Connectors terracotta. These signals appear on the active rule, title mark, source
or group rail, glyph, meter and selected row; they do not wash every card. Indigo
remains the host-derived interaction accent, while green, amber and red stay reserved
for real operational states.

The page header and section switcher are editorial rather than pill-shaped. Skills'
Library/Groups view tabs now sit directly after the global section tabs, before the
metrics strip, so the header reads as navigation first and overview second. Skill
Groups uses a collection rail with a selected-group workspace. The selected group
header exposes its current matched-skill and token impact, while the long
matched-skill preview can be collapsed with a labelled disclosure control. This
keeps the common edit path focused without hiding the underlying data.

Cards remain neutral with soft elevation; colour is carried by hierarchy edges and
selection rails instead of broad category washes. Inputs, pattern chips, switches
and primary actions share compact control geometry. On narrow panels, the Groups
rail becomes a scrollable, non-pill row, impact metadata remains visible in the
editor header, and the footer respects the device safe area while keeping budget,
unsaved state, Revert and Save together.

Colours still follow the host light/dark theme, including the portalled composer
picker. Narrow layouts collapse the group rail into a compact, scrollable row while
keeping the selected group's impact metadata visible in the editor header. Keyboard
navigation, visible focus, safe-area padding and prefers-reduced-motion behavior
remain supported.

## Skill groups

Group skills by exact name or glob (for example `bytedance-*`). The editor presents this as a rule composer: existing rules remain visible as removable chips, focused typing opens a compact list of skill suggestions, and Enter still accepts a custom glob. A group has a title, id, patterns, and a **Start on new session** switch. A skill can be in several groups.

- **Selecting groups:** a session selects any number of groups. Its catalog is the union of the selected groups, and each skill is listed once even when several selected groups contain it.
- **New sessions** start with Ungrouped and every group whose **Start on new session** switch is on. When a config omits the `enabled` flag, the legacy rule applies: the group whose id is `default` starts on, or every group when no `default` group exists.
- **Ungrouped** is a built-in group for skills that match no configured group. It starts on in new sessions, can be switched per session like any configured group, and is not stored in config. The editor offers an "Add skills in no group" button to include them in a configured group.
- **Hidden skills** cost no catalog tokens, and the `skill` tool refuses them. They stay available in two ways:
  - the agent can still use them through the `skillset` tool (`search`, `load`);
  - you can still invoke them as `/name`.

Skill files are never moved or edited, so other tools that share the same skill folders are unaffected.

## Presets

**All** selects every group (every skill). **None** selects nothing (no skills). **Reset** returns to the new-session selection.

## Per session

- **Message box → skills button** (next to the permission chip): shows the selection, e.g. *Default* or *Bytedance + Default*. Click it for one checklist (All, each group, None) and tick as many groups as you need, without leaving the chat.
- **The agent:** the `skillset` tool can list groups, search and load hidden skills, and switch a group (or `all`) for its own session.

There is no `/skills` command. A switch is written to the session log by the panel's own routes as one `command/run` + `command/done` pair, so it survives resume and fork while the composer's command list keeps only the built-in commands.

Every change is recorded in the session log, so it survives restarts and is copied into forks. A subagent follows its parent session until it changes its own groups. Turning a group on adds one updated skill list to the conversation from the next step.

## Context side card

A **Context** side card tab (Better Sidebar's side card, or DSH's own right sidebar) shows what the current session has used: a Tools / Skills switch with per-view counts, origin-filter tiles that hide or show one source kind at a time, and one expandable row per used tool or skill ranked by its use count (description, source, usage share, context cost, layer/groups and current availability or hidden status). The header summary ties each view to the Context Panel (`2 of 47 available`, `2 of 22 listed`), and the skills footer names the active skill groups. A row expands in place; its button or the footer's **Context Panel** link opens the Context Panel page at that section.

Usage is folded from the session log into the host-only `contextPanelUsage` projection: each `tool/call` and each `tool/ptc-dispatch` is one tool call, and a successful `skill` call, a `skillset` `load` call, or a user `/name` invocation is one skill use. Failed skill loads do not count. The usage route joins the counts with the same `tools/state` and `skills/state` handlers the page uses, so the origin and availability chips on each row match the Context Panel.

## Profile

The **Context Panel** entry in the left sidebar opens a page with four sections — **Skills**, **Tools**, **MCP** and **Connectors** — starting on **Skills → Library**.

- **Library:** every skill DSH can load, with where it comes from. The groups are named like the Tools sources — one short word each, with the explanation as the heading's tooltip:
  - **Project:** `.dsh/skills` and `.agents/skills` in the session's workspace;
  - **Custom:** folders configured on the skill loader — an agent preset that ships skills points this at its own packaged `skills/` folder, which is how `dsh-doc` reaches the catalog;
  - **User:** `~/.dsh/skills` and `~/.agents/skills`; the skill's detail view says when another agent (Claude Code, Codex) links to the same folder;
  - **Plugin:** installed plugins, by package name and version;
  - **Builtin:** skill files read from inside the app (`app.asar`) or a provider registered by an `@deepseek-ai/*` package the profile did not install: the Office skills, and provider-only skills such as the DSH badge when its bundle is mounted;
  - **Other:** a provider the panel cannot trace to a file or a package.

  Filter by source, group or text. Open a skill to see its package, folder and file, whether it is available to every agent preset, whether it replaces a same-name skill from another source, who can invoke it, and its full instructions. Group membership can be changed per skill, or for every shown skill at once, and is saved with the same Save button.
- **Both list views** (Library and Tools) own the page height: the source column and the list each scroll on their own axis, and the column folds to give the list the full width (the chevron in its header folds it, the **Sources** button in the filter toolbar restores it). Each source group in the column has a neutral heading and icon, count badge and fold arrow; its entries are inset under the group icon behind a neutral 1px rail, so a group and its sources read as one block. A selected source uses the same purple edge and subtle fill as other selections. Clicking the heading folds its entries away and clicking again brings them back; a group holding the selected source is kept open. The column keeps its width in a registered custom property (`--dcp-src-w`), so folding it animates instead of jumping, and a folded group animates its own height with `grid-template-rows: 1fr` to `0fr`; both use `--ds-transition-duration*` and `--ds-ease-in-out`, and the sheet turns every transition and animation off under `prefers-reduced-motion`. Folders DSH reads but that hold no skills are not listed, so both columns show only the sources they actually have items from.
- **Groups:** define groups: title, id and name patterns, with a compact focused suggestion list rather than the browser's native datalist. The matched-skills area is a summary row (count, token cost, filter and show/hide action) followed by the optional preview list, so it reads as a selection result rather than another card. Saving writes the `context-panel` row of the profile's `cordis.patch.yml`; open sessions pick up the new definitions at their next step.

## Tools

The **Tools** section of the page lists every tool the session's agent can call. For each tool it shows:

- **Source:** one of Builtin (most of these come from the agent preset), Plugin, MCP, or Other — the four names the source column uses.
- **Available to:** all sessions, the agent preset, or this session only.
- **Size:** the estimated tokens the tool adds to every request.

A bar splits the total by source. Open a tool to see:

- its full description and parameters, and the raw JSON schema;
- its package and version;
- whether it was in the last request;
- whether it replaces a tool of the same name.

Tools the session is restricted from, for example in plan mode, are listed separately. This view is read-only.

## MCP

The **MCP** section shows each server as a card whose header keeps the **on/off switch**, status, token summary, and available Login / Restart actions visible even when collapsed. The open card contains one **Tools** list:

- eager tools are tagged **In Context**;
- on an on-demand server, `load_tools` is **In Context** and the tools it can load are **On Demand**;
- loaded tools show their description and estimated token cost; restricted tools are marked **Restricted**.

On-demand loading follows `toolLoading`. The loader counts as injected, but `N of M loaded` counts only the server's tools. Contained names come from the MCP manager's probe; a direct Loader entry outside the manager can show the live count without names.

The **on/off switch** is saved in your profile for every session, and **Restart** opens a fresh connection with the existing credential and resets retries; it does not log in.

**Login** is offered where possible: an enabled, editable Streamable HTTP server must advertise authorization-code OAuth, S256 PKCE and dynamic client registration. It opens the real authorization URL in the browser (the system browser in Desktop), with an **Open login page** link if automatic opening does nothing. It does not require a popup window handle. After the user authorizes, it stores tokens in DSH's credential store and replaces only that server's Authorization header with a dedicated credential reference. The Host owns code exchange and refresh; tokens never reach the panel or profile YAML. Authentication failures explain when to log in or replace a token instead of restarting.

Login uses the current WebServer's HTTPS or loopback HTTP callback, random ten-minute one-use state, PKCE and issuer checks. The panel follows completion automatically. Stdio, runtime-only/read-only entries, pre-registered-only OAuth, DPoP tokens and credential-bearing/query URLs are not supported; the card gives guidance instead of a non-working Login button. Refresh is supported when the grant supplies a refresh token and known expiry; background work never opens a browser. A plugin-added server is still turned off through its owning plugin.

MCP servers add tools, not skills.

## Connectors

The **Connectors** section follows DSH's official connector account registry. Each card shows the connector's own localized title and status, its connected/checking/disconnected/unavailable phase, package name, account key, and whether it is MCP-backed or CLI + Skills backed. Where the connector offers a connect or disconnect operation, the switch starts that operation with the connector's own localized confirmation; other account actions remain on the connector's Plugins page.

An MCP-backed connector such as Notion also remains in **MCP**, where its server and tools belong. A CLI-backed connector such as Feishu appears here without being presented as an MCP server.
