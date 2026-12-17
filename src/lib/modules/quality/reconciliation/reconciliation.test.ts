// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { nodeContext } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { QUERY, checks, runDays, sourceSql, type DayRecon, type PipelineId } from './example.ts';
import { python } from './python.ts';

const run = async (dialect: 'sqlite' | 'postgres', id: PipelineId) => {
	const ctx = await nodeContext(dialect);
	const days = await runDays(id, ctx);
	return { ctx, days };
};
const failing = (days: DayRecon[]) =>
	days.map((d) =>
		Object.entries(checks(d))
			.filter(([, ok]) => !ok)
			.map(([k]) => k)
	);

/** The names a run keyed by name leaves behind. */
const OLD_NAMES = ['Oakland Raiders', 'Washington Redskins', 'Washington Football Team'];

describe.each(['sqlite', 'postgres'] as const)('reconciliation on %s', (dialect) => {
	it('reference: balanced on every day', async () => {
		const { ctx, days } = await run(dialect, 'reference');
		expect(failing(days)).toEqual([[], [], [], [], []]);
		for (const d of days) {
			expect(d.source).toHaveLength(32);
			expect([d.fetched, d.target.teams, d.target.championships]).toEqual([32, 32, 32]);
		}
		await ctx.close();
	}, 120_000);

	it('keyed by name: every batch has 32 rows, the target grows to 34 and 35', async () => {
		const { ctx, days } = await run(dialect, 'byName');
		for (const d of days) expect(d.batch.teams).toBe(32);
		expect(days.map((d) => d.target.teams)).toEqual([32, 34, 35, 35, 35]);
		expect(days.map((d) => d.target.championships)).toEqual([32, 34, 35, 35, 35]);
		expect(days[1].extra).toEqual(['Oakland Raiders', 'Washington Redskins']);
		expect([...days[4].extra].sort()).toEqual([...OLD_NAMES].sort());
		expect(days.every((d) => d.missing.length === 0)).toBe(true);
		expect(failing(days)).toEqual([
			[],
			['teams', 'championships'],
			['teams', 'championships'],
			['teams', 'championships'],
			['teams', 'championships']
		]);

		// The SQL panel on the tables the last day left, with that day's source.
		const outcome = await ctx.db.exec(`${sourceSql(days[4].source, dialect)}\n${QUERY}`);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		const [counts, extra] = outcome.results.slice(-2);
		expect(counts.rows[0].map(Number)).toEqual([32, 35, 35]);
		expect(extra.rows.map((r) => r[1])).toEqual(OLD_NAMES);
		await ctx.close();
	}, 120_000);

	it('names not cleaned: 22 of 32 pages, 22 championships rows, extra teams with markers', async () => {
		const { ctx, days } = await run(dialect, 'noClean');
		expect(days.map((d) => d.fetched)).toEqual([22, 22, 22, 22, 22]);
		expect(days.map((d) => d.target.championships)).toEqual([22, 22, 22, 22, 22]);
		expect(days.map((d) => d.target.teams)).toEqual([32, 34, 35, 36, 36]);
		expect(failing(days)[0]).toEqual(['pages', 'championships']);
		expect(failing(days)[4]).toEqual(['pages', 'teams', 'championships']);
		expect(days[0].source.filter((n) => /[*†]/.test(n))).toHaveLength(10);
		expect(days[0].source).toContain('Chicago Bears*†');
		expect(days[3].source).toContain('Chicago Bears†');
		expect(days[3].extra).toContain('Chicago Bears*†');
		await ctx.close();
	}, 120_000);
});

describe.skipIf(!hasVenvPython())('reconciliation python', () => {
	it('an outer merge with an indicator names the extra keys', async () => {
		const ctx = await nodeContext('sqlite');
		const days = await runDays('byName', ctx);
		await ctx.close();
		const d = days[1];
		const out = runSnippet(python({ day: d.day, source: d.source, target: d.targetNames }))
			.trim()
			.split('\n');
		expect(out[0]).toBe('source: 32  target: 34');
		expect(out).toContain('both          32');
		expect(out).toContain('right_only     2');
		expect(out).toContain('left_only      0');
		expect(out.at(-2)).toBe("only in the target: ['Oakland Raiders', 'Washington Redskins']");
		expect(out.at(-1)).toBe('only in the source: []');
	}, 120_000);
});
