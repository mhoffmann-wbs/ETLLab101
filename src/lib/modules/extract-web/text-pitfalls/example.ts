// The "Super Bowl championships" row of the New England Patriots infobox as it was on 2026-12-01, from
// static/snapshots/2026-12-01/New_England_Patriots.html. Wikipedia, CC BY-SA 4.0.

import { pyStrip } from '#lib/etl/html/dom.ts';

export const DAY = '2026-12-01';
export const URL = 'https://en.wikipedia.org/wiki/New_England_Patriots';

/** The separators the lesson offers: the notebook's first version, the fix, and one that shows the joins. */
export const SEPARATORS = { glued: '', space: ' ', bar: ' | ' } as const;
export type SeparatorKey = keyof typeof SEPARATORS;

/** The list item of the infobox that holds "Super Bowl championships". */
export function superBowlItem(doc: Document): Element | null {
	const infobox = doc.querySelector('table.infobox');
	if (!infobox) return null;
	return (
		[...infobox.querySelectorAll('li')].find((li) =>
			(li.textContent ?? '').includes('Super Bowl championships')
		) ?? null
	);
}

export interface Piece {
	/** Position among all text pieces, in document order. */
	index: number;
	/** The text node as it is in the HTML (may contain &nbsp; or line breaks). */
	raw: string;
	/** After Python's strip(). */
	text: string;
	/** The tag the text sits in: a, b, li, span … */
	tag: string;
	/** False when nothing is left after strip(): get_text drops it. */
	kept: boolean;
}

/** One item of the readable source view: a tag or a text piece. */
export type Token =
	{ kind: 'open' | 'close' | 'void'; tag: string } | { kind: 'text'; piece: Piece };

/** The element's markup as tags and text pieces, in document order. */
export function sourceTokens(root: Element): Token[] {
	const tokens: Token[] = [{ kind: 'open', tag: root.localName }];
	let index = 0;
	const walk = (el: Element) => {
		for (const child of el.childNodes) {
			if (child.nodeType === 3) {
				const raw = child.nodeValue ?? '';
				const text = pyStrip(raw);
				tokens.push({
					kind: 'text',
					piece: { index: index++, raw, text, tag: el.localName, kept: text !== '' }
				});
			} else if (child.nodeType === 1) {
				const c = child as Element;
				if (c.childNodes.length === 0) {
					tokens.push({ kind: 'void', tag: c.localName });
				} else {
					tokens.push({ kind: 'open', tag: c.localName });
					walk(c);
					tokens.push({ kind: 'close', tag: c.localName });
				}
			}
		}
	};
	walk(root);
	tokens.push({ kind: 'close', tag: root.localName });
	return tokens;
}

/** The text pieces of the element in document order (the same ones bs4's get_text walks). */
export function textPieces(root: Element): Piece[] {
	return sourceTokens(root).flatMap((t) => (t.kind === 'text' ? [t.piece] : []));
}

/** `get_text(separator, strip=True)`: the kept pieces, stripped, joined. */
export function join(pieces: Piece[], separator: string): string {
	return pieces
		.filter((p) => p.kept)
		.map((p) => p.text)
		.join(separator);
}

export interface Read {
	/** The number the regex reads, or null for no match. */
	value: number | null;
	/** Where the regex match starts and ends in the text, and where its digits start. */
	start: number;
	end: number;
	digits: number;
}

/** The notebook's regex for the Super Bowl count: `Super Bowl championships\s*:\s*(\d+)`. */
export function readCount(text: string): Read {
	const m = /Super Bowl championships\s*:\s*(\d+)/.exec(text);
	if (!m) return { value: null, start: 0, end: 0, digits: 0 };
	const end = m.index + m[0].length;
	return { value: Number(m[1]), start: m.index, end, digits: end - m[1].length };
}

export interface Segment {
	text: string;
	kind: 'plain' | 'match' | 'digits';
}

/** The text cut into plain / matched / digits parts, for highlighting. */
export function segments(text: string, read: Read): Segment[] {
	if (read.value === null) return [{ text, kind: 'plain' }];
	return [
		{ text: text.slice(0, read.start), kind: 'plain' as const },
		{ text: text.slice(read.start, read.digits), kind: 'match' as const },
		{ text: text.slice(read.digits, read.end), kind: 'digits' as const },
		{ text: text.slice(read.end), kind: 'plain' as const }
	].filter((s) => s.text !== '');
}

/** The count on the real page (6 Super Bowls: 2001, 2003, 2004, 2014, 2016, 2018). */
export const CORRECT = 6;

/** The kept pieces the regex's digits come from: one piece when it is right, two when they fuse. */
export function piecesRead(pieces: Piece[], separator: string, read: Read): Piece[] {
	if (read.value === null) return [];
	let pos = 0;
	const out: Piece[] = [];
	for (const p of pieces.filter((q) => q.kept)) {
		const end = pos + p.text.length;
		if (end > read.digits && pos < read.end) out.push(p);
		pos = end + separator.length;
	}
	return out;
}
