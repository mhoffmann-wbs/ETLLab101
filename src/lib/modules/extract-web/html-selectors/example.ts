// Three ways to find the NFL teams table on the five snapshots of
// https://en.wikipedia.org/wiki/National_Football_League (static/snapshots/<day>/National_Football_League.html,
// each trimmed to the teams table). Wikipedia, CC BY-SA 4.0.

import { bsString, findAll, findParent, getText, pyStrip } from '#lib/etl/html/dom.ts';

export const DAYS = ['2019-09-01', '2020-09-15', '2022-09-01', '2024-09-01', '2026-12-01'];

export type SelectorId = 'notebook' | 'widened' | 'headers';
export const SELECTORS: SelectorId[] = ['notebook', 'widened', 'headers'];

export type Finder = (doc: Document) => Element | null;

/** `soup.find('caption', string=re.compile(pattern, re.I))`, then `find_parent('table')`. */
function byCaption(pattern: RegExp): Finder {
	return (doc) => {
		const caption = findAll(doc, 'caption').find((c) => {
			const s = bsString(c);
			return s !== null && pattern.test(s);
		});
		return caption ? findParent(caption, 'table') : null;
	};
}

/** The header texts of a table's first row: footnote markers like "[57]" removed, lowercase. */
export function headerNames(table: Element): string[] {
	const first = table.querySelector('tr');
	if (!first) return [];
	return [...first.querySelectorAll('th')].map((th) =>
		pyStrip(getText(th).replace(/\[.*?\]/g, '')).toLowerCase()
	);
}

/** True when the header row has "division" and "team" or "club". */
export const isTeamsHeader = (names: string[]) =>
	names.includes('division') && (names.includes('team') || names.includes('club'));

/** The first table whose header row has Division and Team/Club. */
const byHeaders: Finder = (doc) =>
	findAll(doc, 'table').find((t) => isTeamsHeader(headerNames(t))) ?? null;

export const FINDERS: Record<SelectorId, Finder> = {
	// The notebook: only the 2026 caption says "teams" (2024 says "clubs").
	notebook: byCaption(/National Football League teams/i),
	// A wider regex: "teams" or "clubs" anywhere in the caption.
	widened: byCaption(/teams|clubs/i),
	headers: byHeaders
};

/** What the page looks like at the teams table, whichever selector finds it. */
export interface TableSource {
	/** The opening tag, e.g. `<table class="wikitable sortable">`. */
	openTag: string;
	/** Caption text, or null when the table has no `<caption>`. */
	caption: string | null;
	/** The header texts as the page shows them (with footnote markers) and cleaned. */
	headers: { raw: string; name: string }[];
}

export function describeTable(table: Element): TableSource {
	const cls = table.getAttribute('class');
	const caption = table.querySelector('caption');
	return {
		openTag: cls ? `<table class="${cls}">` : '<table>',
		caption: caption ? getText(caption) : null,
		headers: [...(table.querySelector('tr')?.querySelectorAll('th') ?? [])].map((th) => ({
			raw: getText(th),
			name: pyStrip(getText(th).replace(/\[.*?\]/g, '')).toLowerCase()
		}))
	};
}

/** The teams table of a page, whichever way it is found: what the source view shows. */
export const teamsTableOf = (doc: Document): Element | null => byHeaders(doc);

export type Outcome =
	| { kind: 'caption-match'; caption: string }
	| { kind: 'caption-miss'; caption: string }
	| { kind: 'no-caption' }
	| { kind: 'headers-match' }
	| { kind: 'headers-miss' };

/** Why the selector did or did not find the table on this page. */
export function outcome(selector: SelectorId, doc: Document): Outcome {
	const found = FINDERS[selector](doc);
	if (selector === 'headers') return { kind: found ? 'headers-match' : 'headers-miss' };
	const table = teamsTableOf(doc);
	const caption = table ? describeTable(table).caption : null;
	if (caption === null) return { kind: 'no-caption' };
	return { kind: found ? 'caption-match' : 'caption-miss', caption };
}
