// The MediaWiki Action API (https://en.wikipedia.org/w/api.php) as it answered for the snapshots: real
// responses saved by scripts/snapshot_api.py, served for the two requests chapter 2 uses. The Python
// shim (python/requestsShim.ts) answers the same way; wikiApi.test.ts checks that both agree.
//
//   action=query&prop=revisions&titles=A|B&rvprop=…content…&rvslots=main&format=json&formatversion=2
//     → that day's revision of each page (wikitext trimmed to the infobox), pages sorted by pageid,
//       `normalized` for titles written with underscores, `missing` for unknown titles.
//   action=query&list=categorymembers&cmtitle=Category:NFL teams&cmlimit=10|500[&cmcontinue=…]
//     → the saved page of the chain, verbatim (with its `continue` block).
//
// Anything else gets an API-style error that says what is supported, never made-up data.

export const API_URL = 'https://en.wikipedia.org/w/api.php';

export interface ApiIndex {
	source: string;
	captured: string;
	/** day → page title (as the snapshot day used it) → file under static/snapshots/ */
	revisions: Record<string, Record<string, string>>;
	categorymembers: {
		cmtitle: string;
		chains: Record<string, { cmcontinue: string | null; file: string }[]>;
	};
}

/** Loads a file under static/snapshots/ as parsed JSON. */
export type LoadJson = (file: string) => Promise<unknown>;

type Params = Record<string, string>;
type Json = Record<string, unknown>;

export function unsupported(info: string): Json {
	return {
		error: {
			code: 'etllab101-unsupported',
			info: `${info} The saved API answers action=query with prop=revisions (titles, rvprop with content, rvslots=main) or list=categorymembers (cmtitle=Category:NFL teams, cmlimit 10 or 500), format=json, formatversion=2.`
		}
	};
}

/** The query parameters of a URL plus `params` (as requests merges them). */
export function apiParams(url: string, params: Params = {}): Params {
	const out: Params = {};
	const query = url.split('?')[1];
	if (query) for (const [k, v] of new URLSearchParams(query)) out[k] = v;
	return { ...out, ...params };
}

async function revisionsResponse(
	index: ApiIndex,
	load: LoadJson,
	day: string,
	p: Params
): Promise<Json> {
	if (!(p.rvprop ?? '').split('|').includes('content') || p.rvslots !== 'main') {
		return unsupported('This request needs rvprop=…|content and rvslots=main.');
	}
	const titles = (p.titles ?? '').split('|').filter(Boolean);
	if (titles.length === 0) return unsupported('No titles given.');
	if (titles.length > 50) return unsupported('At most 50 titles per request.');
	const days = Object.keys(index.revisions).sort();
	const files = index.revisions[day] ?? index.revisions[days.at(-1)!];

	const normalized: Json[] = [];
	const pages: Json[] = [];
	for (const raw of titles) {
		const title = raw.replaceAll('_', ' ');
		if (title !== raw) normalized.push({ fromencoded: false, from: raw, to: title });
		const file = files[title];
		if (!file) {
			pages.push({ ns: 0, title, missing: true });
			continue;
		}
		const page = structuredClone(await load(file)) as Json;
		// The saved object has today's title (pages get moved); on that day it was this one.
		pages.push({ ...page, title });
	}
	const id = (page: Json) => (typeof page.pageid === 'number' ? page.pageid : Infinity);
	pages.sort((a, b) => id(a) - id(b));
	const query: Json = normalized.length ? { normalized, pages } : { pages };
	return { batchcomplete: true, query };
}

async function categoryResponse(index: ApiIndex, load: LoadJson, p: Params): Promise<Json> {
	const { cmtitle, chains } = index.categorymembers;
	if ((p.cmtitle ?? '').replaceAll('_', ' ') !== cmtitle) {
		return unsupported(`Only ${cmtitle} is saved.`);
	}
	const chain = chains[p.cmlimit ?? '10'];
	if (!chain) return unsupported('cmlimit must be 10 or 500.');
	const page = chain.find((c) => c.cmcontinue === (p.cmcontinue ?? null));
	if (!page) return unsupported('Unknown cmcontinue value: pass the one from the previous answer.');
	return structuredClone(await load(page.file)) as Json;
}

const COMMON = ['action', 'format', 'formatversion'];
const ALLOWED = {
	revisions: [...COMMON, 'prop', 'titles', 'rvprop', 'rvslots'],
	categorymembers: [...COMMON, 'list', 'cmtitle', 'cmlimit', 'cmcontinue', 'continue']
};

/** A parameter the saved answers don't reflect (a filter, a limit …) would make them wrong. */
function unknownParam(params: Params, allowed: string[]): Json | null {
	const extra = Object.keys(params).filter((k) => !allowed.includes(k));
	return extra.length ? unsupported(`Not saved with: ${extra.join(', ')}.`) : null;
}

/** The JSON the saved API gives for these parameters on a snapshot day. */
export async function apiResponse(
	index: ApiIndex,
	load: LoadJson,
	day: string,
	params: Params
): Promise<Json> {
	if (params.format !== 'json' || params.formatversion !== '2') {
		return unsupported('Use format=json and formatversion=2.');
	}
	if (params.action !== 'query') return unsupported('Only action=query is saved.');
	if (params.prop === 'revisions' && !params.list) {
		return unknownParam(params, ALLOWED.revisions) ?? revisionsResponse(index, load, day, params);
	}
	if (params.list === 'categorymembers' && !params.prop) {
		return unknownParam(params, ALLOWED.categorymembers) ?? categoryResponse(index, load, params);
	}
	return unsupported('Only prop=revisions or list=categorymembers is saved.');
}
