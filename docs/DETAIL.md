# Context panel

Choose what goes into an agent's context. This first version manages **skills**; tools and the system prompt are planned as further sections.

## Skillsets

Group skills into **skillsets** by name or glob (for example `bytedance-*`). Each skillset is on or off by default for new sessions.

- A skill in an active skillset, or in no skillset at all, is listed in the session's skill catalog.
- A skill whose skillsets are all off is **hidden**. It costs no catalog tokens, and the `skill` tool refuses it. It stays available in two ways:
  - the agent can still use it through the `skillset` tool (`search`, `load`);
  - you can still invoke it as `/name`.

Skill files are never moved or edited, so other tools that share the same skill folders are unaffected.

## Per session

- **Right sidebar → Context panel tab:** switch skillsets for the open session and see how many skills and tokens each one costs.
- **`/skills`:** shows the same status. `/skills on <id>`, `/skills off <id>` and `/skills reset` change the session.
- **The agent:** the `skillset` tool can list skillsets, search and load hidden skills, and switch a skillset for its own session.

Every change is recorded in the session log, so it survives restarts and is copied into forks. A subagent follows its parent session until it changes its own skillsets. Turning a skillset on adds one updated skill list to the conversation from the next step.

## Profile

The **Context panel** entry in the left sidebar opens the page where you define skillsets: id, title, whether new sessions start with it on, and its name patterns, with a live preview of the matched skills and their token cost. Saving writes the `context-panel` row of the profile's `cordis.patch.yml`; open sessions pick up the new definitions at their next step.
