// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { nodeContext } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	BATCHES,
	CHAMPIONSHIPS,
	GLUED_LEAGUE,
	LATENCIES,
	gluedChampionshipsWritten,
	loadBulk,
	planBulk,
	prepare,
	roundTripMs,
	runTables,
	statementCount
} from './example.ts';
import { python } from './python.ts';

const FULL = { teams: 32, conferences: 32, personnel: 32, championships: 32 };

describe('the numbers in the text', () => {
	it('128 statements row by row, 32 / 16 / 4 in batches', () => {
		expect(BATCHES.map(statementCount)).toEqual([128, 32, 16, 4]);
	});
	it('round trips at 0.1 ms, 1 ms and 30 ms', () => {
		const ms = (b: number) => LATENCIES.map((l) => Math.round(roundTripMs(b, l.ms) * 10) / 10);
		expect(ms(1)).toEqual([12.8, 128, 3840]);
		expect(ms(32)).toEqual([0.4, 4, 120]);
	});
	it('glued: 10 bad rows; 22 / 8 / 0 / 0 championships get in', () => {
		expect(Object.keys(GLUED_LEAGUE)).toHaveLength(10);
		expect(BATCHES.map(gluedChampionshipsWritten)).toEqual([22, 8, 0, 0]);
	});
	it('the MySQL text uses VALUES ROW and column_0', () => {
		const tables = {
			teams: [],
			conferences: [],
			personnel: [],
			championships: [
				{
					team_name: 'Buffalo Bills',
					league_championships: 2,
					conference_championships: 4,
					division_championships: 15
				}
			]
		};
		const [sql] = planBulk(tables, 1, 'mysql').map((s) => s.sql);
		expect(sql).toContain("ROW('Buffalo Bills', 2, 4, 15)");
		expect(sql).toContain('CAST(v.column_1 AS SIGNED)');
		expect(sql).toContain('ON t.team_name = v.column_0');
	});
});

describe.each(['sqlite', 'postgres'] as const)('bulk loading on %s', (dialect) => {
	it('the run gives 32 rows per table; the embedded championships match it, clean and glued', async () => {
		const ctx = await nodeContext(dialect);
		await ctx.db.reset();
		const clean = await runTables(ctx, false);
		expect(Object.values(clean).map((t) => t.length)).toEqual([32, 32, 32, 32]);
		const row = (c: (typeof clean.championships)[number]) => [
			c.team_name,
			c.league_championships,
			c.conference_championships,
			c.division_championships
		];
		expect(clean.championships.map(row)).toEqual(CHAMPIONSHIPS);
		const glued = await runTables(ctx, true);
		expect(glued.championships.map(row)).toEqual(
			CHAMPIONSHIPS.map(([t, l, c, d]) => [t, GLUED_LEAGUE[t] ?? l, c, d])
		);
		await ctx.close();
	}, 120_000);

	it('every batch size loads the same 128 rows, with as many statements as the text says', async () => {
		const ctx = await nodeContext(dialect);
		await ctx.db.reset();
		const tables = await runTables(ctx, false);
		let reference: string | null = null;
		for (const batch of BATCHES) {
			await prepare(ctx);
			const r = await loadBulk(ctx, tables, batch);
			expect(r.statements).toHaveLength(statementCount(batch));
			expect(r.statements.every((s) => s.ok)).toBe(true);
			expect(r.counts).toEqual(FULL);
			const dump = await ctx.db
				.exec(`SELECT t.team_name, t.stadium, c.division, p.head_coach, ch.league_championships
FROM teams t JOIN conferences c USING (team_id) JOIN personnel p USING (team_id)
JOIN championships ch USING (team_id) ORDER BY t.team_name`);
			if (!dump.ok) throw new Error(dump.error);
			const text = JSON.stringify(dump.results[0].rows);
			reference ??= text;
			expect(text).toBe(reference);
		}
		await ctx.close();
	}, 120_000);

	it('glued text: the CHECK refuses 10 rows, and each takes its whole statement down', async () => {
		const ctx = await nodeContext(dialect);
		await ctx.db.reset();
		const tables = await runTables(ctx, true);
		for (const batch of BATCHES) {
			await prepare(ctx);
			const r = await loadBulk(ctx, tables, batch);
			const written = gluedChampionshipsWritten(batch);
			expect(r.counts).toEqual({ ...FULL, championships: written });
			const failed = r.statements.filter((s) => !s.ok);
			expect(failed.every((s) => s.table === 'championships')).toBe(true);
			expect(failed.flatMap((s) => s.teams)).toHaveLength(32 - written);
			expect(failed[0].error).toMatch(/check/i);
		}
		await ctx.close();
	}, 120_000);
});

describe.skipIf(!hasVenvPython())('bulk python', () => {
	const out = (batch: number, glued: boolean) =>
		runSnippet(python({ batch, glued })).trim().split('\n');
	it('executemany runs one INSERT per row; multi writes ceil(32 / chunksize)', () => {
		expect(out(8, false)).toEqual([
			'executemany, chunksize=None: 32 INSERTs, 32 rows in the table',
			'multi, chunksize=8: 4 INSERTs, 32 rows in the table'
		]);
		expect(out(1, false)[1]).toBe('multi, chunksize=1: 32 INSERTs, 32 rows in the table');
	});
	it('glued: to_sql runs in one transaction, so nothing stays', () => {
		expect(out(4, true)).toEqual([
			'a row broke the CHECK: to_sql rolled back its transaction',
			'executemany, chunksize=None: 2 INSERTs, 0 rows in the table',
			'a row broke the CHECK: to_sql rolled back its transaction',
			'multi, chunksize=4: 1 INSERTs, 0 rows in the table'
		]);
	});
});
