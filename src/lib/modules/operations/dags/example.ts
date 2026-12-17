// The NFL pipeline as a DAG of tasks. What each task costs (requests, simulated time, statements) is
// measured on a real run of the reference pipeline on 2026-12-01 into empty tables (pages from
// static/snapshots/, Wikipedia, CC BY-SA 4.0). dags.test.ts pins the graph and the costs.

import { NFL_URL, runPipeline, type RunContext } from '#lib/etl/pipeline.ts';
import type { TableName } from '#lib/etl/types.ts';
import { REFERENCE } from '#lib/explorer/presets.ts';

export const DAY = '2026-12-01';

export const taskIds = [
	'fetch_nfl',
	'extract_table',
	'fetch_teams',
	'extract_teams',
	'transform',
	'validate',
	'load_teams',
	'load_conferences',
	'load_personnel',
	'load_championships'
] as const;
export type TaskId = (typeof taskIds)[number];

/** What each task needs to have finished first. */
export const DEPS: Record<TaskId, TaskId[]> = {
	fetch_nfl: [],
	extract_table: ['fetch_nfl'],
	fetch_teams: ['extract_table'],
	extract_teams: ['fetch_teams'],
	transform: ['extract_table', 'extract_teams'],
	validate: ['transform'],
	load_teams: ['validate'],
	// The child tables point to teams with a foreign key.
	load_conferences: ['load_teams'],
	load_personnel: ['load_teams'],
	load_championships: ['load_teams']
};

/** An order in which every task comes after its dependencies (Kahn's algorithm, ties in list order). */
export function topoOrder(deps: Record<TaskId, TaskId[]> = DEPS): TaskId[] {
	const done: TaskId[] = [];
	while (done.length < taskIds.length) {
		const next = taskIds.find((t) => !done.includes(t) && deps[t].every((d) => done.includes(d)));
		if (!next) throw new Error('cycle');
		done.push(next);
	}
	return done;
}

/** The task and everything that depends on it, directly or not. */
export function downstream(id: TaskId): TaskId[] {
	const out = new Set<TaskId>([id]);
	for (const t of topoOrder()) if (DEPS[t].some((d) => out.has(d))) out.add(t);
	return taskIds.filter((t) => out.has(t));
}

export type TaskState = 'success' | 'failed' | 'upstream_failed';

/** A run in which the given tasks fail: what they leave behind, in the scheduler's words. */
export function states(failing: TaskId[]): Record<TaskId, TaskState> {
	const state = {} as Record<TaskId, TaskState>;
	for (const t of topoOrder()) {
		state[t] = DEPS[t].some((d) => state[d] !== 'success')
			? 'upstream_failed'
			: failing.includes(t)
				? 'failed'
				: 'success';
	}
	return state;
}

export interface Cost {
	requests: number;
	/** Simulated time of the requests, ms. */
	ms: number;
	statements: number;
}

const LOAD_TABLE: Partial<Record<TaskId, TableName>> = {
	load_teams: 'teams',
	load_conferences: 'conferences',
	load_personnel: 'personnel',
	load_championships: 'championships'
};

/** What each task cost on a real run of the reference pipeline on 2026-12-01 into empty tables. */
export async function measure(ctx: RunContext): Promise<Record<TaskId, Cost>> {
	await ctx.db.reset();
	const trace = await runPipeline(REFERENCE, DAY, ctx);
	const fetch = trace.stages.find((s) => s.id === 'fetch');
	const load = trace.stages.find((s) => s.id === 'load');
	const requests = fetch?.id === 'fetch' ? (fetch.detail?.requests ?? []) : [];
	const statements = load?.id === 'load' ? (load.detail?.statements ?? []) : [];
	const sum = (rs: typeof requests) => ({
		requests: rs.reduce((n, r) => n + r.attempts.length, 0),
		ms: rs.reduce((n, r) => n + r.attempts.reduce((m, a) => m + a.ms, 0), 0)
	});
	const cost = {} as Record<TaskId, Cost>;
	for (const t of taskIds) {
		const table = LOAD_TABLE[t];
		const fetched =
			t === 'fetch_nfl'
				? sum(requests.filter((r) => r.url === NFL_URL))
				: t === 'fetch_teams'
					? sum(requests.filter((r) => r.url !== NFL_URL))
					: { requests: 0, ms: 0 };
		cost[t] = {
			...fetched,
			statements: table ? statements.filter((s) => s.table === table).length : 0
		};
	}
	return cost;
}

export type Scope = 'all' | 'failed';

/** The tasks a rerun runs: everything, or only what did not succeed (failed and skipped). */
export function rerun(scope: Scope, state: Record<TaskId, TaskState>): TaskId[] {
	return scope === 'all' ? [...taskIds] : taskIds.filter((t) => state[t] !== 'success');
}

export const total = (tasks: TaskId[], cost: Record<TaskId, Cost>): Cost =>
	tasks.reduce(
		(s, t) => ({
			requests: s.requests + cost[t].requests,
			ms: s.ms + cost[t].ms,
			statements: s.statements + cost[t].statements
		}),
		{ requests: 0, ms: 0, statements: 0 }
	);
