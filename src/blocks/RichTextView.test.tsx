import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { RichTextView } from './RichTextView'

// Migrated rvp.cz body shapes: table > tableRow > tableCell(header?) > blocks, plus the
// superscript/subscript leaf marks (plain names — not the `is*` prefix of bindx marks).
const tableDocument = {
	children: [
		{
			type: 'table',
			children: [
				{
					type: 'tableRow',
					children: [
						{ type: 'tableCell', header: true, children: [{ type: 'paragraph', children: [{ text: 'Veličina' }] }] },
						{ type: 'tableCell', header: true, children: [{ type: 'paragraph', children: [{ text: 'Jednotka' }] }] },
					],
				},
				{
					type: 'tableRow',
					children: [
						{ type: 'tableCell', children: [{ type: 'paragraph', children: [{ text: 'Plocha' }] }] },
						{ type: 'tableCell', children: [{ type: 'paragraph', children: [{ text: 'm' }, { text: '2', superscript: true }] }] },
					],
				},
			],
		},
	],
}

describe('RichTextView table rendering', () => {
	test('renders the migrated table as real table markup', () => {
		const html = renderToStaticMarkup(<RichTextView value={tableDocument} />)
		expect(html).toContain('<table')
		expect(html).toContain('<tbody>')
		// Two rows; the header row renders <th>, the body row <td>.
		expect(html.match(/<tr/g)?.length).toBe(2)
		expect(html.match(/<th/g)?.length).toBe(2)
		expect(html.match(/<td/g)?.length).toBe(2)
		expect(html).toContain('Veličina')
		expect(html).toContain('Plocha')
	})

	test('the system look divides rows with one line and draws no cell outlines', () => {
		const html = renderToStaticMarkup(<RichTextView value={tableDocument} />)
		expect(html).toContain('font-bold')
		expect(html).toContain('[&amp;_tr+tr&gt;*]:border-t')
		expect(html).toContain('[&amp;_tr+tr&gt;*]:border-npi-gray-200')
		// No frame, no vertical lines and no zebra tint: the dividers are the only lines.
		expect(html).not.toMatch(/[" ]border[" ]/)
		expect(html).not.toMatch(/[" ]border-[lrxy][ "-]/)
		expect(html).not.toContain('odd:')
	})

	test('a table without tone or alignment is the white one at the start of the column', () => {
		const html = renderToStaticMarkup(<RichTextView value={tableDocument} />)
		expect(html).not.toContain('bg-npi-gray-200/30')
		expect(html).not.toContain('mx-auto')
		expect(html).toContain('[&amp;_tr&gt;*]:py-npi-4')
	})

	test('the grey tone paints a panel and the centre alignment centres the table', () => {
		const [table] = tableDocument.children
		const html = renderToStaticMarkup(<RichTextView value={{ children: [{ ...table, tone: 'grey', align: 'center' }] }} />)
		expect(html).toContain('bg-npi-gray-200/30')
		expect(html).toContain('rounded-npi-xs')
		expect(html).toContain('mx-auto')
		expect(html).toContain('[&amp;_tr&gt;*]:py-npi-6')
	})

	test('an unknown tone or alignment falls back to the defaults', () => {
		const [table] = tableDocument.children
		const html = renderToStaticMarkup(<RichTextView value={{ children: [{ ...table, tone: 'red', align: 'end' }] }} />)
		expect(html).not.toContain('bg-npi-gray-200/30')
		expect(html).not.toContain('mx-auto')
	})

	test('wide tables scroll inside their own wrapper (page never scrolls horizontally)', () => {
		const html = renderToStaticMarkup(<RichTextView value={tableDocument} />)
		expect(html).toContain('overflow-x-auto')
	})

	test('superscript and subscript marks render as <sup>/<sub>, composable with bold', () => {
		const doc = {
			children: [
				{
					type: 'paragraph',
					children: [
						{ text: 'H' },
						{ text: '2', subscript: true },
						{ text: 'O a m' },
						{ text: '2', superscript: true, isBold: true },
					],
				},
			],
		}
		const html = renderToStaticMarkup(<RichTextView value={doc} />)
		expect(html).toContain('<sub>2</sub>')
		expect(html).toContain('<sup><strong>2</strong></sup>')
	})
})

// Editor-authored shape: inline cell text, a header row (`headerScope: 'table'`), a header
// column cell (`headerScope: 'row'`) and column alignment (`justify`).
const editorTableDocument = {
	children: [
		{
			type: 'table',
			children: [
				{
					type: 'tableRow',
					headerScope: 'table',
					children: [
						{ type: 'tableCell', children: [{ text: 'Veličina' }] },
						{ type: 'tableCell', justify: 'center', children: [{ text: 'Jednotka' }] },
					],
				},
				{
					type: 'tableRow',
					children: [
						{ type: 'tableCell', headerScope: 'row', children: [{ text: 'Obsah vody' }] },
						{ type: 'tableCell', justify: 'center', children: [{ text: 'm' }, { text: '2', superscript: true }] },
					],
				},
			],
		},
	],
}

