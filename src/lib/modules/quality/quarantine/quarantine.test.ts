// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { nodeContext } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { prepare, runDay, type Action, type Outcome, type Start } from './example.ts';
import { python } from './python.ts';

const GLUED = {
	'Miami Dolphins': 21972,
	'New England Patriots': 62001,
	'Baltimore Ravens': 22000,
	'Pittsburgh Steelers': 61974,
	'Denver Broncos': 31997,
	'Dallas Cowboys': 51971,
	'New Orleans Saints': 12009,
	'Tampa Bay Buccaneers': 22002,
	'San Francisco 49ers': 51981,
	'Seattle Seahawks': 22013
};
const TRUTH = [2, 6, 2, 6, 3, 5, 1, 2, 5, 2];
/** What the target holds for the ten teams after 2024-09-01: the Seahawks won again in 2026. */
const OF_2024 = [2, 6, 2, 6, 3, 5, 1, 2, 5, 1];

const run = async (dialect: 'sqlite' | 'postgres', start: Start, action: Action) => {
	const ctx = await nodeContext(dialect);
	await prepare(ctx, start);
	const outcome = await runDay(ctx, action);
	const replay = await runDay(ctx, 'fixed');
	await ctx.close();
	return { outcome, replay };
};
const targets = (o: Outcome) => o.rows.map((r) => r.target);

describe.each(['sqlite', 'postgres'] as const)('quarantine on %s', (dialect) => {
	it('the batch: ten glued counts, all caught by the range check', async () => {
		const { outcome } = await run(dialect, 'empty', 'warn');
		expect(Object.fromEntries(outcome.rows.map((r) => [r.team, r.batch]))).toEqual(GLUED);
		expect(outcome.rows.map((r) => r.truth)).toEqual(TRUTH);
		expect(outcome.violations.filter((v) => v.rule === 'championship_range')).toHaveLength(10);
		expect(outcome.violations).toHaveLength(10);
	}, 120_000);

	it('empty tables: warn loads 62001, quarantine leaves 22 rows, stop loads nothing', async () => {
		const warn = await run(dialect, 'empty', 'warn');
		expect(targets(warn.outcome)).toEqual(Object.values(GLUED));
		expect(warn.outcome.counts.championships).toBe(32);
		expect(warn.outcome.held).toEqual([]);

		const q = await run(dialect, 'empty', 'quarantine');
		expect(targets(q.outcome)).toEqual(Array(10).fill(null));
		expect(q.outcome.counts).toEqual({
			teams: 32,
			conferences: 32,
			personnel: 32,
			championships: 22
		});
		expect(q.outcome.held.map((h) => h.team)).toEqual(Object.keys(GLUED));
		expect(q.outcome.held[1]).toEqual({
			team: 'New England Patriots',
			column: 'league_championships',
			value: 62001,
			rule: 'championship_range',
			day: '2026-12-01'
		});

		const stop = await run(dialect, 'empty', 'stop');
		expect(stop.outcome.loaded).toBe(false);
		expect(stop.outcome.codes).toContain('stopped-by-validation');
		expect(stop.outcome.counts).toEqual({
			teams: 0,
			conferences: 0,
			personnel: 0,
			championships: 0
		});

		for (const r of [warn, q, stop]) {
			expect(targets(r.replay)).toEqual([]);
			expect(r.replay.counts.championships).toBe(32);
		}
	}, 120_000);

	it('after 2024: quarantine keeps the 2024 values (the Seahawks out of date), stop loses the whole day', async () => {
		const warn = await run(dialect, 'before', 'warn');
		expect(targets(warn.outcome)).toEqual(Object.values(GLUED));

		const q = await run(dialect, 'before', 'quarantine');
		expect(targets(q.outcome)).toEqual(OF_2024);
		expect(q.outcome.rows.filter((r) => r.target !== r.truth).map((r) => r.team)).toEqual([
			'Seattle Seahawks'
		]);
		expect(q.outcome.coach).toBe('Mike Vrabel');
		expect(q.outcome.counts).toEqual({
			teams: 32,
			conferences: 32,
			personnel: 57,
			championships: 32
		});

		const stop = await run(dialect, 'before', 'stop');
		expect(targets(stop.outcome)).toEqual(OF_2024);
		expect(stop.outcome.coach).toBe('Jerod Mayo');
		expect(stop.outcome.counts.personnel).toBe(32);

		for (const r of [warn, q, stop]) {
			expect(r.replay.rows).toEqual([]);
			expect(r.replay.held).toEqual([]);
			expect(r.replay.coach).toBe('Mike Vrabel');
			expect(r.replay.counts.personnel).toBe(57);
		}
	}, 120_000);
});

describe.skipIf(!hasVenvPython())('quarantine python', () => {
	const batch = [
		...Object.entries(GLUED).map(([team, league]) => ({ team, league })),
		{ team: 'Buffalo Bills', league: 2 }
	];
	const out = (action: Action) => runSnippet(python({ action, batch })).trim().split('\n');
	it('warn, quarantine and stop', () => {
		expect(out('warn')).toEqual([
			'warning: 10 rows out of range, loaded anyway',
			'11 rows go to the load'
		]);
		expect(out('quarantine')).toEqual([
			'10 rows quarantined, first lines of quarantine.csv:',
			'team_name,league_championships,rule,day',
			'Miami Dolphins,21972,championship_range,2026-12-01',
			'New England Patriots,62001,championship_range,2026-12-01',
			'1 rows go to the load'
		]);
		expect(out('stop')).toEqual([
			'stopped before the load: 10 rows out of range',
			'0 rows go to the load'
		]);
	});
});
