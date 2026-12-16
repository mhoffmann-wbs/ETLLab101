// BeautifulSoup's semantics on the standard DOM, so the TS extractors behave like the notebook's.
// Works with the browser's DOMParser and with jsdom in tests (both parse HTML the same way).

/** Parses a whole HTML page. Injected: DOMParser in the browser, jsdom in tests. */
export type ParseHtml = (html: string) => Document;

/** The characters Python's str.strip() and re's \s treat as whitespace (JS \s adds U+FEFF). */
const WS =
	'\\t\\n\\x0b\\x0c\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const LEADING = new RegExp(`^[${WS}]+`);
const TRAILING = new RegExp(`[${WS}]+$`);
const RUNS = new RegExp(`[${WS}]+`, 'g');

/** Python's s.strip(). */
export function pyStrip(s: string): string {
	return s.replace(LEADING, '').replace(TRAILING, '');
}

/** Python's re.sub(r'\s+', ' ', s). */
export function squash(s: string): string {
	return s.replace(RUNS, ' ');
}

/** Python's s.strip(chars) for a given set of characters. */
export function stripChars(s: string, chars: string): string {
	let start = 0;
	let end = s.length;
	while (start < end && chars.includes(s[start])) start++;
	while (end > start && chars.includes(s[end - 1])) end--;
	return s.slice(start, end);
}

const TEXT = 3;
const CDATA = 4;

function strings(node: Node, out: string[]): void {
	for (const child of node.childNodes) {
		if (child.nodeType === TEXT || child.nodeType === CDATA) out.push(child.nodeValue ?? '');
		else if (child.nodeType === 1) strings(child, out);
	}
}

/**
 * bs4's `get_text(separator, strip=True)`: every text piece stripped, empty ones dropped, joined
 * with `separator`. With '' the pieces are glued: "6" + "(2001…" → "6(2001…".
 */
export function getText(node: Node, separator = ''): string {
	const out: string[] = [];
	strings(node, out);
	return out
		.map(pyStrip)
		.filter((s) => s !== '')
		.join(separator);
}

/**
 * bs4's `.string`: the text of a node whose only child is text (or whose only child has such a
 * `.string`), else null. `find(..., string='Personnel')` compares this, so it is exact: extra
 * markup or whitespace around the word makes it miss.
 */
export function bsString(node: Node): string | null {
	if (node.childNodes.length !== 1) return null;
	const child = node.childNodes[0];
	if (child.nodeType === TEXT || child.nodeType === CDATA || child.nodeType === 8) {
		return child.nodeValue ?? '';
	}
	return child.nodeType === 1 ? bsString(child) : null;
}

/** bs4's `class_=name` match: any one class, or the whole class attribute. */
export function hasClass(el: Element, name: string): boolean {
	const classes = (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
	return classes.includes(name) || classes.join(' ') === name;
}

/** bs4's `find_all(tag)`: descendants in document order. */
export function findAll(root: ParentNode, selector: string): Element[] {
	return [...root.querySelectorAll(selector)];
}

/** bs4's `find_parent(tag)`: the nearest ancestor (not the element itself). */
export function findParent(el: Element, tag: string): Element | null {
	return el.parentElement?.closest(tag) ?? null;
}

/** bs4's `find_next_sibling(tag)`. */
export function nextSibling(el: Element, tag: string): Element | null {
	for (let s = el.nextElementSibling; s; s = s.nextElementSibling) {
		if (s.localName === tag) return s;
	}
	return null;
}

/** bs4's `int(cell.get(attr, 1))`. */
export function span(cell: Element, attr: 'rowspan' | 'colspan'): number {
	const value = cell.getAttribute(attr);
	if (value === null) return 1;
	const n = Number.parseInt(value, 10);
	return Number.isNaN(n) ? 1 : n;
}
