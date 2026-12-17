// The claims the lesson text makes about its example. measure() writes no database, so one engine is
// enough; the Python panel's test is run in .venv.
import { beforeAll, describe, expect, it } from 'vitest';
import { nodeContext, parseHtml } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DAYS,
	PRODUCTION,
	changeIds,
	measure,
	rowsOf,
	runUnit,
	unitIds,
	verdict,
	type ChangeId,
	type Measured,
	type UnitId
} from './example.ts';
import { python } from './python.ts';

/** The unit test written for each bug. */
const DEDICATED: Record<Exclude<ChangeId, 'none'>, UnitId> = {
	caption: 'noCaption',
	markup: 'noHeaderClass',
	names: 'conferenceRow',
	silentZero: 'parens',
	noClean: 'footnote',
	glued: 'colonThenYears'
};

describe('unit tests', () => {
	it('all pass on the reference', () => {
		for (const u of unitIds) expect(runUnit(u, 'none', parseHtml).pass).toBe(true);
	});

	it('each bug fails the test written for it', () => {
		for (const [change, unit] of Object.entries(DEDICATED)) {
			expect(runUnit(unit, change as ChangeId, parseHtml).pass).toBe(false);
		}
		expect(runUnit('colonThenYears', 'glued', parseHtml).got).toBe('62001');
		expect(runUnit('parens', 'silentZero', parseHtml).got).toBe('0');
	});

	it('only the caption bug fails tests written for something else', () => {
		const failing = (c: ChangeId) => unitIds.filter((u) => !runUnit(u, c, parseHtml).pass);
		expect(failing('caption')).toEqual(['noCaption', 'footnote', 'conferenceRow']);
		for (const c of changeIds.filter((c) => c !== 'caption' && c !== 'none')) {
			expect(failing(c)).toEqual([DEDICATED[c as Exclude<ChangeId, 'none'>]]);
		}
	});
});

describe('golden and data tests', () => {
	let m: Measured;
	beforeAll(async () => {
		const ctx = await nodeContext('sqlite');
		await ctx.db.reset();
		m = await measure(ctx);
	}, 600000);

	const saved = DAYS.filter((d) => d !== PRODUCTION);
	const v = (c: ChangeId, units: readonly UnitId[] = []) => verdict(c, m, units, saved, parseHtml);

	it('the refactoring fails nothing', () => {
		expect(v('none', unitIds)).toEqual({ unit: [], golden: [], data: [] });
		for (const d of DAYS) expect(m.golden.none[d].rows).toBe(0);
	});

	it('the saved pages catch every bug but the glued text', () => {
		expect(Object.fromEntries(changeIds.map((c) => [c, v(c).golden.length]))).toEqual({
			none: 0,
			caption: 4,
			markup: 2,
			names: 3,
			silentZero: 4,
			noClean: 4,
			glued: 0
		});
		expect(m.golden.glued[PRODUCTION].rows).toBe(10);
		expect(m.golden.caption[PRODUCTION].rows).toBe(0);
	});

	it('the data tests on the production run catch only the glued text and the names', () => {
		expect(Object.fromEntries(changeIds.map((c) => [c, v(c).data]))).toEqual({
			none: [],
			caption: [],
			markup: [],
			names: [],
			silentZero: [],
			noClean: ['championship_range', 'has_established_year', 'has_stadium', 'has_head_coach'],
			glued: ['championship_range']
		});
		expect(m.data.glued.championship_range).toBe(10);
		expect(m.data.noClean.has_head_coach).toBe(10);
	});

	it('the glued counts have five digits; the uncleaned names keep * or †', async () => {
		const ctx = await nodeContext('sqlite');
		await ctx.db.reset();
		const glued = (await rowsOf('glued', PRODUCTION, ctx)).championships
			.map((r) => r.league_championships ?? 0)
			.filter((n) => n > 100);
		expect(glued).toHaveLength(10);
		for (const n of glued) expect(n >= 10000 && n < 100000).toBe(true);
		const names = (await rowsOf('noClean', PRODUCTION, ctx)).teams
			.map((r) => r.team_name)
			.filter((n) => /[*†]/.test(n));
		expect(names).toHaveLength(10);
	});

	it('first differences', () => {
		expect(m.golden.silentZero[DAYS[0]].first).toMatchObject({
			team: 'Buffalo Bills',
			column: 'league_championships',
			expected: 2,
			got: 0
		});
		expect(m.golden.names[DAYS[0]].first).toMatchObject({
			column: 'conference',
			got: 'American Football Conference'
		});
		expect(m.golden.noClean[DAYS[0]].first).toMatchObject({ got: 'Indianapolis Colts*' });
	});
});

describe.skipIf(!hasVenvPython())('python', () => {
	it('the unit test passes spaced and fails glued', async () => {
		expect(await runSnippet(python({ glued: false }))).toBe('passed\n');
		expect(await runSnippet(python({ glued: true }))).toBe('failed: expected 6, got 62001\n');
	});
});
