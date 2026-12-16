// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROBUST, cloneConfig } from '#lib/etl/config.ts';
import { runPipeline, readTables } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import { schemaScript } from '#lib/sql/dataset/index.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	COUNT_QUERY,
	DAY,
	SAFE_EMPTY,
	SAFE_LOAD,
	TABLES,
	TEAMS,
	apply,
	applyAll,
	deleteSql,
	initial,
	insertSql,
	styles,
	type Style,
	type Table
} from './example.ts';
import { python } from './python.ts';

type Step = { kind: 'insert' | 'delete'; table: Table };
const load = (order: readonly Table[]): Step[] => order.map((table) => ({ kind: 'insert', table }));
const empty = (order: readonly Table[]): Step[] =>
	order.map((table) => ({ kind: 'delete', table }));
const CHILDREN_FIRST: Table[] = ['conferences', 'personnel', 'championships', 'teams'];

describe('load-order example', () => {
	it('TEAMS are what the pipeline loads on 2026-12-01', async () => {
		const ctx = await nodeContext('sqlite');
		await ctx.db.reset();
		await runPipeline(cloneConfig(ROBUST), DAY, ctx);
		const t = await readTables(ctx.db);
		for (const team of TEAMS) {
			const row = t.teams.rows.find((r) => r[1] === team.team_name)!;
			const id = row[0];
			expect(row[4]).toBe(team.stadium);
			expect(t.conferences.rows.find((r) => r[0] === id)!.slice(1)).toEqual([
				team.conference,
				team.division
			]);
			expect(t.personnel.rows.filter((r) => r[1] === id).at(-1)![4]).toBe(team.head_coach);
			expect(t.championships.rows.find((r) => r[0] === id)![1]).toBe(team.league_championships);
		}
		await ctx.close();
	}, 120_000);

	it('parents first loads everything, in both styles', () => {
		for (const style of styles) {
			const { outcomes } = applyAll(initial(), load(SAFE_LOAD), style);
			expect(outcomes.map((o) => o.rows)).toEqual([2, 2, 2, 2]);
		}
	});

	it('children first: ids fail on the foreign key, lookups insert 0 rows without an error', () => {
		const ids = applyAll(initial(), load(CHILDREN_FIRST), 'ids').outcomes;
		expect(ids.map((o) => o.failure)).toEqual(['foreign-key', 'foreign-key', 'foreign-key', null]);
		const lookup = applyAll(initial(), load(CHILDREN_FIRST), 'lookup').outcomes;
		expect(lookup.map((o) => [o.ok, o.rows])).toEqual([
			[true, 0],
			[true, 0],
			[true, 0],
			[true, 2]
		]);
	});

	it('emptying parents first fails; children first works, and then ids 1 and 2 are gone', () => {
		const loaded = applyAll(initial(), load(SAFE_LOAD), 'ids').state;
		expect(apply(loaded, 'delete', 'teams', 'ids').outcome.failure).toBe('foreign-key');
		const emptied = applyAll(loaded, empty(SAFE_EMPTY), 'ids');
		expect(emptied.outcomes.every((o) => o.ok)).toBe(true);
		const again = applyAll(emptied.state, load(SAFE_LOAD), 'ids');
		expect(again.state.rows.teams).toEqual([3, 4]);
		expect(again.outcomes.map((o) => o.failure)).toEqual([
			null,
			'foreign-key',
			'foreign-key',
			'foreign-key'
		]);
		const lookup = applyAll(emptied.state, load(SAFE_LOAD), 'lookup');
		expect(lookup.outcomes.map((o) => o.rows)).toEqual([2, 2, 2, 2]);
	});

	it('loading twice: teams and the one-per-team tables refuse, personnel takes the rows again', () => {
		const loaded = applyAll(initial(), load(SAFE_LOAD), 'lookup').state;
		const twice = applyAll(loaded, load(SAFE_LOAD), 'lookup').outcomes;
		expect(twice.map((o) => o.failure)).toEqual(['unique', 'unique', null, 'unique']);
	});
});

/** A fixed pseudo-random sequence, so the engines see orders nobody wrote by hand. */
function randomSteps(seed: number, n: number): Step[] {
	let s = seed;
	const next = () => (s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
	return Array.from({ length: n }, () => ({
		kind: next() < 0.6 ? 'insert' : 'delete',
		table: TABLES[Math.floor(next() * TABLES.length)]
	}));
}

describe('load-order on the engines', () => {
	const engines: Partial<Record<Runnable, Engine>> = {};
	beforeAll(async () => {
		engines.postgres = await createNodeEngine('postgres');
		engines.sqlite = await createNodeEngine('sqlite');
	});
	afterAll(async () => {
		for (const e of Object.values(engines)) await e?.close();
	});

	const sequences: Step[][] = [
		load(SAFE_LOAD),
		load(CHILDREN_FIRST),
		[...load(SAFE_LOAD), ...empty(SAFE_LOAD), ...empty(SAFE_EMPTY), ...load(SAFE_LOAD)],
		[...load(SAFE_LOAD), ...load(SAFE_LOAD)],
		...[1, 2, 3, 4, 5, 6].map((seed) => randomSteps(seed, 14))
	];

	it.each(['postgres', 'sqlite'] as const)(
		'%s: every statement does what apply says',
		async (d) => {
			const engine = engines[d]!;
			for (const style of styles as readonly Style[]) {
				for (const steps of sequences) {
					const reset = await engine.exec(
						`${[...SAFE_EMPTY].map((t) => `DROP TABLE IF EXISTS ${t};`).join('\n')}\n${schemaScript(d)}`
					);
					if (!reset.ok) throw new Error(reset.error);
					let state = initial();
					for (const step of steps) {
						const sql =
							step.kind === 'insert' ? insertSql(step.table, style, d) : deleteSql(step.table);
						const outcome = await engine.exec(sql);
						const expected = apply(state, step.kind, step.table, style);
						state = expected.state;
						const label = `${style} ${step.kind} ${step.table}`;
						expect(outcome.ok, label).toBe(expected.outcome.ok);
						if (outcome.ok)
							expect(outcome.results[0].rowsAffected, label).toBe(expected.outcome.rows);
						else
							expect(outcome.error, label).toMatch(
								expected.outcome.failure === 'foreign-key' ? /foreign key/i : /unique|duplicate/i
							);
					}
					const counts = await engine.exec(COUNT_QUERY);
					if (!counts.ok) throw new Error(counts.error);
					expect(counts.results[0].rows.map((r) => Number(r[1]))).toEqual(
						TABLES.map((t) => state.rows[t].length)
					);
				}
			}
		},
		120_000
	);
});

describe.skipIf(!hasVenvPython())('load-order python', () => {
	it('parents first: every table gets its 2 rows', () => {
		const out = runSnippet(python({ order: SAFE_LOAD }));
		expect(out).toContain('championships: 2 rows');
		expect(out.trim().split('\n').at(-1)!.trim().split(/\s+/)).toEqual(['2', '2', '2', '2']);
	});
	it('children first: IntegrityError for the three child tables', () => {
		const out = runSnippet(python({ order: CHILDREN_FIRST }));
		expect(out).toContain('conferences: IntegrityError: FOREIGN KEY constraint failed');
		expect(out.trim().split('\n').at(-1)!.trim().split(/\s+/)).toEqual(['2', '0', '0', '0']);
	});
});
