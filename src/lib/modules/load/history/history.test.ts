// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROBUST, cloneConfig } from '#lib/etl/config.ts';
import { runTimeline } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { CHANGES, DAYS, SHOWN, asOf, query, setupSql, versions } from './example.ts';
import { python } from './python.ts';

describe('history example', () => {
	it("CHANGES are what the 'changes' load keeps in personnel over five days", async () => {
		const ctx = await nodeContext('sqlite');
		const config = cloneConfig(ROBUST);
		config.load.personnel = 'changes';
		config.load.keyBy = 'franchise';
		const results = await runTimeline(config, [...DAYS], ctx);
		const { teams, personnel } = results.at(-1)!.tables;
		const name = new Map(teams.rows.map((r) => [r[0], r[1]]));
		const rows = personnel.rows.map((r) => [
			name.get(r[1]),
			String(r[6]).slice(0, 10),
			r[2],
			r[3],
			r[4],
			r[5]
		]);
		const byTeam = (rs: unknown[][]) =>
			[...rs].sort(
				(a, b) =>
					String(a[0]).localeCompare(String(b[0])) || String(a[1]).localeCompare(String(b[1]))
			);
		expect(byTeam(rows)).toEqual(byTeam(CHANGES as unknown as unknown[][]));
		expect(CHANGES).toHaveLength(121);
		await ctx.close();
	}, 120_000);

	it('the Patriots: three versions, the head coach on chosen days', () => {
		const v = versions('New England Patriots');
		expect(v.map((x) => [x.row[4], x.valid_from, x.valid_to])).toEqual([
			['Bill Belichick', '2019-09-01', '2024-09-01'],
			['Jerod Mayo', '2024-09-01', '2026-12-01'],
			['Mike Vrabel', '2026-12-01', null]
		]);
		expect(asOf('New England Patriots', '2025-06-01')!.row[4]).toBe('Jerod Mayo');
		expect(asOf('New England Patriots', '2019-01-01')).toBeNull();
		expect(SHOWN.map((t) => versions(t).length)).toEqual([1, 3, 5]);
		expect(new Set(CHANGES.map((r) => r[0])).size).toBe(32);
		expect(CHANGES.filter((r) => r[1] === DAYS[0])).toHaveLength(32);
	});
});

describe('history SQL', () => {
	const engines: Partial<Record<Runnable, Engine>> = {};
	beforeAll(async () => {
		engines.postgres = await createNodeEngine('postgres');
		engines.sqlite = await createNodeEngine('sqlite');
	});
	afterAll(async () => {
		for (const e of Object.values(engines)) await e?.close();
	});

	const days = [
		'2019-01-01',
		'2019-09-01',
		'2021-03-01',
		'2024-08-31',
		'2024-09-01',
		'2025-06-01',
		'2026-12-01',
		'2027-01-01'
	];

	it.each(['postgres', 'sqlite'] as const)('%s: the as-of query agrees with asOf', async (d) => {
		const engine = engines[d]!;
		const setup = await engine.exec(setupSql());
		if (!setup.ok) throw new Error(setup.error);
		for (const team of SHOWN)
			for (const day of days) {
				const r = await engine.exec(query(team, day));
				if (!r.ok) throw new Error(r.error);
				const expected = asOf(team, day);
				const rows = r.results[0].rows;
				expect(rows.length, `${team} ${day}`).toBe(expected ? 1 : 0);
				if (expected) {
					expect(rows[0][1]).toBe(expected.row[4]);
					expect(String(rows[0][3]).slice(0, 10)).toBe(expected.valid_from);
					expect(rows[0][4] === null ? null : String(rows[0][4]).slice(0, 10)).toBe(
						expected.valid_to
					);
				}
			}
	});
});

describe.skipIf(!hasVenvPython())('history python', () => {
	it('as of 2025-06-01: Reid, Mayo and the Raiders version of 2024', () => {
		const out = runSnippet(python({ day: '2025-06-01' }));
		const after = out.split('As of 2025-06-01')[1];
		const raiders = asOf('Las Vegas Raiders', '2025-06-01')!.row[4]!;
		for (const coach of ['Andy Reid', 'Jerod Mayo', raiders]) expect(after).toContain(coach);
		expect(after).not.toContain('Mike Vrabel');
	});
});
