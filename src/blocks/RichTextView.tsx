'use client'

import { richTextTableAlign, tableCellHasContent, tableSpan, richTextTableTone } from './table-grid'
import { tableCellJustifyClass, tableLookClassNames } from './table-look'

import { normalizeAnchor } from '../anchor'
import { Link } from '../components/ui-primitives'
import { Fragment, type ReactNode } from 'react'
import { Accordion, AccordionItem } from '../components/Accordion'
import { DownloadButton, type DownloadVariant } from '../components/DownloadButton'
import { Heading, type HeadingLevel } from '../components/Heading'
import { TooltipInfo } from '../components/Tooltip'
import { BigNumberBlock } from './BigNumberBlock'
import { ButtonBlock, type ButtonBlockVariant } from './ButtonBlock'
import { CardBlock, type CardBlockAspect, cardBlockAspects } from './CardBlock'
import { MediaBlock, type MediaBlockAspect, mediaBlockAspects } from './MediaBlock'
import { ProfileCardBlock } from './ProfileCardBlock'
import { TestimonialBlock } from './TestimonialBlock'

// Renders the Slate-like rich text stored on `Content.data` (article/post bodies, formatVersion 2).
// This is the SINGLE renderer shared by the admin article preview AND the public website content
// page — they must look identical, so neither side hand-rolls its own. Block types beyond plain
// paragraphs (heading, lists, testimonial, media, card, …) all render here via the design system.

type SlateText = {
	text: string
	isBold?: boolean
	isItalic?: boolean
	isUnderline?: boolean
	// Migration-emitted pair (mutually exclusive) — deliberately not the `is*` prefix bindx marks use.
	superscript?: true
	subscript?: true
}
type SlateElement = { type: string; children: SlateNode[]; [attr: string]: unknown }
type SlateNode = SlateText | SlateElement

const asString = (v: unknown): string => (typeof v === 'string' ? v : '')
// Block alignment (`align` on a paragraph / heading node — the editor's „Zarovnání" toggles); unset
// is the writing direction's start, so it needs no style at all.
const BLOCK_ALIGNS = ['start', 'center', 'end', 'justify'] as const
type BlockAlign = (typeof BLOCK_ALIGNS)[number]
const alignStyle = (v: unknown): { textAlign: BlockAlign } | undefined =>
	typeof v === 'string' && (BLOCK_ALIGNS as readonly string[]).includes(v) ? { textAlign: v as BlockAlign } : undefined
const BUTTON_VARIANTS = new Set<string>(['primary', 'secondary', 'tertiary', 'tertiarySmall', 'icon'])
const asButtonVariant = (v: unknown): ButtonBlockVariant => (typeof v === 'string' && BUTTON_VARIANTS.has(v) ? (v as ButtonBlockVariant) : 'primary')
const asMediaAspect = (v: unknown): MediaBlockAspect =>
	typeof v === 'string' && (mediaBlockAspects as readonly string[]).includes(v) ? (v as MediaBlockAspect) : '16:9'
const asCardAspect = (v: unknown): CardBlockAspect =>
	typeof v === 'string' && (cardBlockAspects as readonly string[]).includes(v) ? (v as CardBlockAspect) : 'aspect169'

// Inline `{ url, format }[]` on a download node → `DownloadVariant[]`, dropping rows without a URL.
function toDownloadVariants(raw: unknown): DownloadVariant[] {
	if (!Array.isArray(raw)) return []
	const out: DownloadVariant[] = []
	for (const item of raw) {
		if (!item || typeof item !== 'object') continue
		const rec = item as Record<string, unknown>
		const url = asString(rec.url).trim()
		if (!url) continue
		const format = asString(rec.format).trim()
		out.push({ url, format: format || undefined })
	}
	return out
}

/**
 * Resolved block references, keyed by `referenceId`. Reference-backed nodes keep their relations
 * out of the JSON, so the renderer needs the resolved values handed in — `Content.references`
 * mapped to `{ url, alt }` for an image slot, and to `{ href }` for a link (`anchor`) reference,
 * resolved for the site doing the rendering. An anchor whose reference resolves to no href falls
 * back to the node's own `href` snapshot. A link to a library file (`fileAnchor`) reads the file's
 * `downloadVariants` and falls back to its snapshot the same way.
 */
export type RichTextReferences = Record<string, {
	url?: string | null
	alt?: string | null
	href?: string | null
	/** A card's button destination (`ContentReference.ctaLink`), resolved for the rendering site. */
	ctaHref?: string | null
	/** The library file of a download block or a file link (`ContentReference.file`), one entry per format. */
	downloadVariants?: DownloadVariant[] | null
}>

