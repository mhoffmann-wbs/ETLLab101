// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROBUST, cloneConfig } from '#lib/etl/config.ts';
import { runPipeline, readTables } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	BEFORE,
	INCOMING,
	QUERY,
	TEAM,
	outcome,
	setupSql,
	statement,
	variants
} from './example.ts';
import { python } from './python.ts';

describe('upsert example', () => {
	it('BEFORE is the 2024 load, INCOMING the 2026 values', async () => {
		const ctx = await nodeContext('sqlite');
		await ctx.db.reset();
		const pick = async (day: string) => {
			await runPipeline(cloneConfig(ROBUST), day, ctx);
			return (await readTables(ctx.db)).teams.rows;
		};
		const y2024 = await pick('2024-09-01');
		expect(
			y2024.slice(0, 3).map((r) => ({
				team_id: r[0],
				team_name: r[1],
				stadium: r[4],
				mascot: r[7],
				website: r[8]
			}))
		).toEqual(BEFORE);
		const y2026 = (await pick('2026-12-01')).find((r) => r[1] === TEAM)!;
		expect({ stadium: y2026[4], website: y2026[8] }).toEqual(INCOMING);
		await ctx.close();
	}, 120_000);

	it('only update brings the new values and keeps team_id 3 and the mascot', () => {
		expect(variants.map((v) => outcome(v, true).failure)).toEqual([
			'unique',
			null,
			null,
			'foreign-key'
		]);
		expect(outcome('ignore', true).row.stadium).toBeNull();
		expect(outcome('update', true).row).toMatchObject({
			team_id: 3,
			stadium: 'Gillette Stadium',
			mascot: 'Pat Patriot'
		});
		expect(outcome('replace', false).row).toMatchObject({
			team_id: 4,
			stadium: 'Gillette Stadium',
			mascot: null
		});
	});
});

describe('upsert on the engines', () => {
	const engines: Partial<Record<Runnable, Engine>> = {};
	beforeAll(async () => {
		engines.postgres = await createNodeEngine('postgres');
		engines.sqlite = await createNodeEngine('sqlite');
	});
	afterAll(async () => {
		for (const e of Object.values(engines)) await e?.close();
	});

	it.each(['postgres', 'sqlite'] as const)(
		'%s: each variant does what outcome says',
		async (d) => {
			const engine = engines[d]!;
			for (const variant of variants) {
				for (const children of [true, false]) {
					const setup = await engine.exec(setupSql(children, d));
					if (!setup.ok) throw new Error(setup.error);
					const run = await engine.exec(statement(variant, d));
					const expected = outcome(variant, children);
					const label = `${variant} children=${children}`;
					expect(run.ok, label).toBe(expected.ok);
					if (!run.ok)
						expect(run.error, label).toMatch(
							expected.failure === 'unique' ? /unique|duplicate/i : /foreign key/i
						);
					const read = await engine.exec(QUERY);
					if (!read.ok) throw new Error(read.error);
					const [team_id, team_name, stadium, mascot, website] = read.results[0].rows[0];
					expect({ team_id: Number(team_id), team_name, stadium, mascot, website }, label).toEqual(
						expected.row
					);
				}
			}
		},
		60_000
	);
});

describe.skipIf(!hasVenvPython())('upsert python', () => {
	it.each([
		['insert', 'IntegrityError: UNIQUE constraint failed: teams.team_name'],
		['ignore', '3    None Pat Patriot https://www.patriots.com/'],
		['update', '3 Gillette Stadium Pat Patriot http://patriots.com'],
		['replace', '4 Gillette Stadium   None http://patriots.com']
	] as const)('%s', (variant, line) => {
		const out = runSnippet(python({ variant }));
		expect(out.split('\n').map((l) => l.trim().replace(/\s+/g, ' '))).toContain(
			line.replace(/\s+/g, ' ')
		);
	});
});
