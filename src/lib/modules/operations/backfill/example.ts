// Backfill: the scheduled run of 2022-09-01 failed, and the five ways of dealing with it, each a list of
// runs of the reference pipeline on one database. What each leaves in the tables is compared with the
// tables of the runs on time. Pages from static/snapshots/ (Wikipedia, CC BY-SA 4.0). backfill.test.ts
// pins every number on both engines.

import { readTables, runPipeline, type RunContext } from '#lib/etl/pipeline.ts';
import { diff, view, type Diff, type View } from '#lib/explorer/compare.ts';
import { DAYS, REFERENCE } from '#lib/explorer/presets.ts';
import type { Cell } from '#lib/sql/types.ts';

export { DAYS };

/** The scheduled day whose run failed. */
export const MISSED = DAYS[2];

export const planIds = ['onTime', 'skip', 'late', 'lateRerun', 'rebuild'] as const;
export type PlanId = (typeof planIds)[number];

/** One step of a plan: a run for a logical date, the failed run, or emptying the tables. */
export type StepKind = 'scheduled' | 'missed' | 'backfill' | 'rerun' | 'reset' | 'rebuild';
export interface Step {
	kind: StepKind;
	day?: string;
}

const scheduled = (skipMissed: boolean): Step[] =>
	DAYS.map((day) =>
		skipMissed && day === MISSED ? { kind: 'missed', day } : { kind: 'scheduled', day }
	);
const LAST = DAYS[DAYS.length - 1];

export const PLANS: Record<PlanId, Step[]> = {
	onTime: scheduled(false),
	skip: scheduled(true),
	late: [...scheduled(true), { kind: 'backfill', day: MISSED }],
	lateRerun: [...scheduled(true), { kind: 'backfill', day: MISSED }, { kind: 'rerun', day: LAST }],
	rebuild: [
		...scheduled(true),
		{ kind: 'reset' },
		...DAYS.map((day): Step => ({ kind: 'rebuild', day }))
	]
};

/** The steps that run the pipeline. */
export const runsOf = (id: PlanId) => PLANS[id].filter((s) => s.day && s.kind !== 'missed');

export interface Outcome {
	plan: PlanId;
	runs: number;
	view: View;
	/** Rows in personnel, repeated sets of people included. */
	personnelRows: number;
	/** Rows in personnel with the same people as the team's row before them by date. */
	repeats: number;
	seahawksTitles: Cell;
	patriotsCity: Cell;
	/** The Patriots' head coach in the row inserted last, and in the row with the latest date. */
	coachLastInserted: Cell;
	coachLatestDate: Cell;
}

async function one(ctx: RunContext, sql: string): Promise<Cell> {
	const o = await ctx.db.exec(sql);
	if (!o.ok) throw new Error(o.error);
	return o.results[0].rows[0]?.[0] ?? null;
}

const PATRIOTS = `FROM personnel p JOIN teams t ON t.team_id = p.team_id
WHERE t.team_name = 'New England Patriots'`;

const PEOPLE = ['owner', 'president', 'head_coach', 'general_manager'];

function repeats(t: { columns: string[]; rows: Cell[][] }): number {
	const at = (c: string) => t.columns.indexOf(c);
	const byTeam = new Map<Cell, Cell[][]>();
	for (const r of t.rows)
		byTeam.set(r[at('team_id')], [...(byTeam.get(r[at('team_id')]) ?? []), r]);
	let n = 0;
	for (const rows of byTeam.values()) {
		const sorted = rows.toSorted((a, b) =>
			String(a[at('extraction_date')]).localeCompare(String(b[at('extraction_date')]))
		);
		sorted.forEach((r, i) => {
			if (i && PEOPLE.every((c) => sorted[i - 1][at(c)] === r[at(c)])) n++;
		});
	}
	return n;
}

/** Empty tables, then the plan's steps; `onStep` sees the index of each step as it starts. */
export async function runPlan(
	id: PlanId,
	ctx: RunContext,
	onStep?: (i: number) => void
): Promise<Outcome> {
	await ctx.db.reset();
	for (const [i, step] of PLANS[id].entries()) {
		onStep?.(i);
		if (step.kind === 'reset') await ctx.db.reset();
		else if (step.kind !== 'missed' && step.day) await runPipeline(REFERENCE, step.day, ctx);
	}
	const tables = await readTables(ctx.db);
	return {
		plan: id,
		runs: runsOf(id).length,
		view: view(tables),
		personnelRows: tables.personnel.rows.length,
		repeats: repeats(tables.personnel),
		seahawksTitles: await one(
			ctx,
			`SELECT c.league_championships FROM championships c JOIN teams t ON t.team_id = c.team_id
WHERE t.team_name = 'Seattle Seahawks'`
		),
		patriotsCity: await one(ctx, `SELECT city FROM teams WHERE team_name = 'New England Patriots'`),
		coachLastInserted: await one(
			ctx,
			`SELECT p.head_coach ${PATRIOTS} ORDER BY p.personnel_id DESC LIMIT 1`
		),
		coachLatestDate: await one(
			ctx,
			`SELECT p.head_coach ${PATRIOTS} ORDER BY p.extraction_date DESC, p.personnel_id DESC LIMIT 1`
		)
	};
}

export interface Against {
	/** Values in teams, conferences and championships that differ from the runs on time. */
	wrong: number;
	/** Sets of people in personnel that the runs on time recorded and this plan did not. */
	missing: number;
	/** And the other way round. */
	extra: number;
	diff: Diff;
}

export function against(truth: Outcome, o: Outcome): Against {
	const d = diff(truth.view, o.view);
	return { wrong: d.cells.length, missing: d.onlyA.length, extra: d.onlyB.length, diff: d };
}

/** The values the guard in the Python panel works on: what each day's run reads for two teams. */
export const SAMPLE: Record<string, { seahawks_titles: number; patriots_city: string | null }> = {
	'2019-09-01': { seahawks_titles: 1, patriots_city: null },
	'2020-09-15': { seahawks_titles: 1, patriots_city: null },
	'2022-09-01': { seahawks_titles: 1, patriots_city: null },
	'2024-09-01': { seahawks_titles: 1, patriots_city: null },
	'2026-12-01': { seahawks_titles: 2, patriots_city: 'Foxborough' }
};

/** The Patriots' coach per run, for the history list. */
export const COACHES: Record<string, string> = {
	'2019-09-01': 'Bill Belichick',
	'2020-09-15': 'Bill Belichick',
	'2022-09-01': 'Bill Belichick',
	'2024-09-01': 'Jerod Mayo',
	'2026-12-01': 'Mike Vrabel'
};

export const QUERY = `-- The Patriots' rows in personnel: in the order they were inserted, with the date they are about
SELECT p.personnel_id, p.extraction_date, p.head_coach
FROM personnel p
JOIN teams t ON t.team_id = p.team_id
WHERE t.team_name = 'New England Patriots'
ORDER BY p.personnel_id;`;
