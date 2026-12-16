// The infobox of the New England Patriots page on 2019-09-01, 2024-09-01 and 2026-12-01, as rendered HTML
// (static/snapshots/<day>/New_England_Patriots.html) and as wikitext from the saved Wikipedia API
// (static/snapshots/<day>/api/). Wikipedia, CC BY-SA 4.0.

import { cellText, findTeamInfobox, infoboxRows, teamUrl } from '#lib/etl/extract/team.ts';

export const TEAM = 'New England Patriots';
export const URL = teamUrl(TEAM);
export const DAYS = ['2019-09-01', '2024-09-01', '2026-12-01'] as const;
export type Day = (typeof DAYS)[number];

/** The request the lesson and the Python snippet send for one team. */
export const apiParams = (title: string) => ({
	action: 'query',
	prop: 'revisions',
	titles: title,
	rvprop: 'content',
	rvslots: 'main',
	format: 'json',
	formatversion: '2'
});

/** The 32 team pages on a day (two teams had other names in 2019). */
const TEAMS = [
	'Arizona Cardinals',
	'Atlanta Falcons',
	'Baltimore Ravens',
	'Buffalo Bills',
	'Carolina Panthers',
	'Chicago Bears',
	'Cincinnati Bengals',
	'Cleveland Browns',
	'Dallas Cowboys',
	'Denver Broncos',
	'Detroit Lions',
	'Green Bay Packers',
	'Houston Texans',
	'Indianapolis Colts',
	'Jacksonville Jaguars',
	'Kansas City Chiefs',
	'Los Angeles Chargers',
	'Los Angeles Rams',
	'Miami Dolphins',
	'Minnesota Vikings',
	'New England Patriots',
	'New Orleans Saints',
	'New York Giants',
	'New York Jets',
	'Philadelphia Eagles',
	'Pittsburgh Steelers',
	'San Francisco 49ers',
	'Seattle Seahawks',
	'Tampa Bay Buccaneers',
	'Tennessee Titans'
];
export function teamTitles(day: Day): string[] {
	const [raiders, washington] =
		day === '2019-09-01'
			? ['Oakland Raiders', 'Washington Redskins']
			: ['Las Vegas Raiders', 'Washington Commanders'];
	return [...TEAMS, raiders, washington];
}

// ---------------------------------------------------------------------------------------------------
// The API side: a small wikitext parser

