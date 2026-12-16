// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROBUST, cloneConfig } from '#lib/etl/config.ts';
import { runTimeline } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { TABLE_ROWS } from '../merges/example.ts';
import { cleanTeamName } from '#lib/etl/extract/teamsTable.ts';
import {
	DAYS,
	QUERY,
	SHOWN,
	personnelChanges,
	repeatedCells,
	repeats,
	setupSql,
	totals,
	wideRows
} from './example.ts';
import { python } from './python.ts';

describe('normalise example', () => {
	it('the shown teams sit in the conference and division the page gives them', () => {
		for (const [team, where] of Object.entries(SHOWN)) {
			const row = TABLE_ROWS.find(([, , n]) => cleanTeamName(n) === team)!;
			expect([row[0], row[1]]).toEqual([where.conference, where.division]);
		}
	});

	it('totals: wide grows by 32 a run; personnel 32 → 49 → 75 → 96 → 121, as the pipeline', async () => {
		expect([1, 2, 3, 4, 5].map((n) => totals(n).wide)).toEqual([32, 64, 96, 128, 160]);
		expect([1, 2, 3, 4, 5].map((n) => totals(n).personnel)).toEqual([32, 49, 75, 96, 121]);
		const ctx = await nodeContext('sqlite');
		const config = cloneConfig(ROBUST);
		config.load.keyBy = 'franchise';
		const results = await runTimeline(config, [...DAYS], ctx);
		expect(results.map((r) => r.tables.personnel.rows.length)).toEqual([32, 49, 75, 96, 121]);
		expect(results.map((r) => r.tables.teams.rows.length)).toEqual([32, 32, 32, 32, 32]);
		expect(results.map((r) => r.tables.conferences.rows.length)).toEqual([32, 32, 32, 32, 32]);
		await ctx.close();
	}, 120_000);

	it('after five runs, 754 of 1120 wide cells only repeat the run before', () => {
		expect(repeatedCells(5)).toEqual({ repeated: 754, cells: 1120 });
		expect(repeatedCells(1).repeated).toBe(0);
	});

	it('the Chiefs: 5 wide rows, 1 personnel row; the Patriots: 5 and 3 (2024, 2026)', () => {
		expect(personnelChanges(5, 'Kansas City Chiefs')).toHaveLength(1);
		expect(personnelChanges(5, 'New England Patriots').map((r) => r[1])).toEqual([
			'2019-09-01',
			'2024-09-01',
			'2026-12-01'
		]);
		const rows = wideRows(5);
		expect(rows).toHaveLength(10);
		const chiefs = rows
			.map((r, i) => [r, i] as const)
			.filter(([r]) => r.team_name === 'Kansas City Chiefs');
		// every later Chiefs cell repeats, except the date
		for (const [, i] of chiefs.slice(1)) {
			expect(repeats(rows, i, 'head_coach')).toBe(true);
			expect(repeats(rows, i, 'extraction_date')).toBe(false);
		}
	});
});

describe('normalise SQL', () => {
	const engines: Partial<Record<Runnable, Engine>> = {};
	beforeAll(async () => {
		engines.postgres = await createNodeEngine('postgres');
		engines.sqlite = await createNodeEngine('sqlite');
	});
	afterAll(async () => {
		for (const e of Object.values(engines)) await e?.close();
	});

	it.each(['postgres', 'sqlite'] as const)(
		'%s: the JOIN gives back 4 rows, one per state',
		async (d) => {
			const outcome = await engines[d]!.exec(`${setupSql()}\n${QUERY}`);
			if (!outcome.ok) throw new Error(outcome.error);
			expect(outcome.results.at(-1)!.rows.map((r) => [r[0], r[3], r[5]])).toEqual([
				['Kansas City Chiefs', 'Andy Reid', '2019-09-01'],
				['New England Patriots', 'Bill Belichick', '2019-09-01'],
				['New England Patriots', 'Jerod Mayo', '2024-09-01'],
				['New England Patriots', 'Mike Vrabel', '2026-12-01']
			]);
		}
	);
});

describe.skipIf(!hasVenvPython())('normalise python', () => {
	it('1 run: 2 wide rows, 2 personnel; 5 runs: 10 wide rows, 4 personnel', () => {
		expect(runSnippet(python({ runs: 1 })).split('\n')[0]).toBe(
			'wide: 2 rows | teams: 2 | conferences: 2 | personnel: 2'
		);
		const out = runSnippet(python({ runs: 5 }));
		expect(out.split('\n')[0]).toBe('wide: 10 rows | teams: 2 | conferences: 2 | personnel: 4');
		expect(out).toContain('Mike Vrabel');
	});
});