const isText = (node: SlateNode): node is SlateText => typeof (node as SlateText).text === 'string'

function renderLeaf(leaf: SlateText, key: number): ReactNode {
	let content: ReactNode = (leaf.text ?? '').split('\n').map((part, i) => (
		<Fragment key={i}>
			{i > 0 && <br />}
			{part}
		</Fragment>
	))
	if (leaf.isBold) content = <strong>{content}</strong>
	if (leaf.isItalic) content = <em>{content}</em>
	if (leaf.isUnderline) content = <u>{content}</u>
	if (leaf.superscript) content = <sup>{content}</sup>
	if (leaf.subscript) content = <sub>{content}</sub>
	return <Fragment key={key}>{content}</Fragment>
}

// Header cells are marked two ways and both count: `header: true` on the cell (rvp.cz migration)
// or the editor's `headerScope` (`'row'` on a row's first cell; `'table'` on the row → `headerRow`).
// Cell blocks are ordinary paragraphs — the cell padding frames them, so their outer
// article-rhythm margins are zeroed at the edges. `justify` aligns the cell's text.
function renderTableCell(node: SlateElement, key: number, headerRow: boolean, references: RichTextReferences): ReactNode {
	if (node.covered === true && !tableCellHasContent(node)) return null
	const children = (Array.isArray(node.children) ? node.children : []).map((child, i) => renderNode(child, i, references))
	const cellClassName = `${tableCellJustifyClass(node.justify)} [&>:first-child]:mt-0 [&>:last-child]:mb-0`
	const header = node.header === true || node.headerScope === 'row' || headerRow
	return header
		? <th rowSpan={tableSpan(node.rowSpan)} colSpan={tableSpan(node.colSpan)} key={key} scope={node.headerScope === 'row' ? 'row' : 'col'} className={`${cellClassName} font-bold`}>{children}</th>
		: <td rowSpan={tableSpan(node.rowSpan)} colSpan={tableSpan(node.colSpan)} key={key} className={cellClassName}>{children}</td>
}

// The system table look (`tableLookClassNames`): row dividers, no outlines, the author's tone
// (white / grey panel) and placement (start / centre) read from the table node.
function renderTable(node: SlateElement, key: number, references: RichTextReferences): ReactNode {
	const look = tableLookClassNames(richTextTableTone(node.tone), richTextTableAlign(node.align))
	const rows = (Array.isArray(node.children) ? node.children : []).map((row, i) =>
		isText(row) ? renderLeaf(row, i) : renderTableRow(row, i, references))
	return (
		<div key={key} className={look.frame}>
			<table className={look.table}>
				<tbody>{rows}</tbody>
			</table>
		</div>
	)
}

// A header row (`headerScope: 'table'`) turns every cell into a `<th>`; the cells are rendered here
// rather than through the generic recursion so they can see the row and the table's look.
function renderTableRow(node: SlateElement, key: number, references: RichTextReferences): ReactNode {
	const headerRow = node.headerScope === 'table'
	const cells = (Array.isArray(node.children) ? node.children : []).map((cell, i) =>
		isText(cell) ? renderLeaf(cell, i) : renderTableCell(cell, i, headerRow, references))
	return <tr key={key}>{cells}</tr>
}

