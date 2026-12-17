// The scoreboard on both engines: every setup over all days, against the reference. What it shows
// for each scenario is the scenario's lesson, and nothing else.
import { afterAll, describe, expect, it } from 'vitest';
import { runTimeline, type DayResult } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import { diff, score, view, type ScoreRow } from './compare.ts';
import { DAYS, SETUPS } from './presets.ts';

describe.each(['postgres', 'sqlite'] as const)('scoreboard on %s', (dialect) => {
	const ready = nodeContext(dialect);
	afterAll(async () => (await ready).close());

	let rows: Record<string, ScoreRow>;
	it('runs every setup in its own World', async () => {
		const runs: DayResult[][] = [];
		for (const setup of SETUPS) {
			if (setup.events.length === 0) {
				runs.push(await runTimeline(setup.config, [...DAYS], await ready));
				continue;
			}
			const ctx = await nodeContext(dialect, setup.events);
			runs.push(await runTimeline(setup.config, [...DAYS], ctx));
			await ctx.close();
		}
		const reference = runs[0].map((r) => view(r.tables));
		rows = Object.fromEntries(SETUPS.map((s, i) => [s.id, score(s, runs[i], reference)]));
		expect(rows.reference.right).toBe(5);
	}, 120_000);

	it('scores each scenario by its lesson', () => {
		const right = (id: string) => rows[id].days.map((d) => d.distance === 0);
		const empty = (id: string) => rows[id].days.map((d) => d.empty);
		// Built for today: empty until 2026; then every value is right, but the personnel history
		// of the earlier days is missing.
		expect(empty('today')).toEqual([true, true, true, true, false]);
		const today = rows.today.days[4].diff;
		expect([today.cells.length, today.onlyA.length]).toEqual([0, 0]);
		expect(today.onlyB.length).toBeGreaterThan(0);
		expect(today.onlyB.every((r) => r.table === 'personnel')).toBe(true);
		// The 403 wall: empty every day, one request a day.
		expect(empty('wall-403')).toEqual([true, true, true, true, true]);
		expect(rows['wall-403'].requests).toBe(5);
		// 62001: the 10 glued league counts are the only difference on the last day.
		const glued = rows['glued-62001'].days[4].diff;
		expect(glued.cells).toHaveLength(10);
		expect(new Set(glued.cells.map((c) => c.column))).toEqual(new Set(['league_championships']));
		expect(glued.cells.find((c) => c.team === 'New England Patriots')).toMatchObject({
			a: 62001,
			b: 6
		});
		// The silent zero: wrong until 2024, right on the last day.
		expect(right('silent-zero')).toEqual([false, false, false, false, true]);
		// Label drift: colors wrong until 2024; the NULL owners stay in the personnel history.
		expect(rows['label-drift'].days[4].diff.cells).toHaveLength(0);
		expect(rows['label-drift'].days[4].distance).toBeGreaterThan(0);
		// The rename: from 2020 on, rows of the old names that the reference does not have.
		expect(rows.rename.days[0].distance).toBe(0);
		expect(rows.rename.days[4].diff.onlyA.filter((r) => r.table === 'teams')).toHaveLength(3);
		// Coach carousel: the latest values are right, the lost history is what is off.
		const carousel = rows['coach-carousel'].days[4].diff;
		expect(carousel.cells).toHaveLength(0);
		expect(carousel.onlyA).toHaveLength(0);
		expect(carousel.onlyB.every((r) => r.table === 'personnel')).toBe(true);
		expect(
			carousel.onlyB
				.filter((r) => r.team === 'New England Patriots')
				.map((r) => r.values.head_coach)
		).toEqual(['Bill Belichick', 'Jerod Mayo']);
		// Run it twice: right on the first day only.
		expect(right('run-twice')).toEqual([true, false, false, false, false]);
		// Partial failure: right until the drop on the last day.
		expect(right('partial-failure')).toEqual([true, true, true, true, false]);
	});
});

it('a diff of a view with itself is empty', async () => {
	const ctx = await nodeContext('sqlite');
	const [r] = await runTimeline(SETUPS[0].config, [DAYS[0]], ctx);
	await ctx.close();
	const v = view(r.tables);
	expect(diff(v, v)).toEqual({ cells: [], onlyA: [], onlyB: [] });
	expect(v.teams.size).toBe(32);
});
