// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROBUST } from '#lib/etl/config.ts';
import { extractTeamsTable } from '#lib/etl/extract/teamsTable.ts';
import { NFL_URL } from '#lib/etl/pipeline.ts';
import { snapshotIndex, snapshotPage } from '#lib/etl/testing.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { DAY, TABLE_ROWS, TEAMS, counts, hows, merge, querySql, setupSql } from './example.ts';
import { python } from './python.ts';

const MARKED = [
	'Indianapolis Colts*',
	'Tennessee Titans*',
	'Kansas City Chiefs*',
	'Las Vegas Raiders*',
	'Los Angeles Chargers*',
	'Washington Commanders*',
	'Chicago Bears*†',
	'Detroit Lions*',
	'Arizona Cardinals*†',
	'Los Angeles Rams*'
];

describe('merges example', () => {
	it('TABLE_ROWS are the table rows of the day, names as they are', () => {
		const rows = extractTeamsTable(snapshotPage(DAY, NFL_URL)!, {
			...ROBUST.extract,
			cleanNames: false
		}).rows;
		expect(TABLE_ROWS).toEqual(rows.map((r) => [r.conference, r.division, r.team_name]));
	});

	it('TEAMS are the 32 names the pipeline uses that day', () => {
		expect(TEAMS.map((t) => t.team_name)).toEqual(
			snapshotIndex.days.find((d) => d.day === DAY)!.teams
		);
	});

	it('10 names carry a mark; the same 10 on every snapshot day', () => {
		expect(TABLE_ROWS.map(([, , n]) => n).filter((n) => /[*†]/.test(n))).toEqual(MARKED);
		for (const { day, teams } of snapshotIndex.days) {
			const raw = extractTeamsTable(snapshotPage(day, NFL_URL)!, {
				...ROBUST.extract,
				cleanNames: false
			}).rows.map((r) => r.team_name!);
			expect(raw.filter((n) => !teams.includes(n))).toHaveLength(10);
		}
	});

	it('names as they are: inner 22, left 32 (10 without team_id), right 32, outer 42', () => {
		expect(counts(merge('inner', false))).toEqual({
			rows: 22,
			both: 22,
			left_only: 0,
			right_only: 0
		});
		expect(counts(merge('left', false))).toEqual({
			rows: 32,
			both: 22,
			left_only: 10,
			right_only: 0
		});
		expect(counts(merge('right', false))).toEqual({
			rows: 32,
			both: 22,
			left_only: 0,
			right_only: 10
		});
		expect(counts(merge('outer', false))).toEqual({
			rows: 42,
			both: 22,
			left_only: 10,
			right_only: 10
		});
		expect(
			merge('left', false)
				.filter((r) => r.team_id === null)
				.map((r) => r.team_name)
		).toEqual(MARKED);
	});

	it('cleaned first: every merge gives 32 matched rows', () => {
		for (const how of hows) {
			expect(counts(merge(how, true))).toEqual({ rows: 32, both: 32, left_only: 0, right_only: 0 });
		}
	});
});

describe('merges SQL', () => {
	const engines: Partial<Record<Runnable, Engine>> = {};
	beforeAll(async () => {
		engines.postgres = await createNodeEngine('postgres');
		engines.sqlite = await createNodeEngine('sqlite');
	});
	afterAll(async () => {
		for (const e of Object.values(engines)) await e?.close();
	});

	it.each(['postgres', 'sqlite'] as const)('%s: JOIN 22, LEFT JOIN 32 with 22 ids', async (d) => {
		const run = async (clean: boolean, how: 'inner' | 'left') => {
			const outcome = await engines[d]!.exec(`${setupSql(clean)}\n${querySql(how)}`);
			if (!outcome.ok) throw new Error(outcome.error);
			return outcome.results.at(-1)!.rows[0].map(Number);
		};
		expect(await run(false, 'inner')).toEqual([22, 22]);
		expect(await run(false, 'left')).toEqual([32, 22]);
		expect(await run(true, 'inner')).toEqual([32, 32]);
	});
});

describe.skipIf(!hasVenvPython())('merges python', () => {
	it.each(hows)('%s agrees with merge()', (how) => {
		for (const clean of [false, true]) {
			const out = runSnippet(python({ how, clean }));
			const c = counts(merge(how, clean));
			expect(out).toContain(`32 rows in, ${c.rows} rows out`);
			expect(out).toMatch(new RegExp(`both\\s+${c.both}\\n`));
			const listed = merge(how, clean)
				.filter((r) => r._merge !== 'both')
				.map((r) => r.team_name);
			const lines = out.split('\n').filter((l) => /_only$/.test(l.trim()));
			expect(lines.map((l) => l.trim().split(/\s{2,}/)[0])).toEqual(listed);
		}
	});
});

describe('merges claims in the text', () => {
	it('dropna(subset=[team_id]) after a left merge leaves the 22 rows of the inner merge', () => {
		const kept = merge('left', false).filter((r) => r.team_id !== null);
		expect(kept).toEqual(merge('inner', false));
		expect(kept).toHaveLength(22);
	});
});