function renderNode(node: SlateNode, key: number, references: RichTextReferences): ReactNode {
	if (isText(node)) return renderLeaf(node, key)
	if (node.type === 'table') return renderTable(node, key, references)
	// Element nodes come from free-form JSON and can lack `children` — render them empty, don't crash.
	const children = (Array.isArray(node.children) ? node.children : []).map((child, i) => renderNode(child, i, references))
	switch (node.type) {
		case 'paragraph':
			return <p key={key} className="my-npi-4 leading-relaxed" style={alignStyle(node.align)}>{children}</p>
		case 'heading': {
			// Body headings are H2–H4; render with the design-system `Heading` (matches the editor and ui-components).
			// Spacing per Figma article rhythm: a heading starts a section — 48px above, 16px down to its body.
			const level = Math.min(Math.max((node.level as number | undefined) ?? 3, 2), 4) as HeadingLevel
			return <Heading key={key} level={level} className="mt-npi-12 mb-npi-4" style={alignStyle(node.align)}>{children}</Heading>
		}
		case 'unorderedList':
			return <ul key={key} className="list-disc pl-5 my-npi-4 space-y-npi-1">{children}</ul>
		case 'orderedList':
			return <ol key={key} start={typeof node.start === 'number' ? node.start : undefined} className="list-decimal pl-5 my-npi-4 space-y-npi-1">{children}</ol>
		case 'listItem':
			return <li key={key}>{children}</li>
		case 'anchor': {
			// The reference (when present and resolvable) is the truth about where the link goes; the
			// node's `href` is the authoring-time snapshot. An anchor with neither would render a dead
			// `#` link, so it falls back to plain text.
			const resolved = typeof node.referenceId === 'string' ? references[node.referenceId]?.href : undefined
			const href = resolved || (node.href as string | undefined)
			if (!href) return <Fragment key={key}>{children}</Fragment>
			return (
				<Link key={key} href={href} className="text-npi-blue underline">
					{children}
				</Link>
			)
		}
		case 'scrollTarget': {
			// A kotva: the marked words a `#fragment` link lands on. The site's `scroll-padding-top`
			// keeps them clear of the sticky navigation.
			const id = normalizeAnchor(asString(node.identifier))
			return id ? <span key={key} id={id}>{children}</span> : <Fragment key={key}>{children}</Fragment>
		}
		case 'fileAnchor': {
			// A link to a library file goes to the file's first format as it is now; the node's `href`
			// is the address at the time it was picked, kept for a file since deleted. It opens the way
			// the download block's link does: in a new tab, since files live cross-origin where
			// `download` is ignored.
			const file = typeof node.referenceId === 'string' ? references[node.referenceId]?.downloadVariants?.[0] : undefined
			const href = file?.url || asString(node.href)
			if (!href) return <Fragment key={key}>{children}</Fragment>
			return (
				<Link key={key} href={href} target="_blank" rel="noopener noreferrer" className="text-npi-blue underline">
					{children}
				</Link>
			)
		}
		case 'tooltip': {
			// The run itself stays plain — the info glyph placed after it is the only trigger.
			// A tooltip with no body has nothing to reveal, so it renders as text alone.
			const tooltip = asString(node.content)
			return (
				<Fragment key={key}>
					{children}
					{tooltip && <TooltipInfo content={tooltip} className="ml-npi-1" />}
				</Fragment>
			)
		}
		case 'accordion':
			// Collapsible section (typically "Použité zdroje"): children are ordinary rich-text
			// blocks behind a boxed accordion header, collapsed by default. First/last child
			// margins are zeroed so the item padding alone frames the content.
			return (
				<Accordion key={key} variant="boxed">
					<AccordionItem title={asString(node.title) || 'Více informací'}>
						<div className="[&>:first-child]:mt-0 [&>:last-child]:mb-0">{children}</div>
					</AccordionItem>
				</Accordion>
			)
		case 'calloutBox':
			// "Kam dál"-style tinted box: children are ordinary rich-text blocks, the box only paints
			// the surface — 40px padding, 24px radius per design. First/last child margins are zeroed
			// so the padding alone frames the content (headings carry a 48px section margin).
			return <div key={key} className="rounded-npi-m bg-npi-bg-light p-npi-10 [&>:first-child]:mt-0 [&>:last-child]:mb-0">{children}</div>
		case 'tableRow':
			return renderTableRow(node, key, references)
		case 'tableCell':
			return renderTableCell(node, key, false, references)
		case 'testimonial': {
			// Text rides inline on the node; the avatar is resolved from the referenced Image.
			const avatar = typeof node.referenceId === 'string' ? references[node.referenceId] : undefined
			return (
				<TestimonialBlock
					key={key}
					quote={typeof node.quote === 'string' ? node.quote : ''}
					authorName={typeof node.authorName === 'string' ? node.authorName : ''}
					authorRole={typeof node.authorRole === 'string' ? node.authorRole : undefined}
					authorAvatarSrc={avatar?.url ?? undefined}
					authorAvatarAlt={avatar?.alt ?? undefined}
					size={node.size === 's' ? 's' : 'm'}
					withQuoteIcon={Boolean(node.withQuoteIcon)}
					boxed={Boolean(node.boxed)}
				/>
			)
		}
		case 'media': {
			// Image rides on the referenced Image; video URL / caption / framing stay inline.
			const img = typeof node.referenceId === 'string' ? references[node.referenceId] : undefined
			return (
				<MediaBlock
					key={key}
					imageUrl={img?.url ?? undefined}
					imageAlt={img?.alt ?? undefined}
					videoUrl={asString(node.videoUrl) || undefined}
					caption={asString(node.caption) || undefined}
					captionAlign={node.captionAlign === 'center' ? 'center' : 'start'}
					align={node.align === 'center' ? 'center' : 'start'}
					aspect={asMediaAspect(node.aspect)}
					fit={node.fit === 'contain' ? 'contain' : 'cover'}
				/>
			)
		}
		case 'profileCard': {
			const img = typeof node.referenceId === 'string' ? references[node.referenceId] : undefined
			return (
				<ProfileCardBlock
					key={key}
					name={asString(node.name)}
					role={asString(node.role) || undefined}
					avatarSrc={img?.url ?? undefined}
					avatarAlt={img?.alt ?? undefined}
					email={asString(node.email) || undefined}
					phone={asString(node.phone) || undefined}
					size={node.size === 's' ? 's' : 'm'}
					orientation={node.orientation === 'vertical' ? 'vertical' : 'horizontal'}
				/>
			)
		}
		case 'card': {
			const img = typeof node.referenceId === 'string' ? references[node.referenceId] : undefined
			return (
				<CardBlock
					key={key}
					title={asString(node.title)}
					eyebrow={asString(node.eyebrow) || undefined}
					description={asString(node.description) || undefined}
					metaDate={asString(node.metaDate) || undefined}
					metaText={asString(node.metaText) || undefined}
					imageUrl={img?.url ?? undefined}
					imageAlt={img?.alt ?? undefined}
					aspect={asCardAspect(node.aspect)}
					// The row also carries the whole-card destination, resolved for the rendering site;
					// the node's `href` is the authoring-time snapshot.
					href={img?.href || asString(node.href) || undefined}
					ctaLabel={asString(node.ctaLabel) || undefined}
					ctaUrl={img?.ctaHref || asString(node.ctaUrl) || undefined}
				/>
			)
		}
		case 'bigNumber':
			return <BigNumberBlock key={key} value={asString(node.value)} label={asString(node.label)} size={node.size === 'm' ? 'm' : 'l'} />
		case 'button': {
			// A button that had a destination picked carries it on a reference row (an internal page
			// resolved for the rendering site); the node's `url` is the authoring-time snapshot.
			const link = typeof node.referenceId === 'string' ? references[node.referenceId] : undefined
			return (
				<ButtonBlock
					key={key}
					label={asString(node.label)}
					url={link?.href || asString(node.url) || undefined}
					variant={asButtonVariant(node.variant)}
					inverted={Boolean(node.inverted)}
					iconBefore={asString(node.iconBefore) || undefined}
					iconAfter={asString(node.iconAfter) || undefined}
				/>
			)
		}
		case 'download': {
			// A library file on the reference row wins; the node's typed list is the fallback.
			const file = typeof node.referenceId === 'string' ? references[node.referenceId]?.downloadVariants : undefined
			const variants = file && file.length > 0 ? file : toDownloadVariants(node.variants)
			if (variants.length === 0) return null
			return <DownloadButton key={key} label={asString(node.label) || 'Stáhnout'} variants={variants} />
		}
		default:
			return <Fragment key={key}>{children}</Fragment>
	}
}

// Embedded media/widget blocks sit at the 48px article rhythm (`npi-12`) from their neighbours.
// Text elements (paragraph / heading / list) carry their own collapsing margins; these don't, so
// the top-level map frames them. The gap collapses with adjacent text margins to the larger value.
const SPACED_BLOCK_TYPES = new Set(['testimonial', 'media', 'profileCard', 'card', 'bigNumber', 'button', 'download', 'calloutBox', 'accordion', 'table'])

export function RichTextView({ value, references = {} }: { value: unknown; references?: RichTextReferences }) {
	const parsed: unknown = typeof value === 'string' ? safeJsonParse(value) : value
	if (!parsed || typeof parsed !== 'object') return null
	const children = (parsed as { children?: unknown }).children
	if (!Array.isArray(children)) return null
	return (
		<>
			{(children as SlateNode[]).map((node, i) => {
				const rendered = renderNode(node, i, references)
				if (rendered !== null && !isText(node) && SPACED_BLOCK_TYPES.has(node.type)) {
					return <div key={i} className="my-npi-12">{rendered}</div>
				}
				return rendered
			})}
		</>
	)
}

function safeJsonParse(value: string): unknown {
	try {
		return JSON.parse(value)
	} catch {
		return null
	}
}
