// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { ROBUST, cloneConfig } from '#lib/etl/config.ts';
import { runTimeline } from '#lib/etl/pipeline.ts';
import { nodeContext, snapshotIndex, wikiApi } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { DAYS, KEYS, changedOn, columns, distinct, teams, type Load } from './example.ts';
import { python } from './python.ts';

const SETTINGS: Record<Load, { strategy: 'replace' | 'upsert'; keyBy: 'name' | 'franchise' }> = {
	replace: { strategy: 'replace', keyBy: 'name' },
	upsertName: { strategy: 'upsert', keyBy: 'name' },
	upsertFranchise: { strategy: 'upsert', keyBy: 'franchise' }
};

describe('keys example', () => {
	it('the names are the ones on the NFL page each day', () => {
		for (const team of teams) {
			for (const row of KEYS[team]) {
				expect(snapshotIndex.days.find((d) => d.day === row.day)!.teams).toContain(row.team_name);
			}
		}
	});

	it('the saved API gives the same pageid for every name of a team', async () => {
		for (const day of DAYS) {
			const titles = teams.map((t) => KEYS[t].find((r) => r.day === day)!.team_name);
			const answer = (await wikiApi(day, {
				action: 'query',
				prop: 'revisions',
				titles: titles.join('|'),
				rvprop: 'content',
				rvslots: 'main',
				format: 'json',
				formatversion: '2'
			})) as { query: { pages: { title: string; pageid: number }[] } };
			for (const team of teams) {
				const row = KEYS[team].find((r) => r.day === day)!;
				expect(answer.query.pages.find((p) => p.title === row.team_name)!.pageid).toBe(row.pageid);
			}
		}
	});

	it.each(['postgres', 'sqlite'] as const)(
		'team_id is what the pipeline gives on %s',
		async (dialect) => {
			const ctx = await nodeContext(dialect);
			for (const load of Object.keys(SETTINGS) as Load[]) {
				const config = cloneConfig(ROBUST);
				Object.assign(config.load, SETTINGS[load]);
				const results = await runTimeline(config, [...DAYS], ctx);
				for (const team of teams) {
					KEYS[team].forEach((row, i) => {
						const found = results[i].tables.teams.rows.find((r) => r[1] === row.team_name);
						expect(Number(found![0])).toBe(row.team_id[load]);
					});
				}
			}
			await ctx.close();
		},
		120_000
	);

	it('Washington: 3 names, 1 pageid; ids 5 / 3 / 1 under replace / upsert by name / by franchise', () => {
		expect(columns.map((c) => distinct('washington', c))).toEqual([3, 3, 1, 5, 3, 1]);
		expect(changedOn('washington', 'team_name')).toEqual(['2020-09-15', '2022-09-01']);
		expect(changedOn('washington', 'upsertName')).toEqual(['2020-09-15', '2022-09-01']);
	});

	it('the Patriots never changed name, yet replace gives them a new id every run', () => {
		expect(columns.map((c) => distinct('patriots', c))).toEqual([1, 1, 1, 5, 1, 1]);
		expect(KEYS.patriots.map((r) => r.team_id.replace)).toEqual([3, 35, 67, 99, 131]);
	});

	it('the Raiders: 2 names, 1 pageid', () => {
		expect(columns.map((c) => distinct('raiders', c))).toEqual([2, 2, 1, 5, 2, 1]);
	});
});

describe.skipIf(!hasVenvPython())('keys python', () => {
	it.each(DAYS)('%s: the three pageids under that day’s names', (day) => {
		const lines = teams.map((t) => {
			const r = KEYS[t].find((k) => k.day === day)!;
			return `${String(r.pageid).padStart(6)}  ${r.team_name}`;
		});
		expect(runSnippet(python({ day }), day)).toBe(lines.join('\n') + '\n');
	});
});
