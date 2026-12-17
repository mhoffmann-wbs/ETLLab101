// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { nodeContext } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DEPS,
	downstream,
	measure,
	rerun,
	states,
	taskIds,
	topoOrder,
	total,
	type TaskId
} from './example.ts';
import { python } from './python.ts';

describe('dags', () => {
	it('a topological order puts every task after its dependencies', () => {
		const order = topoOrder();
		for (const t of taskIds)
			for (const d of DEPS[t]) expect(order.indexOf(d)).toBeLessThan(order.indexOf(t));
		expect(() => topoOrder({ ...DEPS, fetch_nfl: ['validate'] })).toThrow('cycle');
	});

	it('a failing fetch of the team pages skips everything after it', () => {
		const s = states(['fetch_teams']);
		expect(taskIds.filter((t) => s[t] === 'success')).toEqual(['fetch_nfl', 'extract_table']);
		expect(taskIds.filter((t) => s[t] === 'upstream_failed')).toHaveLength(7);
	});

	it('a failing load of personnel leaves its siblings alone; a failing load of teams skips all three', () => {
		const p = states(['load_personnel']);
		expect(taskIds.filter((t) => p[t] !== 'success')).toEqual(['load_personnel']);
		const t = states(['load_teams']);
		expect(taskIds.filter((x) => t[x] === 'upstream_failed')).toEqual([
			'load_conferences',
			'load_personnel',
			'load_championships'
		]);
		expect(downstream('validate')).toEqual([
			'validate',
			'load_teams',
			'load_conferences',
			'load_personnel',
			'load_championships'
		]);
	});

	it('the costs of a real run, and what a rerun saves', async () => {
		const ctx = await nodeContext('sqlite');
		const cost = await measure(ctx);
		await ctx.close();
		expect(cost.fetch_nfl).toEqual({ requests: 1, ms: 299, statements: 0 });
		expect(cost.fetch_teams.requests).toBe(32);
		expect(Math.round(cost.fetch_teams.ms / 100) / 10).toBe(12.1);
		expect(
			(['load_teams', 'load_conferences', 'load_personnel', 'load_championships'] as const).map(
				(t) => cost[t].statements
			)
		).toEqual([34, 32, 32, 32]);
		const all = total(rerun('all', states(['load_personnel'])), cost);
		expect([all.requests, all.statements]).toEqual([33, 130]);
		const only = total(rerun('failed', states(['load_personnel'])), cost);
		expect([only.requests, only.statements]).toEqual([0, 32]);
		const fetch = total(rerun('failed', states(['fetch_teams'])), cost);
		expect([fetch.requests, fetch.statements]).toEqual([32, 130]);
	}, 120_000);
});

describe.skipIf(!hasVenvPython())('dags python', () => {
	const run = (failing: TaskId[]) => {
		const lines = runSnippet(python({ failing })).trim().split('\n');
		const state = Object.fromEntries(
			lines.filter((l) => !l.startsWith('rerun')).map((l) => l.split(/\s+/) as [string, string])
		);
		return { state, rerun: lines.at(-1) };
	};
	it('graphlib gives the same states', () => {
		for (const failing of [
			['fetch_teams'],
			['load_personnel'],
			['load_teams', 'load_personnel']
		] as TaskId[][]) {
			expect(run(failing).state).toEqual(states(failing));
		}
		expect(run(['load_personnel']).rerun).toBe("rerun: ['load_personnel']");
	});
});
