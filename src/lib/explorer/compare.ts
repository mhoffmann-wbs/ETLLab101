// Comparing what two runs left in the tables, as a reader of the tables would see them: one row per
// team (by name) in teams, conferences and championships, and in personnel the history: every
// distinct set of people a team has had (a repeated row adds nothing, a lost one is missing).
// Pure, for A/B compare and the scoreboard.

import { tableNames, type DayResult } from '#lib/etl/pipeline.ts';
import type { Setup } from './presets.ts';
import { stageOf } from './summary.ts';
import type { TableName } from '#lib/etl/types.ts';
import type { Cell } from '#lib/sql/types.ts';

type Tables = DayResult['tables'];

export interface ViewRow {
	team: string;
	values: Record<string, Cell>;
}

/** table → row key → row. Ids and dates are left out: they differ by design. */
export type View = Record<TableName, Map<string, ViewRow>>;

const SKIP = new Set([
	'team_id',
	'personnel_id',
	'page_id',
	'extraction_date',
	'valid_from',
	'valid_to',
	'team_name'
]);

export function view(tables: Tables): View {
	const names = new Map<Cell, string>();
	const teams = tables.teams;
	const id = teams.columns.indexOf('team_id');
	const name = teams.columns.indexOf('team_name');
	for (const row of teams.rows) names.set(row[id], String(row[name]));

	const out = {} as View;
	for (const table of tableNames) {
		const t = tables[table];
		const map = new Map<string, ViewRow>();
		const tid = t.columns.indexOf('team_id');
		for (const row of t.rows) {
			const team = names.get(row[tid]);
			if (team === undefined) continue;
			const values: Record<string, Cell> = {};
			t.columns.forEach((c, i) => {
				if (!SKIP.has(c)) values[c] = row[i];
			});
			const key = table === 'personnel' ? `${team}\u0000${JSON.stringify(values)}` : team;
			map.set(key, { team, values });
		}
		out[table] = map;
	}
	return out;
}

export interface CellDiff {
	table: TableName;
	team: string;
	column: string;
	a: Cell;
	b: Cell;
}

export interface RowDiff {
	table: TableName;
	team: string;
	values: Record<string, Cell>;
}

export interface Diff {
	cells: CellDiff[];
	/** Rows that only one side has (in personnel: a set of people only one side recorded). */
	onlyA: RowDiff[];
	onlyB: RowDiff[];
}

const same = (a: Cell, b: Cell) => (a === null || b === null ? a === b : String(a) === String(b));

export function diff(a: View, b: View): Diff {
	const out: Diff = { cells: [], onlyA: [], onlyB: [] };
	for (const table of tableNames) {
		for (const [key, row] of a[table]) {
			const other = b[table].get(key);
			if (!other) {
				out.onlyA.push({ table, ...row });
				continue;
			}
			for (const [column, value] of Object.entries(row.values)) {
				if (!same(value, other.values[column])) {
					out.cells.push({ table, team: row.team, column, a: value, b: other.values[column] });
				}
			}
		}
		for (const [key, row] of b[table]) {
			if (!a[table].has(key)) out.onlyB.push({ table, ...row });
		}
	}
	return out;
}

/** How far a diff is from none: differing values plus rows only one side has. */
export function distance(d: Diff): number {
	return d.cells.length + d.onlyA.length + d.onlyB.length;
}

export interface ScoreRow {
	setup: Setup;
	/** Per day: what differs from the reference, and whether the tables are empty. */
	days: { distance: number; diff: Diff; empty: boolean }[];
	right: number;
	off: number;
	requests: number;
}

/** One row of the scoreboard: each day's tables against the reference's of that day. */
export function score(
	setup: Setup,
	runs: DayResult[],
	reference: ReturnType<typeof view>[]
): ScoreRow {
	const days = runs.map((r, i) => {
		const d = diff(view(r.tables), reference[i]);
		return { distance: distance(d), diff: d, empty: r.tables.teams.rows.length === 0 };
	});
	return {
		setup,
		days,
		right: days.filter((d) => d.distance === 0).length,
		off: days.reduce((n, d) => n + d.distance, 0),
		requests: runs.reduce((n, r) => n + (stageOf(r, 'fetch')?.detail?.sent ?? 0), 0)
	};
}
