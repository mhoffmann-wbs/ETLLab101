// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runPipeline, type RunContext } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import type { Tables } from '#lib/etl/types.ts';
import { REFERENCE } from '#lib/explorer/presets.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	SCENARIOS,
	check,
	checkAll,
	ruleIds,
	rowsFor,
	scenarioIds,
	type RuleId,
	type ScenarioId
} from './example.ts';
import { python, rowsOf } from './python.ts';

/** Which checks fail on which run: the matrix the lesson fills. */
const FAILS: Record<ScenarioId, RuleId[]> = {
	clean: [],
	caption: ['count', 'aggregate'],
	markup: ['notNull', 'aggregate'],
	names: ['allowed'],
	glued: ['range'],
	silentZero: ['aggregate']
};

let ctx: RunContext & { close: () => Promise<void> };
const rows = {} as Record<ScenarioId, Tables>;

beforeAll(async () => {
	ctx = await nodeContext('sqlite');
	await ctx.db.reset();
	for (const id of scenarioIds) rows[id] = await rowsFor(id, ctx);
}, 120_000);
afterAll(() => ctx.close());

describe('rules', () => {
	it('each run fails exactly its checks', () => {
		for (const id of scenarioIds) {
			const failed = checkAll(rows[id])
				.filter((r) => r.failures.length > 0)
				.map((r) => r.rule);
			expect(failed, id).toEqual(FAILS[id]);
		}
	});

	it('every bug is caught; only the aggregate sees the silent zero', () => {
		for (const id of scenarioIds.filter((s) => s !== 'clean'))
			expect(FAILS[id].length).toBeGreaterThan(0);
		const catchers = ruleIds.filter((r) => FAILS.silentZero.includes(r));
		expect(catchers).toEqual(['aggregate']);
		// "almost every bug by a different one": the first catcher differs per run
		expect(new Set(scenarioIds.filter((s) => s !== 'clean').map((s) => FAILS[s][0])).size).toBe(5);
	});

	it('caption: no rows, so the row checks look at 0 rows and pass', () => {
		expect(rows.caption.teams).toHaveLength(0);
		for (const r of ['notNull', 'allowed', 'range'] as const) {
			expect(check(r, rows.caption)).toMatchObject({ checked: 0, failures: [] });
		}
		expect(check('count', rows.caption).measure).toBe(0);
	});

	it('silent zero: 32 values of 0, all in range, sum 0', () => {
		const league = rows.silentZero.championships.map((c) => c.league_championships);
		expect(league).toEqual(Array(32).fill(0));
		expect(SCENARIOS.silentZero.day).toBe('2024-09-01');
	});

	it('the other runs: 32 NULL coaches, 32 long names, 10 glued counts', () => {
		expect(check('notNull', rows.markup).failures).toHaveLength(32);
		expect(check('allowed', rows.names).failures).toHaveLength(32);
		expect(check('allowed', rows.names).failures[0].value).toBe('American Football Conference');
		const glued = check('range', rows.glued).failures;
		expect(glued).toHaveLength(10);
		expect(glued).toContainEqual({ team: 'New England Patriots', value: 62001 });
	});

	it('a range of 1–50 raises 6 false alarms on the good day', () => {
		const zeros = rows.clean.championships.filter((c) => c.league_championships === 0);
		expect(zeros).toHaveLength(6);
		expect(check('aggregate', rows.clean).measure).toBe(111);
	});

	it('the notebook’s stadium check fails for all 32 teams on every day up to 2024-09-01', async () => {
		await ctx.db.reset();
		for (const day of ['2019-09-01', '2020-09-15', '2022-09-01', '2024-09-01', '2026-12-01']) {
			const trace = await runPipeline(REFERENCE, day, ctx);
			const v = trace.stages.find((s) => s.id === 'validate');
			const n =
				v?.id === 'validate'
					? v.detail!.violations.filter((x) => x.rule === 'has_stadium').length
					: -1;
			expect(n, day).toBe(day < '2026' ? 32 : 0);
		}
	}, 120_000);
});

describe.skipIf(!hasVenvPython())('rules python', () => {
	const verdicts = (id: ScenarioId) => {
		const out = runSnippet(python({ rows: rowsOf(rows[id]), day: SCENARIOS[id].day }));
		const lines = out.split('\n').filter((l) => /^\w/.test(l));
		return Object.fromEntries(lines.map((l) => [l.slice(0, 10).trim(), l.slice(10).trim()]));
	};
	it('pandas agrees with the checks on every run', () => {
		const names: Record<RuleId, string> = {
			count: 'count',
			notNull: 'not null',
			allowed: 'allowed',
			range: 'range',
			aggregate: 'aggregate'
		};
		for (const id of scenarioIds) {
			const v = verdicts(id);
			for (const r of ruleIds)
				expect(v[names[r]].startsWith('FAIL'), `${id} ${r}`).toBe(FAILS[id].includes(r));
		}
	}, 120_000);
	it('caption: the row checks pass on 0 of 0 rows', () => {
		expect(verdicts('caption')['not null']).toBe('pass (0 of 0 rows)');
	});
	it('glued: 10 of 32 rows out of range', () => {
		expect(verdicts('glued')['range']).toBe('FAIL (10 of 32 rows)');
	});
});
