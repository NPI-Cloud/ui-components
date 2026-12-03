import { type RichTextTableAlign, type RichTextTableTone } from './table-grid'

/**
 * The system look of a rich-text table (Figma „Table" → „Příklady", variants white and grey), in
 * NPI tokens for the Tailwind v4 hosts (`RichTextView` on npi.cz, the mojeedu article renderer
 * `RichTextTable`, the rich-text editor):
 *
 * - rows are divided by a 1 px `gray-200` (P 428) line, with no outer frame and no vertical lines;
 * - cells sit 24 px apart and rows 16 px (white) or 24 px (grey) from each divider; the first row
 *   starts flush with the top, the last ends flush with the bottom;
 * - the grey tone paints the table on a `gray-200` / 30 % panel with an 8 px radius and 24 × 32 px
 *   padding;
 * - the table is as wide as its content needs, never wider than the column. A wide table wraps its
 *   text first and scrolls horizontally inside its own frame only when it still does not fit, so
 *   aligning a narrower table to the centre is meaningful.
 *
 * Header cells are bold; the cell's own `justify` aligns its text.
 *
 * The row dividers are a deliberate exception to the "no thin borders" rule of NPI-owned UI: the
 * table design draws them, and they are what holds a multi-line table together. Keep them.
 */
export type TableLookClassNames = { frame: string; table: string }

const FRAME_BASE = 'w-fit max-w-full overflow-x-auto'
const FRAME_TONE: Record<RichTextTableTone, string> = {
	white: '',
	grey: 'rounded-npi-xs bg-npi-gray-200/30 px-npi-8 py-npi-6',
}
const FRAME_ALIGN: Record<RichTextTableAlign, string> = { start: '', center: 'mx-auto' }

// Cell spacing and dividers are descendant utilities on the `<table>`, so the table node alone
// carries its look — an editor re-rendering only the table after a tone change restyles every cell.
const TABLE_BASE = [
	'border-collapse',
	'[&_tr>*]:pr-npi-6 [&_tr>*:last-child]:pr-0 [&_tr>*]:align-top',
	'[&_tr+tr>*]:border-t [&_tr+tr>*]:border-npi-gray-200',
	'[&_tr:first-child>*]:pt-0 [&_tr:last-child>*]:pb-0',
].join(' ')
const TABLE_TONE: Record<RichTextTableTone, string> = {
	white: '[&_tr>*]:py-npi-4',
	grey: '[&_tr>*]:py-npi-6',
}

export const tableLookClassNames = (tone: RichTextTableTone, align: RichTextTableAlign): TableLookClassNames => ({
	frame: [FRAME_BASE, FRAME_TONE[tone], FRAME_ALIGN[align]].filter(Boolean).join(' '),
	table: `${TABLE_BASE} ${TABLE_TONE[tone]}`,
})

/** Horizontal text alignment of a cell; `start` (no `justify` stored) reads left, `th` included. */
const TABLE_CELL_JUSTIFY_CLASS: Record<string, string> = { start: 'text-left', center: 'text-center', end: 'text-right' }

export const tableCellJustifyClass = (justify: unknown): string =>
	(typeof justify === 'string' ? TABLE_CELL_JUSTIFY_CLASS[justify] : undefined) ?? 'text-left'
