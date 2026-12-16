import type { Cell, StatementResult } from './types.ts';

/**
 * Normalises a cell so equal values from different engines compare equal:
 * booleans → 1/0 (SQLite has no boolean type), numeric strings → numbers (PostgreSQL returns NUMERIC
 * as text), numbers rounded to 9 decimals (float noise).
 */
export function normalizeCell(value: Cell): string | number | null {
	if (value === null) return null;
	if (typeof value === 'boolean') return value ? 1 : 0;
	if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value)) value = Number(value);
	if (typeof value === 'number') return Math.round(value * 1e9) / 1e9;
	return value;
}

/** True if the query sorts its final result (a top-level ORDER BY, heuristically: the last one). */
export function isOrdered(sql: string): boolean {
	const code = sql
		.replace(/--[^\n]*/g, '')
		.replace(/'(?:[^']|'')*'/g, "''")
		.trim();
	const m = [...code.matchAll(/\border\s+by\b/gi)].at(-1);
	if (!m || m.index === undefined) return false;
	// An ORDER BY inside parentheses (subquery, window) doesn't sort the final result.
	let depth = 0;
	for (const ch of code.slice(m.index)) {
		if (ch === '(') depth++;
		else if (ch === ')') depth--;
	}
	return depth === 0;
}

export type Mismatch = 'columns' | 'rowCount' | 'rows' | null;

export interface CompareOptions {
	/** Compare row order too (use when the reference query has a top-level ORDER BY). */
	ordered?: boolean;
	/** Also require the same column names (case-insensitive). Default: only the same number. */
	names?: boolean;
}

/** Compares two result sets; returns null if they match, otherwise what differs first. */
export function compareResults(
	actual: StatementResult,
	expected: StatementResult,
	{ ordered = false, names = false }: CompareOptions = {}
): Mismatch {
	if (actual.columns.length !== expected.columns.length) return 'columns';
	if (
		names &&
		actual.columns.some((c, i) => c.name.toLowerCase() !== expected.columns[i].name.toLowerCase())
	)
		return 'columns';
	if (actual.rows.length !== expected.rows.length) return 'rowCount';
	const key = (row: Cell[]) => JSON.stringify(row.map(normalizeCell));
	const a = actual.rows.map(key);
	const b = expected.rows.map(key);
	if (!ordered) {
		a.sort();
		b.sort();
	}
	return a.every((k, i) => k === b[i]) ? null : 'rows';
}
