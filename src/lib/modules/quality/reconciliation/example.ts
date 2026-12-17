// Reconciliation: the reference pipeline and two variants run day after day from empty tables, and
// after each day the target is compared with the source (the teams in the NFL page's table). Pages from
// static/snapshots/ (Wikipedia, CC BY-SA 4.0). reconciliation.test.ts pins every count on both engines.

import { cloneConfig } from '#lib/etl/config.ts';
import { runPipeline, tableCounts, type RunContext } from '#lib/etl/pipeline.ts';
import type { Counts, PipelineConfig } from '#lib/etl/types.ts';
import { DAYS, REFERENCE } from '#lib/explorer/presets.ts';
import type { Dialect } from '#lib/sql/types.ts';

export { DAYS };

export const pipelineIds = ['reference', 'byName', 'noClean'] as const;
export type PipelineId = (typeof pipelineIds)[number];

export function configFor(id: PipelineId): PipelineConfig {
	const config = cloneConfig(REFERENCE);
	if (id === 'byName') config.load.keyBy = 'name';
	if (id === 'noClean') config.extract.cleanNames = false;
	return config;
}

export interface DayRecon {
	day: string;
	/** The teams in the source: the rows of the NFL page's teams table. */
	source: string[];
	/** Team pages that arrived. */
	fetched: number;
	/** Rows the day's batch had per table after validation. */
	batch: Counts;
	/** Rows in the target after the day. */
	target: Counts;
	targetNames: string[];
	/** In the target, not in the source. */
	extra: string[];
	/** In the source, not in the target. */
	missing: string[];
}

export const checkIds = ['pages', 'teams', 'championships'] as const;
export type CheckId = (typeof checkIds)[number];

/** The three reconciliations, each comparing a count with the number of teams in the source. */
export function checks(r: DayRecon): Record<CheckId, boolean> {
	const n = r.source.length;
	return {
		pages: r.fetched === n,
		teams: r.target.teams === n && r.extra.length === 0 && r.missing.length === 0,
		championships: r.target.championships === n
	};
}

async function names(ctx: RunContext): Promise<string[]> {
	const outcome = await ctx.db.exec('SELECT team_name FROM teams ORDER BY team_id');
	if (!outcome.ok) throw new Error(outcome.error);
	return outcome.results[0].rows.map((r) => String(r[0]));
}

/** Empty tables, then one run per day; `onDay` sees each day as it finishes. */
export async function runDays(
	id: PipelineId,
	ctx: RunContext,
	onDay?: (r: DayRecon) => void
): Promise<DayRecon[]> {
	await ctx.db.reset();
	const out: DayRecon[] = [];
	for (const day of DAYS) {
		const trace = await runPipeline(configFor(id), day, ctx);
		const ex = trace.stages.find((s) => s.id === 'extract');
		const v = trace.stages.find((s) => s.id === 'validate');
		const extract = ex?.id === 'extract' ? ex.detail : null;
		const tables = v?.id === 'validate' ? v.detail?.tables : null;
		const source = (extract?.teamsTable ?? []).map((r) => r.team_name ?? '');
		const targetNames = await names(ctx);
		const r: DayRecon = {
			day,
			source,
			fetched: extract?.teams.filter((t) => t.fetched).length ?? 0,
			batch: {
				teams: tables?.teams.length ?? 0,
				conferences: tables?.conferences.length ?? 0,
				personnel: tables?.personnel.length ?? 0,
				championships: tables?.championships.length ?? 0
			},
			target: await tableCounts(ctx.db),
			targetNames,
			extra: targetNames.filter((n) => !source.includes(n)),
			missing: source.filter((n) => !targetNames.includes(n))
		};
		out.push(r);
		onDay?.(r);
	}
	return out;
}

// ---- the SQL panel -----------------------------------------------------------------------------

const lit = (s: string) => `'${s.replaceAll("'", "''")}'`;

/** A table with the source's team names next to the target tables, for the queries below. */
export const sourceSql = (source: string[], dialect: Dialect) => `DROP TABLE IF EXISTS source_teams;
CREATE TABLE source_teams (team_name ${dialect === 'sqlite' ? 'TEXT' : 'VARCHAR(100)'} PRIMARY KEY);
INSERT INTO source_teams (team_name) VALUES
${source.map((n) => `  (${lit(n)})`).join(',\n')};`;

export const QUERY = String.raw`-- 1. Counts: the source against the target
SELECT (SELECT COUNT(*) FROM source_teams)  AS source_teams,
       (SELECT COUNT(*) FROM teams)         AS target_teams,
       (SELECT COUNT(*) FROM championships) AS target_championships;

-- 2. Keys: teams in the target that the source does not have
SELECT t.team_id, t.team_name
FROM teams t
LEFT JOIN source_teams s ON s.team_name = t.team_name
WHERE s.team_name IS NULL
ORDER BY t.team_id;`;
