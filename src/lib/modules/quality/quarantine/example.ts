// The glued-text run of 2026-12-01 (ten championship counts like 62001) loads into tables that are
// empty or hold the run of 2024-09-01. The range check warns, quarantines or stops. Pages from
// static/snapshots/ (Wikipedia, CC BY-SA 4.0). quarantine.test.ts pins the facts on both engines.

import { cloneConfig } from '#lib/etl/config.ts';
import { runPipeline, tableCounts, type RunContext } from '#lib/etl/pipeline.ts';
import type { Counts, PipelineConfig, RuleAction, Violation } from '#lib/etl/types.ts';
import { REFERENCE } from '#lib/explorer/presets.ts';

export const BEFORE_DAY = '2024-09-01';
export const DAY = '2026-12-01';
export const TEAM = 'New England Patriots';

export const actions = ['warn', 'quarantine', 'stop'] as const;
export type Action = (typeof actions)[number];
export type Start = 'empty' | 'before';

/** The reference pipeline with the championship rows read as glued text, the range check set to `action`. */
export function configFor(action: Action | 'fixed'): PipelineConfig {
	const config = cloneConfig(REFERENCE);
	if (action === 'fixed') return config;
	config.extract.textMode = 'glued';
	config.validate.rules.championship_range = action satisfies RuleAction;
	return config;
}

/** One row of the dead-letter list: what was held back, why and when. */
export interface Held {
	team: string;
	column: string;
	value: number | string | null;
	rule: string;
	day: string;
}

export interface TeamRow {
	team: string;
	/** What the run extracted (the glued value). */
	batch: number | null;
	/** What the target holds after the run. */
	target: number | null;
	/** The correct count on 2026-12-01. */
	truth: number | null;
}

export interface Outcome {
	codes: string[];
	violations: Violation[];
	held: Held[];
	/** The teams whose league count the run read wrong, and what the target holds for them now. */
	rows: TeamRow[];
	counts: Counts;
	/** The Patriots' latest head coach: 2026 says Mike Vrabel, 2024 said Jerod Mayo. */
	coach: string | null;
	loaded: boolean;
	/** Every league count of the batch, in page order. */
	batch: { team: string; league: number | null }[];
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

async function leagueCounts(ctx: RunContext): Promise<Map<string, number | null>> {
	const outcome = await ctx.db.exec(
		`SELECT t.team_name, c.league_championships FROM teams t LEFT JOIN championships c ON c.team_id = t.team_id`
	);
	if (!outcome.ok) throw new Error(outcome.error);
	return new Map(outcome.results[0].rows.map(([n, v]) => [n as string, num(v)]));
}

async function latestCoach(ctx: RunContext): Promise<string | null> {
	const outcome = await ctx.db
		.exec(`SELECT p.head_coach FROM personnel p JOIN teams t ON t.team_id = p.team_id
WHERE t.team_name = '${TEAM}' ORDER BY p.personnel_id DESC LIMIT 1`);
	if (!outcome.ok) throw new Error(outcome.error);
	return (outcome.results[0].rows[0]?.[0] as string | undefined) ?? null;
}

/** The correct league counts of 2026-12-01 (the fixed extractor), by team. */
let truthCache: Map<string, number | null> | null = null;
async function truth(ctx: RunContext) {
	if (truthCache) return truthCache;
	const trace = await runPipeline(
		{ ...configFor('fixed'), load: { ...REFERENCE.load, enabled: false } },
		DAY,
		ctx
	);
	const t = trace.stages.find((s) => s.id === 'transform');
	if (t?.id !== 'transform' || !t.detail) throw new Error('no transform');
	truthCache = new Map(
		t.detail.tables.championships.map((c) => [c.team_name, c.league_championships])
	);
	return truthCache;
}

/** Empty tables, or the clean run of 2024-09-01. */
export async function prepare(ctx: RunContext, start: Start): Promise<void> {
	await ctx.db.reset();
	if (start === 'before') await runPipeline(REFERENCE, BEFORE_DAY, ctx);
}

/** The run of 2026-12-01 with the given action (or the fixed extractor) into whatever the tables hold. */
export async function runDay(ctx: RunContext, action: Action | 'fixed'): Promise<Outcome> {
	const correct = await truth(ctx);
	const trace = await runPipeline(configFor(action), DAY, ctx);
	const v = trace.stages.find((s) => s.id === 'validate');
	const tr = trace.stages.find((s) => s.id === 'transform');
	const load = trace.stages.find((s) => s.id === 'load');
	const violations = v?.id === 'validate' ? (v.detail?.violations ?? []) : [];
	const batch =
		tr?.id === 'transform' && tr.detail
			? new Map(tr.detail.tables.championships.map((c) => [c.team_name, c.league_championships]))
			: new Map<string, number | null>();
	const target = await leagueCounts(ctx);
	const wrong = [...batch.keys()].filter((team) => batch.get(team) !== correct.get(team));
	return {
		codes: [...(v?.log ?? []), ...(load?.log ?? [])].map((l) => l.code),
		violations,
		held: violations
			.filter((x) => x.action === 'quarantine' && x.team !== null)
			.map((x) => ({
				team: x.team!,
				column: x.column ?? '',
				value: x.value,
				rule: x.rule,
				day: DAY
			})),
		rows: wrong.map((team) => ({
			team,
			batch: batch.get(team) ?? null,
			target: target.has(team) ? (target.get(team) ?? null) : null,
			truth: correct.get(team) ?? null
		})),
		counts: await tableCounts(ctx.db),
		coach: await latestCoach(ctx),
		loaded: load?.status !== 'skipped',
		batch: [...batch].map(([team, league]) => ({ team, league }))
	};
}
