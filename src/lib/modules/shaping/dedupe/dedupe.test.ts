// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROBUST, cloneConfig } from '#lib/etl/config.ts';
import { runTimeline } from '#lib/etl/pipeline.ts';
import { nodeContext, snapshotIndex } from '#lib/etl/testing.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DAYS,
	QUERY,
	ROWS,
	SHOWN,
	dedupe,
	dedupeLast,
	keptCount,
	setupSql,
	tableRows
} from './example.ts';
import { python } from './python.ts';

describe('dedupe example', () => {
	it('ROWS are what five appending runs leave in personnel (both engines)', async () => {
		expect([...DAYS]).toEqual(snapshotIndex.days.map((d) => d.day));
		for (const dialect of ['postgres', 'sqlite'] as const) {
			const ctx = await nodeContext(dialect);
			const config = cloneConfig(ROBUST);
			config.load.personnel = 'append';
			config.load.keyBy = 'franchise';
			const results = await runTimeline(config, [...DAYS], ctx);
			const { teams, personnel } = results.at(-1)!.tables;
			const name = new Map(teams.rows.map((r) => [r[0], r[1]]));
			expect(
				personnel.rows.map((r) => [
					name.get(r[1]),
					String(r[6]).slice(0, 10),
					r[2],
					r[3],
					r[4],
					r[5]
				])
			).toEqual(ROWS);
			expect(personnel.rows.map((r) => Number(r[0]))).toEqual(ROWS.map((_, i) => i + 1));
			await ctx.close();
		}
	}, 120_000);

	it('five days: no row is an exact duplicate, 121 distinct states of 160', () => {
		expect(keptCount('history', 'all')).toBe(160);
		expect(keptCount('history', 'noId')).toBe(160);
		expect(keptCount('history', 'content')).toBe(121);
	});

	it('the same day twice: the id makes 64 rows unique; without it 32', () => {
		expect(keptCount('rerun', 'all')).toBe(64);
		expect(keptCount('rerun', 'noId')).toBe(32);
		expect(keptCount('rerun', 'content')).toBe(32);
	});

	it('the shown teams: Chiefs 5 → 1, Patriots 5 → 3, Raiders 5 → 5', () => {
		const kept = (team: string) =>
			dedupe(tableRows('history'), 'content')
				.filter((k) => k.db.row[0] === team)
				.map((k) => k.kept);
		expect(SHOWN.map((t) => kept(t).filter(Boolean).length)).toEqual([1, 3, 5]);
		expect(kept('New England Patriots')).toEqual([true, false, false, true, true]);
	});

	it('no team returns to an earlier state, so "distinct" equals "changed since the last run"', () => {
		const last = new Map<string, string>();
		let changes = 0;
		for (const [team, , ...people] of ROWS) {
			const sig = JSON.stringify(people);
			if (last.get(team) !== sig) changes++;
			last.set(team, sig);
		}
		expect(changes).toBe(keptCount('history', 'content'));
	});
});

describe('dedupe SQL', () => {
	const engines: Partial<Record<Runnable, Engine>> = {};
	beforeAll(async () => {
		engines.postgres = await createNodeEngine('postgres');
		engines.sqlite = await createNodeEngine('sqlite');
	});
	afterAll(async () => {
		for (const e of Object.values(engines)) await e?.close();
	});

	it.each(['postgres', 'sqlite'] as const)(
		'%s: DISTINCT agrees with drop_duplicates',
		async (d) => {
			for (const scenario of ['history', 'rerun'] as const) {
				const outcome = await engines[d]!.exec(`${setupSql(scenario)}\n${QUERY}`);
				if (!outcome.ok) throw new Error(outcome.error);
				expect(outcome.results.at(-1)!.rows[0].map(Number)).toEqual([
					tableRows(scenario).length,
					keptCount(scenario, 'content')
				]);
			}
		}
	);
});

describe.skipIf(!hasVenvPython())('dedupe python', () => {
	it.each([
		['history', 'all', '10 rows, 10 kept'],
		['history', 'noId', '10 rows, 10 kept'],
		['history', 'content', '10 rows, 4 kept'],
		['rerun', 'all', '4 rows, 4 kept'],
		['rerun', 'noId', '4 rows, 2 kept'],
		['rerun', 'content', '4 rows, 2 kept']
	] as const)('%s / %s: %s', (scenario, key, first) => {
		expect(runSnippet(python({ scenario, key })).split('\n')[0]).toBe(first);
	});
});

describe('dedupe keep=last', () => {
	it("keep='last' keeps the newest copy: the Chiefs 2026-12-01, the Patriots' first state 2022-09-01", () => {
		const kept = (team: string) =>
			dedupeLast(tableRows('history'), 'content')
				.filter((k) => k.kept && k.db.row[0] === team)
				.map((k) => [k.db.personnel_id, k.db.row[1]]);
		expect(kept('Kansas City Chiefs')).toEqual([[142, '2026-12-01']]);
		expect(kept('New England Patriots')).toEqual([
			[67, '2022-09-01'],
			[99, '2024-09-01'],
			[131, '2026-12-01']
		]);
		expect(keptCount('history', 'content')).toBe(
			dedupeLast(tableRows('history'), 'content').filter((k) => k.kept).length
		);
	});
});
