// Runs of the real pipeline: 2024-09-01 fills the tables, then 2026-12-01 loads into them while the
// database connection drops after a given number of statements (a synthetic World event). Pages from
// static/snapshots/ (Wikipedia, CC BY-SA 4.0). transactions.test.ts pins the facts on both engines.

import { cloneConfig, ROBUST } from '#lib/etl/config.ts';
import { runPipeline, tableCounts, type RunContext } from '#lib/etl/pipeline.ts';
import type { WorldEvent } from '#lib/etl/sources/world.ts';
import type { Counts, PipelineConfig, TableName } from '#lib/etl/types.ts';

export const BEFORE_DAY = '2024-09-01';
export const DAY = '2026-12-01';
export const TEAM = 'New England Patriots';

/** The data statements of the 2026 load (without BEGIN / COMMIT), grouped by table in this order. */
export const STATEMENT_COUNT = 124;

/** Where the connection drops: after nothing, after teams, after conferences, after personnel. */
export const STOPS = [0, 34, 66, 98] as const;

/** Index of the statement that writes the Patriots' row in teams, personnel and championships. */
export const PATRIOTS_STATEMENTS = { teams: 4, personnel: 68, championships: 100 } as const;

export const dropEvent = (afterStatements: number): WorldEvent => ({
	kind: 'db-drop',
	day: DAY,
	afterStatements
});

export function configFor(transaction: boolean): PipelineConfig {
	const config = cloneConfig(ROBUST);
	config.load.transaction = transaction;
	return config;
}

/** The three Patriots values the 2026 load changes. */
export interface Patriots {
	stadium: string | null;
	conference_championships: number | null;
	head_coach: string | null;
}

export const OLD: Patriots = {
	stadium: null,
	conference_championships: 11,
	head_coach: 'Jerod Mayo'
};
export const NEW: Patriots = {
	stadium: 'Gillette Stadium',
	conference_championships: 12,
	head_coach: 'Mike Vrabel'
};

export interface StatementRecord {
	table: TableName | null;
	team: string | null;
	ran: boolean;
	ok: boolean;
}

export interface LoadRecord {
	statements: StatementRecord[];
	/** Codes of the load stage's log: `db-dropped`, `partial-load`, `rolled-back`. */
	codes: string[];
	committed: boolean;
	rolledBack: boolean;
	patriots: Patriots;
	counts: Counts;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function readPatriots(ctx: RunContext): Promise<Patriots> {
	const q = `SELECT t.stadium, c.conference_championships,
  (SELECT p.head_coach FROM personnel p WHERE p.team_id = t.team_id
   ORDER BY p.personnel_id DESC LIMIT 1)
FROM teams t LEFT JOIN championships c ON c.team_id = t.team_id
WHERE t.team_name = '${TEAM}'`;
	const outcome = await ctx.db.exec(q);
	if (!outcome.ok) throw new Error(outcome.error);
	const [stadium, cc, coach] = outcome.results[0].rows[0];
	return {
		stadium: (stadium as string | null) ?? null,
		conference_championships: num(cc),
		head_coach: (coach as string | null) ?? null
	};
}

/** Back to empty, then the clean run of 2024-09-01 (the World's drop is only on 2026-12-01). */
export async function prepare(ctx: RunContext): Promise<void> {
	await ctx.db.reset();
	await runPipeline(configFor(true), BEFORE_DAY, ctx);
}

/** The load of 2026-12-01 into whatever the tables hold now. */
export async function loadDay(ctx: RunContext, transaction: boolean): Promise<LoadRecord> {
	const trace = await runPipeline(configFor(transaction), DAY, ctx);
	const load = trace.stages.find((s) => s.id === 'load');
	const detail = load?.id === 'load' ? load.detail : null;
	return {
		statements: (detail?.statements ?? []).map(({ table, team, ran, ok }) => ({
			table,
			team,
			ran,
			ok
		})),
		codes: load?.log.map((l) => l.code) ?? [],
		committed: detail?.committed ?? false,
		rolledBack: detail?.rolledBack ?? false,
		patriots: await readPatriots(ctx),
		counts: await tableCounts(ctx.db)
	};
}

/** How many of the Patriots' three changes made it in, given where the connection dropped. */
export const patriotsWritten = (afterStatements: number) =>
	Object.values(PATRIOTS_STATEMENTS).filter((i) => i < afterStatements).length;
