// A run log: one row per run of the pipeline over the five snapshot days, in four scenarios (a quiet
// week, a slow day, a partial load, the silent zero). Alert rules read the log. Pages from
// static/snapshots/ (Wikipedia, CC BY-SA 4.0); the failures are synthetic World events.
// run-log.test.ts pins every row on both engines.

import { runPipeline, tableCounts, type RunContext } from '#lib/etl/pipeline.ts';
import type { WorldEvent } from '#lib/etl/sources/world.ts';
import type { PipelineConfig, StageStatus } from '#lib/etl/types.ts';
import { DAYS, REFERENCE, getPreset } from '#lib/explorer/presets.ts';
import type { Dialect } from '#lib/sql/types.ts';

export { DAYS };

export const scenarioIds = ['quiet', 'slow', 'partial', 'silentZero'] as const;
export type ScenarioId = (typeof scenarioIds)[number];

/** The day the slow scenario's server answers 503 to the first attempt of every request. */
export const SLOW_DAY = '2022-09-01';

export function scenario(id: ScenarioId): { config: PipelineConfig; events: WorldEvent[] } {
	if (id === 'quiet') return { config: REFERENCE, events: [] };
	if (id === 'slow')
		return {
			config: REFERENCE,
			events: [{ kind: 'status', day: SLOW_DAY, match: '*', status: 503, failures: 1 }]
		};
	const preset = getPreset(id === 'partial' ? 'partial-failure' : 'silent-zero');
	if (!preset) throw new Error(`no preset for ${id}`);
	return { config: preset.config, events: preset.events };
}

export interface RunRow {
	day: string;
	status: StageStatus;
	/** Simulated time of all requests, in seconds. */
	seconds: number;
	requests: number;
	failed_pages: number;
	warnings: number;
	errors: number;
	statements_failed: number;
	teams: number;
	personnel: number;
	championships: number;
	/** A number about the data, not the run: the league titles of all teams together. */
	league_titles: number | null;
}

export const COLUMNS = [
	'day',
	'status',
	'seconds',
	'requests',
	'failed_pages',
	'warnings',
	'errors',
	'statements_failed',
	'teams',
	'personnel',
	'championships',
	'league_titles'
] as const satisfies readonly (keyof RunRow)[];

const order: StageStatus[] = ['skipped', 'ok', 'warn', 'error'];

export async function runWeek(
	id: ScenarioId,
	ctx: RunContext,
	onRun?: (r: RunRow) => void
): Promise<RunRow[]> {
	const { config } = scenario(id);
	await ctx.db.reset();
	const rows: RunRow[] = [];
	for (const day of DAYS) {
		const trace = await runPipeline(config, day, ctx);
		const stage = <I extends string>(i: I) => trace.stages.find((s) => s.id === i);
		const fetch = stage('fetch');
		const load = stage('load');
		const log = trace.stages.flatMap((s) => s.log);
		const counts = await tableCounts(ctx.db);
		const sum = await ctx.db.exec('SELECT SUM(league_championships) FROM championships');
		const league = sum.ok ? sum.results[0].rows[0][0] : null;
		const row: RunRow = {
			day,
			status: trace.stages.reduce<StageStatus>(
				(w, s) => (order.indexOf(s.status) > order.indexOf(w) ? s.status : w),
				'ok'
			),
			seconds: fetch?.id === 'fetch' && fetch.detail ? Math.round(fetch.detail.ms / 100) / 10 : 0,
			requests: fetch?.id === 'fetch' ? (fetch.detail?.sent ?? 0) : 0,
			failed_pages:
				fetch?.id === 'fetch' ? (fetch.detail?.requests.filter((r) => !r.ok).length ?? 0) : 0,
			warnings: log.filter((l) => l.level === 'warn').length,
			errors: log.filter((l) => l.level === 'error').length,
			statements_failed:
				load?.id === 'load'
					? (load.detail?.statements.filter((s) => s.table !== null && !s.ok).length ?? 0)
					: 0,
			teams: counts.teams,
			personnel: counts.personnel,
			championships: counts.championships,
			league_titles: league === null || league === undefined ? null : Number(league)
		};
		rows.push(row);
		onRun?.(row);
	}
	return rows;
}

// ---- alerts ------------------------------------------------------------------------------------

export const alertIds = ['failed', 'slow', 'shrank', 'titlesDropped', 'zeroTitles'] as const;
export type AlertId = (typeof alertIds)[number];

/** Which alerts fire on run i, given the runs before it. */
export function alerts(rows: RunRow[], i: number): AlertId[] {
	const r = rows[i];
	const before = rows.slice(0, i);
	const out: AlertId[] = [];
	if (r.status === 'error' || r.statements_failed > 0) out.push('failed');
	if (before.length) {
		const avg = before.reduce((s, b) => s + b.seconds, 0) / before.length;
		if (r.seconds > 1.5 * avg) out.push('slow');
		const prev = before.at(-1)!;
		if (
			r.teams < prev.teams ||
			r.personnel < prev.personnel ||
			r.championships < prev.championships
		)
			out.push('shrank');
		// League titles are never taken away: a lower total than last time means the data changed.
		if (
			r.league_titles !== null &&
			prev.league_titles !== null &&
			r.league_titles < prev.league_titles
		)
			out.push('titlesDropped');
	}
	if (r.league_titles !== null && r.league_titles === 0) out.push('zeroTitles');
	return out;
}

// ---- the SQL panel -----------------------------------------------------------------------------

const lit = (v: string | number | null) =>
	v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v}'`;

export const runsSql = (rows: RunRow[], dialect: Dialect) => {
	const text = dialect === 'sqlite' ? 'TEXT' : 'VARCHAR(20)';
	const num = dialect === 'sqlite' ? 'REAL' : 'NUMERIC(8,1)';
	return `DROP TABLE IF EXISTS runs;
CREATE TABLE runs (
  day ${text} PRIMARY KEY, status ${text}, seconds ${num}, requests INT, failed_pages INT,
  warnings INT, errors INT, statements_failed INT,
  teams INT, personnel INT, championships INT, league_titles INT
);
INSERT INTO runs VALUES
${rows.map((r) => `  (${COLUMNS.map((c) => lit(r[c])).join(', ')})`).join(',\n')};`;
};

export const QUERY = String.raw`-- The run log, newest last
SELECT day, status, seconds, requests, warnings, statements_failed,
       teams, personnel, championships, league_titles
FROM runs
ORDER BY day;

-- An alert as a query: runs slower than the average of the runs before them
SELECT r.day, r.seconds,
       (SELECT ROUND(AVG(p.seconds), 1) FROM runs p WHERE p.day < r.day) AS avg_before
FROM runs r
WHERE r.seconds > 1.5 * (SELECT AVG(p.seconds) FROM runs p WHERE p.day < r.day);`;
