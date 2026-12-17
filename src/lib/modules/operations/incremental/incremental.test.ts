// The claims the lesson text makes about its example.
import { beforeAll, describe, expect, it } from 'vitest';
import { nodeContext, snapshotIndex } from '#lib/etl/testing.ts';
import type { Tables } from '#lib/etl/types.ts';
import { DAYS } from '#lib/explorer/presets.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { python } from './python.ts';
import { STEPS, changedPages, changes, plan, referenceRows, writtenTotal } from './example.ts';

const rows = {} as Record<string, Tables>;
beforeAll(async () => {
	const ctx = await nodeContext('sqlite');
	await ctx.db.reset();
	for (const day of DAYS) rows[day] = await referenceRows(day, ctx);
	await ctx.close();
}, 120_000);

const planOf = (i: number, s: 'full' | 'watermark' | 'hash') => {
	const { from, to } = STEPS[i];
	return plan(s, rows[from], rows[to], changedPages(snapshotIndex, from, to), 33);
};

describe('incremental', () => {
	it('every page has a new revision on every step: the watermark reloads everything', () => {
		for (const { from, to } of STEPS)
			expect(changedPages(snapshotIndex, from, to)).toHaveLength(33);
		for (let i = 0; i < 4; i++) expect(planOf(i, 'watermark')).toEqual(planOf(i, 'full'));
		expect(writtenTotal(planOf(0, 'full'))).toBe(128);
	});

	it('the row hash writes 56, 52, 66 and 75 of 128 rows; conferences only for new teams', () => {
		expect([0, 1, 2, 3].map((i) => writtenTotal(planOf(i, 'hash')))).toEqual([56, 52, 66, 75]);
		expect([0, 1, 2, 3].map((i) => planOf(i, 'hash').written.conferences)).toEqual([2, 1, 0, 0]);
		expect(planOf(1, 'hash').written).toEqual({
			teams: 8,
			conferences: 1,
			personnel: 26,
			championships: 17
		});
		for (let i = 0; i < 4; i++) expect(planOf(i, 'hash').fetched).toBe(33);
	});

	it('a hash sees every edit: the Patriots’ colors change case, then their coach changes', () => {
		const P = 'New England Patriots';
		const c = changes(rows['2019-09-01'], rows['2020-09-15'], 'teams').find((x) => x.team === P)!;
		expect(c.diffs).toEqual([
			{
				column: 'colors',
				from: 'Nautical blue, red, New Century silver, white',
				to: 'Navy blue, red, silver, white'
			}
		]);
		const d = changes(rows['2020-09-15'], rows['2022-09-01'], 'teams').find((x) => x.team === P)!;
		expect(d.diffs[0].to).toBe('Nautical blue, red, new century silver, white');
		const p = changes(rows['2022-09-01'], rows['2024-09-01'], 'personnel').find(
			(x) => x.team === P
		)!;
		expect(p.diffs.map((x) => [x.column, x.to])).toEqual([
			['head_coach', 'Jerod Mayo'],
			['general_manager', 'Eliot Wolf']
		]);
	});

	it('a hash also sees edits that do not matter: the Jets’ colors only change case', () => {
		const c = changes(rows['2019-09-01'], rows['2020-09-15'], 'teams');
		expect(c.find((x) => x.team === 'New York Jets')!.diffs).toEqual([
			{
				column: 'colors',
				from: 'Gotham green, Spotlight white, Stealth black',
				to: 'Gotham green, spotlight white, stealth black'
			}
		]);
	});

	it('new teams under a new name: Las Vegas Raiders and Washington Football Team on 2020', () => {
		const n = changes(rows['2019-09-01'], rows['2020-09-15'], 'teams').filter(
			(c) => c.kind === 'new'
		);
		expect(n.map((c) => c.team)).toEqual(['Las Vegas Raiders', 'Washington Football Team']);
	});
});

describe.skipIf(!hasVenvPython())('incremental python', () => {
	it('hashes find the same changed rows', () => {
		const { from, to } = STEPS[1];
		const out = runSnippet(
			python({ from, to, last: rows[from].championships, today: rows[to].championships })
		)
			.trim()
			.split('\n');
		const c = changes(rows[from], rows[to], 'championships');
		expect(out[0]).toBe(
			`${c.filter((x) => x.kind === 'changed').length} changed, 1 new, 15 unchanged`
		);
		expect(out[0]).toBe('16 changed, 1 new, 15 unchanged');
		expect(out.at(-1)).toBe('  new: Washington Commanders');
	});
});
