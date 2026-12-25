# dsh-context-panel UI redesign proposal

> Status: Direction A evolved into a mineral-signal refinement pass.
> Selection note: the first neutral Obsidian Instrument pass was intentionally reworked after review because it removed too much colour and made the panel read as all-grey.

## What the current UI is telling us

The panel is functionally rich but visually reads as a neutral form page: a title, a pill-like section switcher, a second pill-like switcher, a source rail, and a stack of bordered cards. The current implementation also assigns a bright category hue to each top-level section (Skills violet, Tools green, MCP blue, Connectors orange). That is semantically tidy, but in practice it makes the product feel like four unrelated colored modules rather than one premium instrument.

The Skill Groups view is the biggest opportunity. It exposes configuration fields, preview, and save controls as a conventional form card. It works, but the user has to mentally assemble the group: identity, activation, patterns, and matched skills are not presented as one clear object. The visual language also repeats rounded pills, soft washes, and thin borders too often, which creates the plastic feeling you called out.

## Shared design principles

- **One product identity, not four color-coded products.** Use a restrained neutral surface system. Reserve one signature accent for selection, focus, and primary actions. Keep green/amber/red only for real states such as connected, waiting, or failed.
- **Hierarchy before decoration.** Make the selected group, current skill budget, and active filters obvious through layout and weight, not extra colors or more cards.
- **Progressive disclosure.** Show the group summary first; reveal editing details and long skill previews only when needed.
- **Dense but calm.** Preserve the panel's information density, but use fewer containers, stronger alignment, and more deliberate whitespace.
- **Premium comes from restraint.** No gradients, no rainbow category accents, no oversized rounded cards, no emoji, and no decorative glow.
- **Keep behavior stable.** Preserve the existing routes, save semantics, per-session switching, source filters, and keyboard/reduced-motion support unless an interaction is clearly improved.

## Three visual directions

### A — Obsidian Instrument (recommended)

**Positioning:** a quiet, high-end developer instrument — closer to a calibrated console than a dashboard.

- **Palette:** deep graphite background / warm graphite surfaces / cool grey text / one muted electric indigo accent. Optional copper is reserved for a single emphasis state, not a section color.
- **Layout:** a compact command header; a left collections rail; a large selected-group workspace; a right-side “impact” column for skill count and token cost when width allows.
- **Skill Groups:** groups become collections with a strong identity row (name, id, “starts new sessions” state, matched count), followed by a horizontal pattern editor and an impact preview. The selected group is visually anchored by a single accent rail, not a colored card wash.
- **Interaction:** clicking a collection keeps the main workspace stable; editing is inline. “New group” opens a focused empty state rather than inserting another generic card. Save/Revert stay in a sticky command bar with a clear dirty-state indicator.
- **Why it fits DSH:** it respects the technical nature of context/tool configuration and makes the panel feel intentional without becoming theatrical.

### B — Editorial Blueprint

**Positioning:** a typographic, Swiss/editorial control surface — precise, bright, and almost print-like.

- **Palette:** warm off-white or the host light surface, ink black, cool grey rules, one dark cobalt accent. Dark mode inverts the same hierarchy rather than introducing new colors.
- **Layout:** a wide “index” of groups on the left and a clean inspector on the right, with hairline dividers instead of card borders. The top-level sections become a single text navigation row with a clear active rule.
- **Skill Groups:** each group reads like an indexed record: title, short rule summary, count, and token footprint. The editor uses labeled rows and a single preview table rather than nested rounded boxes.
- **Interaction:** keyboard-first navigation, command-like focus states, fewer pills, fewer shadows, and a clear “back to index” affordance on narrow layouts.
- **Why it fits DSH:** it is the least “app-template” direction and would make the feature feel like part of a mature product suite.

### C — Signal Atelier

**Positioning:** a compact operations surface with a small amount of expressive signal — data-forward but not sterile.

- **Palette:** neutral charcoal/slate surfaces with a single mineral mint accent. Status colors are desaturated and used only as tiny indicators; no per-section rainbow.
- **Layout:** a top “context health” strip (listed skills, estimated tokens, active groups, changes pending) followed by a two-column bento-like workspace. The skill library becomes a dense table; groups become compact signal cards with a clear active/inactive state.
- **Skill Groups:** each group card has a compact header, a visible token meter, a short list of patterns, and a “show details” disclosure. The full editor appears in a drawer so the library context is never lost.
- **Interaction:** batch operations and filters are promoted to the toolbar; details use drawers and disclosure rows instead of navigating away. The motion system uses subtle 160–220ms transitions and no entrance choreography.
- **Why it fits DSH:** it makes the context budget feel tangible and gives the panel a more operational, power-user character.

## Refinement decision

The first production pass kept the structure of **A — Obsidian Instrument** but overcorrected toward neutral grey. The refinement keeps A's hairline hierarchy and restrained text navigation, then adds a **mineral signal system**: violet for Skills, teal for Tools, blue for MCP and terracotta for Connectors. These are orientation signals on rails, marks, meters and selected rows—not broad card washes—so the panel regains character without returning to four plastic modules. The Skills view tabs now come before the metrics strip, and the narrow Groups rail stays compact and scrollable instead of becoming a wall of pills.

## Implemented refinement scope

1. Added role-based mineral signals: violet Skills, teal Tools, blue MCP and terracotta Connectors, limited to orientation marks, rails, meters and selected rows rather than broad card washes.
2. Recompose the page header and section navigation into a compact command header with clearer current-context/budget hierarchy.
3. Redesign **Groups** as a collection rail + selected-group workspace; add progressive disclosure for the long preview and make dirty/save state persistent and obvious.
4. Tune **Library** rows, source rail, search/filter toolbar, and empty states to the same visual language.
5. Apply the same surface, type, focus, hover, motion, and responsive rules to Tools, MCP, Connectors, and the composer picker so the panel feels like one system.
6. Keep all existing data routes and behavior; add only presentational state or small interaction helpers where required.
7. Validate at wide and narrow sizes, run the existing test suite, and capture before/after screenshots for a final polish pass.

## Verification status

The refinement is implemented in `client.js`, with structural assertions updated in `test/panel-ui.mjs`. This follow-up pass replaces the browser-native name/glob datalist with a compact focused suggestion list, reframes the rule editor as a composer plus matched-result summary, keeps the live `skillset` tool reference accurate, and normalizes the metric strip. `npm run check` passes; live browser rendering remains unclaimed because the available host session requires authentication.

## Evidence used

- Existing `client.js`, `PLAN.md`, and `docs/DETAIL.md` in this checkout.
- Current screenshots in `docs/images/library.png`, `docs/images/tools.png`, and `docs/images/narrow.png`.
- UI/UX Pro Max guidance for internal app shells: scan speed, keyboard navigation, restrained semantic color, visible focus, and reduced motion.