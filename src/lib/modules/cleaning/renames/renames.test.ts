// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROBUST, cloneConfig } from '#lib/etl/config.ts';
import { runTimeline, type DayResult } from '#lib/etl/pipeline.ts';
import { FRANCHISES } from '#lib/etl/load/sql.ts';
import { nodeContext, snapshotIndex } from '#lib/etl/testing.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DAYS,
	RENAMES,
	ROWS,
	UNCHANGED,
	querySql,
	setupSql,
	staleRows,
	teamCount,
	teamRows,
	type Mode
} from './example.ts';
import { python } from './python.ts';

const renamed = new Set(Object.keys(RENAMES).concat(Object.values(RENAMES)));

describe('renames example', () => {
	it('the days are the snapshot days', () => {
		expect([...DAYS]).toEqual(snapshotIndex.days.map((d) => d.day));
	});

	it('ROWS name each franchise as the NFL page did that day; 30 other names never change', () => {
		for (const day of DAYS) {
			const teams = snapshotIndex.days.find((d) => d.day === day)!.teams;
			const mine = ROWS.filter((r) => r.day === day).map((r) => r.team_name);
			expect(teams.filter((t) => renamed.has(t)).sort()).toEqual([...mine].sort());
			expect(teams.filter((t) => !renamed.has(t))).toHaveLength(UNCHANGED);
		}
		const others = (day: string) =>
			snapshotIndex.days.find((d) => d.day === day)!.teams.filter((t) => !renamed.has(t));
		for (const day of DAYS) expect(others(day)).toEqual(others(DAYS[0]));
	});

	it('RENAMES maps every old name to the name of today, as the pipeline’s franchise list', () => {
		for (const names of FRANCHISES) {
			const today = names.at(-1)!;
			for (const old of names.slice(0, -1)) expect(RENAMES[old]).toBe(today);
		}
		expect(Object.keys(RENAMES)).toHaveLength(3);
	});

	it('by name: 32 → 34 → 35 → 35 → 35 rows; 3 stale rows at the end', () => {
		expect(DAYS.map((d) => teamCount('name', d))).toEqual([32, 34, 35, 35, 35]);
		expect(staleRows('name', '2026-12-01').map((t) => t.team_name)).toEqual([
			'Oakland Raiders',
			'Washington Redskins',
			'Washington Football Team'
		]);
	});

	it('mapped: 32 rows on every day, one coach history per franchise', () => {
		expect(DAYS.map((d) => teamCount('mapped', d))).toEqual([32, 32, 32, 32, 32]);
		const washington = teamRows('mapped', '2026-12-01').find((t) => t.franchise === 'washington')!;
		expect(washington.team_name).toBe('Washington Commanders');
		expect(Object.values(washington.coaches)).toEqual([
			'Jay Gruden',
			'Ron Rivera',
			'Ron Rivera',
			'Dan Quinn',
			'Dan Quinn'
		]);
	});
});

describe.each(['postgres', 'sqlite'] as const)('renames on the real pipeline (%s)', (dialect) => {
	let ctx: Awaited<ReturnType<typeof nodeContext>>;
	const results: Partial<Record<'name' | 'franchise', DayResult[]>> = {};
	beforeAll(async () => {
		ctx = await nodeContext(dialect);
		for (const keyBy of ['name', 'franchise'] as const) {
			const config = cloneConfig(ROBUST);
			config.load.keyBy = keyBy;
			results[keyBy] = await runTimeline(config, [...DAYS], ctx);
			// the database still holds the last run: read what the lesson says about it
			if (keyBy === 'name') {
				const west = await ctx.db.exec(
					"SELECT t.team_name FROM conferences c JOIN teams t ON t.team_id = c.team_id WHERE c.conference = 'AFC' AND c.division = 'West' ORDER BY t.team_id"
				);
				afcWest = west.ok ? west.results[0].rows.map((r) => r[0] as string) : [];
			}
		}
	}, 120_000);
	afterAll(() => ctx.close());
	let afcWest: string[] = [];

	const mode: Record<'name' | 'franchise', Mode> = { name: 'name', franchise: 'mapped' };

	it('the teams table grows as teamCount() says', () => {
		for (const keyBy of ['name', 'franchise'] as const) {
			expect(results[keyBy]!.map((r) => r.tables.teams.rows.length)).toEqual(
				DAYS.map((d) => teamCount(mode[keyBy], d))
			);
		}
	});

	it('the head coaches of ROWS are what the pipeline extracted', () => {
		for (const [i, day] of DAYS.entries()) {
			const extract = results.name![i].trace.stages.find((s) => s.id === 'extract')!;
			const teams = extract.detail && 'teams' in extract.detail ? extract.detail.teams : [];
			for (const row of ROWS.filter((r) => r.day === day)) {
				expect(teams.find((t) => t.team_name === row.team_name)!.personnel.head_coach).toBe(
					row.head_coach
				);
			}
		}
	});

	it('keyed by name, the AFC West has 5 teams, one of them the Oakland Raiders', () => {
		expect(afcWest).toEqual([
			'Denver Broncos',
			'Kansas City Chiefs',
			'Los Angeles Chargers',
			'Oakland Raiders',
			'Las Vegas Raiders'
		]);
	});
});

describe('renames SQL', () => {
	const engines: Partial<Record<Runnable, Engine>> = {};
	beforeAll(async () => {
		engines.postgres = await createNodeEngine('postgres');
		engines.sqlite = await createNodeEngine('sqlite');
	});
	afterAll(async () => {
		for (const e of Object.values(engines)) await e?.close();
	});

	it.each(['postgres', 'sqlite'] as const)('%s: 5 teams by name, 2 mapped', async (dialect) => {
		const run = async (m: Mode) => {
			const outcome = await engines[dialect]!.exec(`${setupSql()}\n${querySql(m)}`);
			if (!outcome.ok) throw new Error(outcome.error);
			return outcome.results.at(-1)!.rows.map((r) => [r[0], Number(r[1])]);
		};
		expect(await run('name')).toEqual([
			['Oakland Raiders', 1],
			['Washington Redskins', 1],
			['Las Vegas Raiders', 4],
			['Washington Football Team', 1],
			['Washington Commanders', 3]
		]);
		expect(await run('mapped')).toEqual([
			['Las Vegas Raiders', 5],
			['Washington Commanders', 5]
		]);
	});
});

describe.skipIf(!hasVenvPython())('renames python', () => {
	it('by name: five groups; mapped: two, with the whole coach history', () => {
		const byName = runSnippet(python({ mode: 'name' }));
		expect(byName.trim().split('\n')).toHaveLength(7);
		const mapped = runSnippet(python({ mode: 'mapped' }));
		expect(mapped).toContain(
			'Las Vegas Raiders         5  2019-09-01  Jon Gruden → Josh McDaniels → Antonio Pierce → Klint Kubiak'
		);
		expect(mapped).toContain(
			'Washington Commanders     5  2019-09-01                          Jay Gruden → Ron Rivera → Dan Quinn'
		);
	});
});
