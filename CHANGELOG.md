# @npicz/ui-components

## 0.6.0

### Minor Changes

- 46796bb: MediaBlock: an optional `align` (`start` | `center`, exported as `mediaBlockAligns` / `MediaBlockAlign`). With `center`, an `auto`-aspect image keeps its natural width, capped to the column, and is centred; `start` (default) fills the column as before. RichTextView passes the media node's `align` through.
- 17d1464: `RichTextView` renders tables in the system look: a 1 px `gray-200` divider between rows, no outlines or zebra tint, bold header cells. A table node's `tone: 'grey'` paints it on a grey panel and `align: 'center'` centres it; a table is as wide as its content, capped at the column. New exports: `tableLookClassNames`, `tableCellJustifyClass`, `richTextTableTone`, `richTextTableAlign` and the `RichTextTableTone` / `RichTextTableAlign` types.

### Patch Changes

- c43bc97: Select announces what it shows: a `required` select reads „(povinné)" in its accessible name instead of relying on the asterisk alone, and an `error` is linked to the trigger with `aria-describedby`, so a screen reader hears it on the field it belongs to.

## 0.5.0

### Minor Changes

- d5dde3c: NavigationMenu: the brand takes an optional `kicker`, a short line above the site name (such as the institution the site belongs to). With one, the two lines sit closer to the logo than a lone name.

## 0.4.0

### Minor Changes

- f3ff04d: Add `status` to `SelectOption` — a short state shown after the label in the dropdown and the trigger. A long label still truncates, but the status never does, so a disabled option keeps saying why.

## 0.3.0

### Minor Changes

- 8373384: Carousel can show several slides side by side: narrow the slides with `slideClassName` (and set the gap with `gapClassName`), and the carousel measures how many fit and pages by that many: the controls, indicators and snap points move a whole page, the last page aligns to the end, and every slide in view stays reachable. Add `CarouselBlock`, which lays out 1–4 items per view on desktop (at most 2 on tablet, 1 on mobile).

### Patch Changes

- d1e6aad: StickyBar shows its content on mobile when it has no `action` — an announcement bar without a button used to collapse to just the close icon below `@npi-tablet`.

## 0.2.0

### Minor Changes

- 7ce17a7: Add `loading` to Button — a busy state that keeps the variant's colors, shows a spinner before the label and blocks clicks (`aria-busy`/`aria-disabled`), instead of misusing the gray `disabled` look for in-flight actions.
- 127fc2f: Add CheckboxVisual and RadioVisual — embeddable check/radio visuals without an input, for rows that are themselves interactive.
- 64facb7: Add `hideRequiredIndicator` to Input — keep `required` semantics without the per-field asterisk, for forms whose whole step is required.

### Patch Changes

- 66cb50e: Input forwards `required` to the native input — the prop was asterisk-only, silently dropping browser form validation for consumers who relied on it.

## 0.1.0

### Minor Changes

- c7ba47b: Initial public release of the NPI design system component library — blocks,
  components, icons, illustrations and Tailwind v4 design tokens. Ships ESM with
  preserved `"use client"` directives and bundled CSS token layers
  (`styles.css`, `npi-tokens.css`, `npi-theme.css`).
