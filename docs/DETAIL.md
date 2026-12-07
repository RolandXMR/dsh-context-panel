# Context Panel

Choose what goes into an agent's context. This first version manages **skills**; tools and the system prompt are planned as further sections.

## Skill groups

Group skills by name or glob (for example `bytedance-*`). Each group is on or off by default for new sessions. One group can **hold everything else**: it also contains every skill that no other group includes, so a new skill always lands somewhere.

- A skill in a group that is on, or in no group at all, is listed in the session's skill catalog.
- A skill whose groups are all off is **hidden**. It costs no catalog tokens, and the `skill` tool refuses it. It stays available in two ways:
  - the agent can still use it through the `skillset` tool (`search`, `load`);
  - you can still invoke it as `/name`.

Skill files are never moved or edited, so other tools that share the same skill folders are unaffected.

## Presets

Two built-in presets switch every group at once: **All** lists every skill, **None** hides every skill that is in a group. **Default** returns to each group's own setting. A group switched by hand after a preset keeps its own state.

## Per session

- **Message box → skills button** (next to the permission chip): shows the groups that are on, e.g. *General*. Click it for the All / Default / None presets and a switch per group, without leaving the chat.
- **Bare `/skills`:** opens a searchable picker of presets and groups; pick one to apply it.
- **Right sidebar → Context Panel tab:** the catalog budget, the All / Default / None presets, and one card per group with its switch, cost, and skills.
- **Typed commands:** `/skills status` shows the status. `/skills on <id>`, `/skills off <id>`, `/skills all`, `/skills none` and `/skills reset` change the session.
- **The agent:** the `skillset` tool can list groups, search and load hidden skills, and switch a group (or `all`) for its own session.

Every change is recorded in the session log, so it survives restarts and is copied into forks. A subagent follows its parent session until it changes its own groups. Turning a group on adds one updated skill list to the conversation from the next step.

## Profile

The **Context Panel** entry in the left sidebar opens the page where you define groups: title, id, whether new sessions start with it on, whether it holds everything else, and its name patterns, with a live preview of the matched skills and their token cost. Saving writes the `context-panel` row of the profile's `cordis.patch.yml`; open sessions pick up the new definitions at their next step.
