// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { nodeContext } from '#lib/etl/testing.ts';
import { DAYS } from '#lib/explorer/presets.ts';
import { referenceRows } from '../incremental/example.ts';
import {
	QUERY,
	SLOW_DAY,
	alerts,
	runWeek,
	runsSql,
	scenario,
	type AlertId,
	type RunRow,
	type ScenarioId
} from './example.ts';

const week = async (dialect: 'sqlite' | 'postgres', id: ScenarioId) => {
	const ctx = await nodeContext(dialect, scenario(id).events);
	const rows = await runWeek(id, ctx);
	return { ctx, rows };
};
const fired = (rows: RunRow[]) => rows.map((_, i) => alerts(rows, i));

const EXPECTED: Record<ScenarioId, AlertId[][]> = {
	quiet: [[], ['titlesDropped'], ['titlesDropped'], [], []],
	slow: [[], ['titlesDropped'], ['slow', 'titlesDropped'], [], []],
	partial: [[], ['titlesDropped'], ['titlesDropped'], [], ['failed']],
	silentZero: [['zeroTitles'], ['zeroTitles'], ['zeroTitles'], ['zeroTitles'], []]
};

describe.each(['sqlite', 'postgres'] as const)('run log on %s', (dialect) => {
	for (const id of Object.keys(EXPECTED) as ScenarioId[])
		it(`${id}: the alerts`, async () => {
			const { ctx, rows } = await week(dialect, id);
			expect(fired(rows)).toEqual(EXPECTED[id]);
			await ctx.close();
		}, 120_000);

	it('the normal week: 12.4 s and 33 requests a day, 64 warnings until 2024, titles 101 → 98 → 86 → 96 → 111', async () => {
		const { ctx, rows } = await week(dialect, 'quiet');
		expect(rows.map((r) => [r.seconds, r.requests])).toEqual(Array(5).fill([12.4, 33]));
		expect(rows.map((r) => r.warnings)).toEqual([64, 64, 64, 64, 0]);
		expect(rows.map((r) => r.status)).toEqual(['warn', 'warn', 'warn', 'warn', 'ok']);
		expect(rows.map((r) => r.league_titles)).toEqual([101, 98, 86, 96, 111]);
		expect(rows.map((r) => r.personnel)).toEqual([32, 49, 75, 96, 121]);

		// The SQL panel: the log as a table, the slow-run query finds nothing on a normal week.
		const outcome = await ctx.db.exec(`${runsSql(rows, dialect)}\n${QUERY}`);
		expect(outcome.ok).toBe(true);
		if (outcome.ok) expect(outcome.results.at(-1)!.rows).toEqual([]);
		await ctx.close();
	}, 120_000);

	it('the slow day: 66 requests and 57.7 s, nothing lost; the slow query finds it', async () => {
		const { ctx, rows } = await week(dialect, 'slow');
		const r = rows.find((x) => x.day === SLOW_DAY)!;
		expect([r.requests, r.seconds, r.failed_pages, r.status]).toEqual([66, 57.7, 0, 'warn']);
		const outcome = await ctx.db.exec(`${runsSql(rows, dialect)}\n${QUERY}`);
		expect(outcome.ok).toBe(true);
		if (outcome.ok) {
			const slow = outcome.results.at(-1)!.rows;
			expect(slow.map((x) => [x[0], Number(x[1]), Number(x[2])])).toEqual([[SLOW_DAY, 57.7, 12.4]]);
		}
		await ctx.close();
	}, 120_000);

	it('the partial load: 48 statements failed on the last day, every count still looks fine', async () => {
		const { ctx, rows } = await week(dialect, 'partial');
		const r = rows[4];
		expect([r.status, r.statements_failed, r.teams, r.championships]).toEqual([
			'error',
			48,
			32,
			32
		]);
		expect(r.personnel).toBeGreaterThan(rows[3].personnel);
		expect(r.league_titles).toBe(96);
		await ctx.close();
	}, 120_000);

	it('the silent zero: every run looks normal, the titles are 0 until 2024', async () => {
		const { ctx, rows } = await week(dialect, 'silentZero');
		expect(rows.map((r) => r.league_titles)).toEqual([0, 0, 0, 0, 111]);
		expect(rows.map((r) => r.status)).toEqual(['warn', 'warn', 'warn', 'warn', 'ok']);
		expect(rows.map((r) => r.statements_failed)).toEqual([0, 0, 0, 0, 0]);
		await ctx.close();
	}, 120_000);
});

describe('the source changes how it counts', () => {
	it('Packers 13 → 4 → 13, Bears 9 → 1 → 9, Colts 2 → 5 → 2', async () => {
		const ctx = await nodeContext('sqlite');
		await ctx.db.reset();
		const of = async (team: string) => {
			const out: (number | null)[] = [];
			for (const d of DAYS)
				out.push(
					(await referenceRows(d, ctx)).championships.find((c) => c.team_name === team)
						?.league_championships ?? null
				);
			return out;
		};
		expect(await of('Green Bay Packers')).toEqual([13, 4, 4, 4, 13]);
		expect(await of('Chicago Bears')).toEqual([9, 9, 1, 9, 9]);
		expect(await of('Indianapolis Colts')).toEqual([2, 5, 2, 2, 4]);
		await ctx.close();
	}, 120_000);
});