describe('RichTextView editor-authored table', () => {
	test('header row and header column render as <th>, alignment as a text class, inline text as-is', () => {
		const html = renderToStaticMarkup(<RichTextView value={editorTableDocument} />)
		expect(html.match(/<th/g)?.length).toBe(3)
		expect(html.match(/<td/g)?.length).toBe(1)
		expect(html.match(/scope="col"/g)?.length).toBe(2)
		expect(html.match(/scope="row"/g)?.length).toBe(1)
		expect(html.match(/text-center/g)?.length).toBe(2)
		expect(html).toContain('m<sup>2</sup>')
		// A non-breaking space survives as the character itself.
		expect(html).toContain('Obsah vody')
	})
})

// A button or card whose destination was picked in the editor carries it on a reference row; the
// node's own url/href is the authoring-time snapshot. The row wins when the renderer resolved it.
const linkedBlocksDocument = {
	children: [
		{ type: 'button', children: [{ text: '' }], label: 'Přihlásit', url: 'https://snapshot.example/', referenceId: 'ref-button' },
		{ type: 'button', children: [{ text: '' }], label: 'Bez řádku', url: 'https://legacy.example/' },
		{ type: 'card', children: [{ text: '' }], title: 'Karta', href: 'https://card-snapshot.example/', referenceId: 'ref-card' },
	],
}

describe('RichTextView block destinations', () => {
	test('a resolved reference row wins over the node snapshot; a rowless block keeps its url', () => {
		const html = renderToStaticMarkup(
			<RichTextView value={linkedBlocksDocument} references={{ 'ref-button': { href: '/o-nas' }, 'ref-card': { href: '/kurzy', url: 'https://img.example/a.jpg', alt: 'A' } }} />,
		)
		expect(html).toContain('href="/o-nas"')
		expect(html).not.toContain('https://snapshot.example/')
		expect(html).toContain('href="https://legacy.example/"')
		expect(html).toContain('href="/kurzy"')
		expect(html).not.toContain('https://card-snapshot.example/')
	})

	test('a row that resolved to no href falls back to the snapshot', () => {
		const html = renderToStaticMarkup(<RichTextView value={linkedBlocksDocument} references={{ 'ref-button': {}, 'ref-card': {} }} />)
		expect(html).toContain('href="https://snapshot.example/"')
		expect(html).toContain('href="https://card-snapshot.example/"')
	})
})

// A card's button and a download block resolve through the reference row too.
const referencedExtrasDocument = {
	children: [
		{ type: 'card', children: [{ text: '' }], title: 'Karta', ctaLabel: 'Více', ctaUrl: 'https://cta-snapshot.example/', referenceId: 'ref-card' },
		{ type: 'download', children: [{ text: '' }], label: 'Stáhnout', variants: [{ url: 'https://typed.example/a.pdf', format: 'PDF' }], referenceId: 'ref-download' },
	],
}

describe('RichTextView card button and download references', () => {
	test('ctaHref and library variants win over the node; without them the node stays', () => {
		const resolved = renderToStaticMarkup(
			<RichTextView
				value={referencedExtrasDocument}
				references={{ 'ref-card': { ctaHref: '/kurzy' }, 'ref-download': { downloadVariants: [{ url: 'https://files.example/m.pdf', fileName: 'm.pdf', fileType: 'application/pdf' }] } }}
			/>,
		)
		expect(resolved).toContain('href="/kurzy"')
		expect(resolved).not.toContain('https://cta-snapshot.example/')
		expect(resolved).toContain('https://files.example/m.pdf')
		expect(resolved).not.toContain('https://typed.example/a.pdf')

		const fallback = renderToStaticMarkup(<RichTextView value={referencedExtrasDocument} references={{ 'ref-card': {}, 'ref-download': {} }} />)
		expect(fallback).toContain('href="https://cta-snapshot.example/"')
		expect(fallback).toContain('https://typed.example/a.pdf')
	})
})

// A link to a library file (`fileAnchor`) resolves through its row's file, not the node's snapshot.
const fileAnchorDocument = {
	children: [
		{ type: 'paragraph', children: [{ text: 'Viz ' }, { type: 'fileAnchor', href: 'https://snapshot.example/old.pdf', referenceId: 'ref-file', children: [{ text: 'metodika' }] }] },
	],
}

