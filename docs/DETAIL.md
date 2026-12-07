# Context Panel

Choose what goes into an agent's context. **Skills** can be grouped and switched per session. **Tools** has a read-only view, and **MCP** servers can be turned on or off and connected again. A system prompt section is planned.

## Skill groups

Group skills by name or glob (for example `bytedance-*`). A group is only a list: its title, id and patterns. A skill can be in several groups.

- **Selecting groups:** a session selects any number of groups. Its catalog is the union of the selected groups, and each skill is listed once even when several selected groups contain it.
- **New sessions** start with the group whose id is `default` (title *Default*). Without a `default` group, they start with every group.
- **Skills in no group** are listed whenever at least one group is selected. The page offers an "Add skills in no group" button to move them into a group.
- **Hidden skills** cost no catalog tokens, and the `skill` tool refuses them. They stay available in two ways:
  - the agent can still use them through the `skillset` tool (`search`, `load`);
  - you can still invoke them as `/name`.

Skill files are never moved or edited, so other tools that share the same skill folders are unaffected.

## Presets

**All** selects every group (every skill). **None** selects nothing (no skills). **Reset** returns to the new-session selection.

## Per session

- **Message box → skills button** (next to the permission chip): shows the selection, e.g. *Default* or *Bytedance + Default*. Click it for one checklist (All, each group, None) and tick as many groups as you need, without leaving the chat.
- **Bare `/skills`:** opens the same list as a searchable picker.
- **Right sidebar → Context Panel tab:** the catalog budget, All / None, and one card per group with its switch, cost, and skills.
- **Typed commands:** `/skills status` shows the status. `/skills on <id>`, `/skills off <id>`, `/skills all`, `/skills none` and `/skills reset` change the session.
- **The agent:** the `skillset` tool can list groups, search and load hidden skills, and switch a group (or `all`) for its own session.

Every change is recorded in the session log, so it survives restarts and is copied into forks. A subagent follows its parent session until it changes its own groups. Turning a group on adds one updated skill list to the conversation from the next step.

## Profile

The **Context Panel** entry in the left sidebar opens a page with three sections — **Skills**, **Tools** and **MCP** — starting on **Skills → Library**.

- **Library:** every skill DSH can load, with where it comes from. The groups are named like the Tools sources — one short word each, with the explanation as the heading's tooltip:
  - **Project:** `.dsh/skills` and `.agents/skills` in the session's workspace;
  - **Custom:** folders configured on the skill loader — an agent preset that ships skills points this at its own packaged `skills/` folder, which is how `dsh-doc` reaches the catalog;
  - **User:** `~/.dsh/skills` and `~/.agents/skills`; the skill's detail view says when another agent (Claude Code, Codex) links to the same folder;
  - **Plugin:** installed plugins, by package name and version;
  - **Builtin:** skill files read from inside the app (`app.asar`) or a provider registered by an `@deepseek-ai/*` package the profile did not install: the Office skills, and provider-only skills such as the DSH badge when its bundle is mounted;
  - **Other:** a provider the panel cannot trace to a file or a package.

  Filter by source, group or text. Open a skill to see its package, folder and file, whether it is available to every agent preset, whether it replaces a same-name skill from another source, who can invoke it, and its full instructions. Group membership can be changed per skill, or for every shown skill at once, and is saved with the same Save button.
- **Both list views** (Library and Tools) own the page height: the source column and the list each scroll on their own axis, and the column folds to give the list the full width (the chevron in its header folds it, the **Sources** button in the filter toolbar restores it). Each source group in the column is a heading drawn as a small-caps section title with a hairline above it; its entries are inset under the group icon behind a 1px rail, so a group and its sources read as one block. Clicking the heading folds its entries away and clicking again brings them back; a group holding the selected source is kept open. The column keeps its width in a registered custom property (`--dcp-src-w`), so folding it animates instead of jumping, and a folded group animates its own height with `grid-template-rows: 1fr` to `0fr`; both use `--ds-transition-duration*` and `--ds-ease-in-out`, and the sheet turns every transition and animation off under `prefers-reduced-motion`. Folders DSH reads but that hold no skills are not listed, so both columns show only the sources they actually have items from.
- **Groups:** define groups: title, id and name patterns (with skill-name suggestions), plus a live preview of the matched skills and their token cost. Saving writes the `context-panel` row of the profile's `cordis.patch.yml`; open sessions pick up the new definitions at their next step.

## Tools

The **Tools** section of the page and of the right-sidebar tab lists every tool the session's agent can call. For each tool it shows:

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

The **MCP** section lists each MCP server with:

- its status, for example connected, reconnecting, failed with the reason and last error, or needs credentials;
- where it is set up: your profile, a bundle, the MCP settings, or a plugin;
- its transport and endpoint or command. Header and environment values are hidden;
- the tools it adds and their size.

Each card has an **on/off switch**, saved in your profile for every session, and a **Connect** button when the server is not connected (**Retry now** while it is reconnecting). Connecting opens a new connection and resets the retry count. A server that a plugin adds while it runs can be connected again but is turned off by turning off that plugin.

MCP servers add tools, not skills.
