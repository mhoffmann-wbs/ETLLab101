// Incremental loads between two snapshot days: a full reload, a watermark on the pages' revision ids
// and a hash of each extracted row. The rows come from the reference pipeline (no load); the revision
// ids from static/snapshots/index.json (Wikipedia, CC BY-SA 4.0). incremental.test.ts pins the counts.

import type { SnapshotIndex } from '#lib/etl/sources/world.ts';
import { teamUrl } from '#lib/etl/extract/team.ts';
import { NFL_URL } from '#lib/etl/pipeline.ts';
import type { TableName, Tables } from '#lib/etl/types.ts';
import { STEPS, referenceRows } from '../../quality/schema-drift/example.ts';

export { STEPS, referenceRows };

export const strategies = ['full', 'watermark', 'hash'] as const;
export type Strategy = (typeof strategies)[number];
export const TABLES: TableName[] = ['teams', 'conferences', 'personnel', 'championships'];

type Row = Record<string, unknown> & { team_name: string | null };
/** A table's rows as plain records (every table has a team_name). */
const rowsOf = (t: Tables, table: TableName) => t[table] as unknown as Row[];

/** The columns a change is looked for in: all but the key and the run's own date. */
const columnsOf = (row: Row) =>
	Object.keys(row).filter((k) => k !== 'team_name' && k !== 'extraction_date');

export interface Change {
	team: string;
	kind: 'new' | 'changed';
	diffs: { column: string; from: unknown; to: unknown }[];
}

/** The rows of `table` that are new or differ from the last run, by team name. */
export function changes(last: Tables, today: Tables, table: TableName): Change[] {
	const before = new Map(rowsOf(last, table).map((r) => [r.team_name, r]));
	const out: Change[] = [];
	for (const row of rowsOf(today, table)) {
		const team = row.team_name ?? '';
		const old = before.get(row.team_name);
		if (!old) {
			out.push({ team, kind: 'new', diffs: [] });
			continue;
		}
		const diffs = columnsOf(row)
			.filter((c) => old[c] !== row[c])
			.map((column) => ({ column, from: old[column], to: row[column] }));
		if (diffs.length) out.push({ team, kind: 'changed', diffs });
	}
	return out;
}

/** The pages whose revision is not the one the last run saw (new pages included). */
export function changedPages(index: SnapshotIndex, from: string, to: string): string[] {
	const a = index.days.find((d) => d.day === from)?.pages ?? {};
	const b = index.days.find((d) => d.day === to)?.pages ?? {};
	return Object.keys(b).filter((url) => a[url]?.revision !== b[url].revision);
}

export interface Plan {
	/** Pages the run downloads. */
	fetched: number;
	/** Rows the load writes per table. */
	written: Record<TableName, number>;
}

export function plan(
	strategy: Strategy,
	last: Tables,
	today: Tables,
	pages: string[],
	totalPages: number
): Plan {
	const all = (t: TableName) => today[t].length;
	if (strategy === 'full') {
		return {
			fetched: totalPages,
			written: Object.fromEntries(TABLES.map((t) => [t, all(t)])) as Record<TableName, number>
		};
	}
	if (strategy === 'watermark') {
		// Only pages with a new revision are fetched; their teams' rows are written again. The
		// conference of every team comes from the NFL page.
		const changed = new Set(pages);
		const ofTeam = (t: TableName) =>
			rowsOf(today, t).filter((r) => changed.has(teamUrl(r.team_name ?? ''))).length;
		return {
			fetched: pages.length,
			written: {
				teams: ofTeam('teams'),
				conferences: changed.has(NFL_URL) ? all('conferences') : 0,
				personnel: ofTeam('personnel'),
				championships: ofTeam('championships')
			}
		};
	}
	// A hash needs the rows, so every page is fetched and extracted; only changed rows are written.
	return {
		fetched: totalPages,
		written: Object.fromEntries(TABLES.map((t) => [t, changes(last, today, t).length])) as Record<
			TableName,
			number
		>
	};
}

export const writtenTotal = (p: Plan) => TABLES.reduce((s, t) => s + p.written[t], 0);