describe('RichTextView file links', () => {
	test("link to the file's first format in a new tab", () => {
		const html = renderToStaticMarkup(
			<RichTextView
				value={fileAnchorDocument}
				references={{
					'ref-file': {
						downloadVariants: [
							{ url: 'https://files.example/metodika.pdf', fileName: 'metodika.pdf', fileType: 'application/pdf' },
							{ url: 'https://files.example/metodika.docx', fileName: 'metodika.docx', fileType: null },
						],
					},
				}}
			/>,
		)
		expect(html).toContain('href="https://files.example/metodika.pdf"')
		expect(html).toContain('target="_blank"')
		expect(html).toContain('rel="noopener noreferrer"')
		expect(html).not.toContain('metodika.docx')
		expect(html).not.toContain('snapshot.example')
	})

	test('a deleted file falls back to the snapshot href', () => {
		const html = renderToStaticMarkup(<RichTextView value={fileAnchorDocument} references={{ 'ref-file': {} }} />)
		expect(html).toContain('href="https://snapshot.example/old.pdf"')
		expect(html).toContain('target="_blank"')
	})

	test('with neither a file nor a snapshot the text stays plain', () => {
		const document = { children: [{ type: 'paragraph', children: [{ type: 'fileAnchor', href: '', referenceId: 'ref-file', children: [{ text: 'metodika' }] }] }] }
		const html = renderToStaticMarkup(<RichTextView value={document} references={{}} />)
		expect(html).toContain('metodika')
		expect(html).not.toContain('<a')
	})
})

describe('RichTextView kotvy', () => {
	const body = (identifier: unknown) => ({
		children: [{ type: 'paragraph', children: [{ text: 'Viz ' }, { type: 'scrollTarget', identifier, children: [{ text: 'ceník' }] }, { text: '.' }] }],
	})

	test('a kotva wraps its words in a span whose id is the normalized name, with no look of its own', () => {
		const html = renderToStaticMarkup(<RichTextView value={body('Ceny a slevy')} />)
		expect(html).toContain('<p class="my-npi-4 leading-relaxed">Viz <span id="ceny-a-slevy">ceník</span>.</p>')
	})

	test('a kotva with no usable name leaves its words as plain text', () => {
		expect(renderToStaticMarkup(<RichTextView value={body(' # ')} />)).toContain('Viz ceník.</p>')
		expect(renderToStaticMarkup(<RichTextView value={body(null)} />)).toContain('Viz ceník.</p>')
	})
})

describe('RichTextView media caption alignment', () => {
	const mediaDocument = (captionAlign?: string) => ({
		children: [{ type: 'media', videoUrl: '', caption: 'Autor díla: Jana Nováková', aspect: '16:9', fit: 'cover', captionAlign, children: [{ text: '' }] }],
	})
	const figcaptionClass = (html: string) => html.match(/<figcaption([^>]*)>/)?.[1] ?? null

	test('centres only the caption when the block asks for it', () => {
		const html = renderToStaticMarkup(<RichTextView value={mediaDocument('center')} />)
		expect(figcaptionClass(html)).toContain('text-center')
		// The figure keeps its start alignment: the media does not move with the caption.
		expect(html).toContain('<figure class="flex flex-col items-start')
	})

	test('keeps the caption left-aligned by default and for an unknown value', () => {
		for (const align of [undefined, 'start', 'right']) {
			const html = renderToStaticMarkup(<RichTextView value={mediaDocument(align)} />)
			expect(figcaptionClass(html)).not.toContain('text-center')
		}
	})
})

describe('RichTextView media image alignment', () => {
	const mediaDocument = (aspect: string, align?: string) => ({
		children: [{ type: 'media', referenceId: 'img', videoUrl: '', caption: '', aspect, fit: 'cover', align, children: [{ text: '' }] }],
	})
	const references = { img: { url: 'https://files.test/obrazek.png', alt: 'Obrázek' } }
	const imageClasses = (html: string) => (html.match(/<img[^>]*class="([^"]*)"/)?.[1] ?? '').split(/\s+/)

	test('centres an auto-aspect image at its natural width when the block asks for it', () => {
		const classes = imageClasses(renderToStaticMarkup(<RichTextView value={mediaDocument('auto', 'center')} references={references} />))
		expect(classes).toContain('mx-auto')
		expect(classes).toContain('max-w-full')
		expect(classes).not.toContain('w-full')
	})

	test('keeps an auto-aspect image filling the column by default and for an unknown value', () => {
		for (const align of [undefined, 'start', 'right']) {
			const classes = imageClasses(renderToStaticMarkup(<RichTextView value={mediaDocument('auto', align)} references={references} />))
			expect(classes).toContain('w-full')
			expect(classes).not.toContain('mx-auto')
		}
	})

	test('leaves a framed image spanning the column even when centred', () => {
		const html = renderToStaticMarkup(<RichTextView value={mediaDocument('16:9', 'center')} references={references} />)
		expect(html).toContain('aspect-[16/9]')
		expect(html).not.toContain('mx-auto')
	})
})