/** The template the page starts with, e.g. `Infobox NFL team`. */
export function templateName(wikitext: string): string | null {
	const m = /^\s*\{\{\s*([^|{}\n]+?)\s*(?:\||\n|$)/.exec(wikitext);
	return m ? m[1] : null;
}

/** The named parameters of the first template: `[name, rawValue][]`, split at top-level `|` only. */
export function templateParams(wikitext: string): [string, string][] {
	const start = wikitext.indexOf('{{');
	if (start < 0) return [];
	const parts: string[] = [];
	let depth = 0; // {{ }} and [[ ]] together
	let cur = '';
	let i = start;
	for (; i < wikitext.length; i++) {
		const two = wikitext.slice(i, i + 2);
		if (two === '{{' || two === '[[') {
			depth++;
			if (depth > 1) cur += two;
			i++;
		} else if (two === '}}' || two === ']]') {
			depth--;
			if (depth === 0) break;
			cur += two;
			i++;
		} else if (wikitext[i] === '|' && depth === 1) {
			parts.push(cur);
			cur = '';
		} else cur += wikitext[i];
	}
	parts.push(cur);
	const out: [string, string][] = [];
	for (const part of parts.slice(1)) {
		const eq = part.indexOf('=');
		if (eq < 0) continue; // a positional parameter
		out.push([part.slice(0, eq).trim(), part.slice(eq + 1).trim()]);
	}
	return out;
}

/** Raw wikitext → plain text: no comments, footnotes or templates, links reduced to their label. */
export function cleanWikitext(raw: string): string {
	let s = raw
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<ref\b[^>]*\/>/g, '')
		.replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/g, '');
	for (let prev = ''; prev !== s;) {
		prev = s;
		s = s.replace(/\{\{[^{}]*\}\}/g, ''); // innermost first, so nested templates go too
	}
	s = s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1');
	s = s.replace(/<br\s*\/?>/gi, ' ').replace(/'{2,}/g, '');
	return s.replace(/\s+/g, ' ').trim();
}

/** The wikitext of every page in a `prop=revisions` answer (pages that are missing are left out). */
export function wikitextsOf(response: Record<string, unknown>): string[] {
	const query = response.query as { pages?: Record<string, any>[] } | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
	return (query?.pages ?? [])
		.map((p) => p?.revisions?.[0]?.slots?.main?.content as string | undefined)
		.filter((w): w is string => typeof w === 'string');
}

/** The wikitext of the first page of an answer, or null. */
export const wikitextOf = (response: Record<string, unknown>): string | null =>
	wikitextsOf(response)[0] ?? null;

// ---------------------------------------------------------------------------------------------------
// The comparison

/** The fields the lesson compares: what the page calls them (label) and what the template calls them. */
export const FIELDS = [
	{ id: 'owner', param: 'owner', labels: ['Owner(s)', 'Owners'] },
	{ id: 'colors', param: 'colors', labels: ['Team colors', 'Colors'] },
	{ id: 'head_coach', param: 'coach', labels: ['Head coach'] },
	{ id: 'general_manager', param: 'general manager', labels: ['General manager'] },
	{ id: 'mascot', param: 'mascot', labels: ['Mascot'] }
] as const;
export type FieldId = (typeof FIELDS)[number]['id'];

export interface HtmlRow {
	label: string;
	value: string;
}

/** The label/value rows of the rendered infobox (the `'text'` finder also works on 2019). */
export function htmlRows(doc: Document): HtmlRow[] {
	const box = findTeamInfobox(doc, 'text');
	if (!box) return [];
	return infoboxRows(box).map(([label, td]) => ({ label, value: cellText(td) }));
}

export interface PageView {
	/** Rows of the rendered infobox. */
	rows: HtmlRow[];
	template: string | null;
	params: [string, string][];
}

export function pageView(doc: Document | null, wikitext: string | null): PageView {
	return {
		rows: doc ? htmlRows(doc) : [],
		template: wikitext ? templateName(wikitext) : null,
		params: wikitext ? templateParams(wikitext) : []
	};
}

export interface FieldRow {
	id: FieldId;
	label: string | null;
	htmlValue: string | null;
	param: string;
	raw: string | null;
	cleaned: string | null;
}

/** One row per compared field: its label and value on the HTML side, its parameter and value on the API side. */
export function fieldRows(view: PageView): FieldRow[] {
	return FIELDS.map((f) => {
		const row = view.rows.find((r) => (f.labels as readonly string[]).includes(r.label));
		const param = view.params.find(([name]) => name === f.param);
		return {
			id: f.id,
			label: row?.label ?? null,
			htmlValue: row?.value ?? null,
			param: f.param,
			raw: param?.[1] ?? null,
			cleaned: param ? cleanWikitext(param[1]) : null
		};
	});
}

export interface Changes {
	/** Fields whose label differs from the previous day's. */
	labels: FieldId[];
	/** Fields whose parameter exists on the previous day but not now (a renamed parameter). */
	params: FieldId[];
	templateChanged: boolean;
}

/** What changed against the previous day (nothing for the first day). */
export function changes(prev: PageView | null, now: PageView): Changes {
	if (!prev) return { labels: [], params: [], templateChanged: false };
	const a = fieldRows(prev);
	const b = fieldRows(now);
	return {
		labels: b.filter((r, i) => r.label !== a[i].label).map((r) => r.id),
		params: b.filter((r, i) => a[i].raw !== null && r.raw === null).map((r) => r.id),
		templateChanged: prev.template !== now.template
	};
}

export interface Summary {
	pages: number;
	templates: Record<string, number>;
	/** How many pages have each parameter. */
	has: Record<'owner' | 'coach' | 'colors' | 'city' | 'stadium', number>;
}

/** The 32 team pages of a day, counted: template names and which parameters exist. */
export function summarize(wikitexts: string[]): Summary {
	const templates: Record<string, number> = {};
	const has = { owner: 0, coach: 0, colors: 0, city: 0, stadium: 0 };
	for (const w of wikitexts) {
		const name = templateName(w) ?? '(none)';
		templates[name] = (templates[name] ?? 0) + 1;
		const names = new Set(templateParams(w).map(([n]) => n));
		for (const key of Object.keys(has) as (keyof typeof has)[]) if (names.has(key)) has[key]++;
	}
	return { pages: wikitexts.length, templates, has };
}

/** Shortens long text for display. */
export function truncate(text: string, max = 60): string {
	return text.length <= max ? text : text.slice(0, max - 1).trimEnd() + '…';
}

/** True when the notebook's class-based finder (`infobox-header`) finds the infobox on this page. */
export const classFinderFinds = (doc: Document): boolean => findTeamInfobox(doc, 'class') !== null;
