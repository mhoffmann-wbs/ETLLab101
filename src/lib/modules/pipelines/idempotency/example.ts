// Runs of the real pipeline on the snapshot of 2026-12-01 (Wikipedia, CC BY-SA 4.0, see
// static/snapshots/2026-12-01/), against an empty NFL target schema, again and again.

import { cloneConfig, NOTEBOOK } from '#lib/etl/config.ts';
import { runPipeline, tableCounts, tableNames, type RunContext } from '#lib/etl/pipeline.ts';
import type { Counts, LoadConfig, PipelineConfig, TableName } from '#lib/etl/types.ts';

export const DAY = '2026-12-01';

export const strategies = ['append', 'replace', 'upsert-append', 'upsert-changes'] as const;
export type Strategy = (typeof strategies)[number];

const LOAD: Record<Strategy, Pick<LoadConfig, 'strategy' | 'personnel'>> = {
	append: { strategy: 'append', personnel: 'append' },
	replace: { strategy: 'replace', personnel: 'append' },
	'upsert-append': { strategy: 'upsert', personnel: 'append' },
	'upsert-changes': { strategy: 'upsert', personnel: 'changes' }
};

export function configFor(strategy: Strategy): PipelineConfig {
	const config = cloneConfig(NOTEBOOK);
	Object.assign(config.load, LOAD[strategy], { transaction: false });
	return config;
}

/** What one run left behind. */
export interface RunRecord {
	run: number;
	/** Status of the load stage. */
	status: 'ok' | 'warn' | 'error' | 'skipped';
	/** Codes of the load stage's log, e.g. `statement-failed`, `partial-load`. */
	codes: string[];
	/** Error text of the first failed statement (it differs per SQL engine). */
	error: string | null;
	counts: Counts;
	minId: number | null;
	maxId: number | null;
}

/** Runs the pipeline once more into the same database and reads what is in it afterwards. */
export async function runOnce(
	ctx: RunContext,
	strategy: Strategy,
	run: number
): Promise<RunRecord> {
	const trace = await runPipeline(configFor(strategy), DAY, ctx);
	const load = trace.stages.find((s) => s.id === 'load');
	const failed = load?.log.find((l) => l.code === 'statement-failed');
	const counts = await tableCounts(ctx.db);
	const ids = await ctx.db.exec('SELECT MIN(team_id), MAX(team_id) FROM teams');
	const row = ids.ok ? ids.results[0].rows[0] : [null, null];
	const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
	return {
		run,
		status: load?.status ?? 'skipped',
		codes: load?.log.map((l) => l.code) ?? [],
		error: typeof failed?.params?.error === 'string' ? failed.params.error : null,
		counts,
		minId: num(row[0]),
		maxId: num(row[1])
	};
}

/** The unique key is what a repeated INSERT of a team runs into. */
export const isDuplicate = (error: string | null) => !!error && /duplicate|unique/i.test(error);

/** How each cell of a run differs from the run before it (none for run 1). */
export interface RunDiff {
	status: boolean;
	counts: Record<TableName, number>;
	ids: boolean;
}

export function diff(prev: RunRecord | undefined, cur: RunRecord): RunDiff {
	const counts = Object.fromEntries(
		tableNames.map((t) => [t, prev ? cur.counts[t] - prev.counts[t] : 0])
	) as Record<TableName, number>;
	return {
		status: !!prev && prev.status !== cur.status,
		counts,
		ids: !!prev && (prev.minId !== cur.minId || prev.maxId !== cur.maxId)
	};
}

export type Verdict =
	| { kind: 'idempotent'; run: number }
	| { kind: 'failed'; run: number; duplicate: boolean }
	| { kind: 'grew'; run: number; table: TableName; by: number }
	| { kind: 'ids'; run: number };

/** The verdict after the latest run of the history; null while there is only one run. */
export function verdict(history: RunRecord[]): Verdict | null {
	if (history.length < 2) return null;
	const cur = history[history.length - 1];
	const prev = history[history.length - 2];
	if (cur.status !== 'ok') {
		return { kind: 'failed', run: cur.run, duplicate: isDuplicate(cur.error) };
	}
	const d = diff(prev, cur);
	const grown = tableNames.find((t) => d.counts[t] !== 0);
	if (grown) return { kind: 'grew', run: cur.run, table: grown, by: d.counts[grown] };
	if (d.ids) return { kind: 'ids', run: cur.run };
	return { kind: 'idempotent', run: cur.run };
}
