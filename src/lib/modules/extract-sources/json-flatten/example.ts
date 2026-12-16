// The Wikipedia API answer for the four AFC East team pages on 2026-12-01 (prop=revisions, content of the
// main slot), saved from the real API by scripts/snapshot_api.py. Wikipedia, CC BY-SA 4.0.
// `flatten` mimics pd.json_normalize for the cases the lesson shows: record_path, meta and sep='.'.

export const DAY = '2026-12-01';
export const API_PARAMS = {
	action: 'query',
	prop: 'revisions',
	titles: 'Buffalo Bills|Miami Dolphins|New England Patriots|New York Jets',
	rvprop: 'ids|timestamp|content',
	rvslots: 'main',
	format: 'json',
	formatversion: '2'
};

export type RowPer = 'answer' | 'page' | 'revision';
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type Cell = Json;
export type Row = Record<string, Cell>;

export interface Flat {
	/** Column names in pandas order (meta columns last). */
	columns: string[];
	rows: Row[];
}

const isObject = (v: unknown): v is { [key: string]: Json } =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

/** Nested objects become dotted keys; lists stay in their cell (what json_normalize does). */
function flattenObject(obj: { [key: string]: Json }, prefix = ''): Row {
	const out: Row = {};
	for (const [key, value] of Object.entries(obj)) {
		if (isObject(value)) Object.assign(out, flattenObject(value, `${prefix}${key}.`));
		else out[`${prefix}${key}`] = value;
	}
	return out;
}

type Page = { [key: string]: Json } & { revisions: { [key: string]: Json }[] };
const pagesOf = (data: Json): Page[] =>
	((data as { query: { pages: Page[] } }).query.pages ?? []) as Page[];

/**
 * `json_normalize(data)`, `json_normalize(data['query']['pages'])` or
 * `json_normalize(data['query']['pages'], record_path='revisions', meta=['pageid', 'title'])`.
 */
export function flatten(data: Json, rowPer: RowPer, keepMeta = false): Flat {
	let rows: Row[];
	if (rowPer === 'answer') rows = [flattenObject(data as { [key: string]: Json })];
	else if (rowPer === 'page') rows = pagesOf(data).map((p) => flattenObject(p));
	else
		rows = pagesOf(data).flatMap((p) =>
			p.revisions.map((r) => ({
				...flattenObject(r),
				...(keepMeta ? { pageid: p.pageid, title: p.title } : {})
			}))
		);
	return { columns: rows.length ? Object.keys(rows[0]) : [], rows };
}

/** A list or an object in a cell: the flattening stopped there. */
export const isNested = (cell: Cell) => typeof cell === 'object' && cell !== null;

export const cellText = (cell: Cell, max = 28): string => {
	if (Array.isArray(cell)) return '[…]';
	if (isObject(cell)) return '{…}';
	return typeof cell === 'string' ? shorten(cell, max) : String(cell);
};

/** A string with newlines shown as \n, cut to `max` characters plus an ellipsis. */
export function shorten(s: string, max: number): string {
	const one = s.replace(/\n/g, '\\n');
	return one.length > max ? one.slice(0, max) + '…' : one;
}

export interface TreeNode {
	key: string | null;
	/** Preview of a leaf value, or `{…}` / `[…]` with the number of children. */
	preview: string;
	container: boolean;
	children: TreeNode[];
	/** This node becomes row number `row` (1-based). */
	row: number | null;
	/** Inside a node that becomes a row. */
	inRow: boolean;
}

/** The JSON as a tree, with the nodes that become rows marked. */
export function toTree(data: Json, rowPer: RowPer, max = 30): TreeNode {
	let counter = 0;
	const isRow = (path: (string | number)[]) =>
		(rowPer === 'answer' && path.length === 0) ||
		(rowPer === 'page' && path.length === 3 && path[0] === 'query' && path[1] === 'pages') ||
		(rowPer === 'revision' && path.length === 5 && path[3] === 'revisions');
	const build = (value: Json, key: string | null, path: (string | number)[], inRow: boolean) => {
		const row = isRow(path) ? ++counter : null;
		const within = inRow || row !== null;
		const node: TreeNode = {
			key,
			preview: '',
			container: typeof value === 'object' && value !== null,
			children: [],
			row,
			inRow: within
		};
		if (Array.isArray(value)) {
			node.preview = `[${value.length}]`;
			node.children = value.map((v, i) => build(v, String(i), [...path, i], within));
		} else if (isObject(value)) {
			node.preview = `{${Object.keys(value).length}}`;
			node.children = Object.entries(value).map(([k, v]) => build(v, k, [...path, k], within));
		} else {
			const j = JSON.stringify(value);
			node.preview = j.length > max ? j.slice(0, max) + '…' : j;
		}
		return node;
	};
	return build(data, null, [], false);
}

/** The explanation key for a setting. */
export function verdict(rowPer: RowPer, keepMeta: boolean): 'answer' | 'page' | 'lost' | 'flat' {
	if (rowPer === 'answer') return 'answer';
	if (rowPer === 'page') return 'page';
	return keepMeta ? 'flat' : 'lost';
}
