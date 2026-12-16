// The claims the lesson text makes: three runs on 2026-12-01 into an empty database, on both engines.
import { afterAll, describe, expect, it } from 'vitest';
import { nodeContext } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { runOnce, verdict, type RunRecord, type Strategy } from './example.ts';
import { python } from './python.ts';

const counts = (teams: number, personnel = 32) => ({
	teams,
	conferences: 32,
	personnel,
	championships: 32
});
const rec = (over: Partial<RunRecord> & { run: number }): RunRecord => ({
	status: 'ok',
	codes: [],
	error: null,
	counts: counts(32),
	minId: 1,
	maxId: 32,
	...over
});

describe.each(['postgres', 'sqlite'] as const)('three runs on %s', (dialect) => {
	const ready = nodeContext(dialect);
	afterAll(async () => (await ready).close());

	async function three(strategy: Strategy) {
		const ctx = await ready;
		await ctx.db.reset();
		const runs: RunRecord[] = [];
		for (const n of [1, 2, 3]) runs.push(await runOnce(ctx, strategy, n));
		return runs;
	}

	it('append: run 1 fills 32 rows per table, runs 2 and 3 fail on the first INSERT and add nothing', async () => {
		const [r1, r2, r3] = await three('append');
		expect(r1.status).toBe('ok');
		expect(r1.counts).toEqual(counts(32));
		for (const r of [r2, r3]) {
			expect(r.status).toBe('error');
			expect(r.codes).toEqual(['statement-failed', 'partial-load']);
			expect(r.counts).toEqual(counts(32));
			expect([r.minId, r.maxId]).toEqual([1, 32]);
		}
		expect(verdict([r1, r2])).toEqual({ kind: 'failed', run: 2, duplicate: true });
	}, 60_000);

	it('replace: every run is ok and the counts stay 32, but the team ids move to 33-64 and 65-96', async () => {
		const runs = await three('replace');
		for (const r of runs) {
			expect(r.status).toBe('ok');
			expect(r.counts).toEqual(counts(32));
		}
		expect(runs.map((r) => [r.minId, r.maxId])).toEqual([
			[1, 32],
			[33, 64],
			[65, 96]
		]);
		expect(verdict(runs.slice(0, 2))).toEqual({ kind: 'ids', run: 2 });
	}, 60_000);

	it('upsert with personnel appended: no error, personnel grows 32, 64, 96', async () => {
		const runs = await three('upsert-append');
		expect(runs.map((r) => r.status)).toEqual(['ok', 'ok', 'ok']);
		expect(runs.map((r) => r.counts.personnel)).toEqual([32, 64, 96]);
		for (const r of runs) {
			expect([r.counts.teams, r.counts.conferences, r.counts.championships]).toEqual([32, 32, 32]);
			expect([r.minId, r.maxId]).toEqual([1, 32]);
		}
		expect(verdict(runs.slice(0, 2))).toEqual({
			kind: 'grew',
			run: 2,
			table: 'personnel',
			by: 32
		});
	}, 60_000);

	it('upsert with personnel only on changes: every run ok, 32 rows, ids 1-32', async () => {
		const runs = await three('upsert-changes');
		for (const r of runs) {
			expect(r.status).toBe('ok');
			expect(r.counts).toEqual(counts(32));
			expect([r.minId, r.maxId]).toEqual([1, 32]);
		}
		expect(verdict(runs.slice(0, 2))).toEqual({ kind: 'idempotent', run: 2 });
		expect(verdict(runs)).toEqual({ kind: 'idempotent', run: 3 });
	}, 60_000);
});

describe('verdict', () => {
	it('has none before run 2', () => {
		expect(verdict([])).toBeNull();
		expect(verdict([rec({ run: 1 })])).toBeNull();
	});
	it('names the table that grew', () => {
		const v = verdict([rec({ run: 1 }), rec({ run: 2, counts: counts(32, 64) })]);
		expect(v).toEqual({ kind: 'grew', run: 2, table: 'personnel', by: 32 });
	});
	it('words a failure with the unique key only for a duplicate', () => {
		const failed = (error: string) =>
			verdict([rec({ run: 1 }), rec({ run: 2, status: 'error', error })]);
		expect(failed('UNIQUE constraint failed: teams.team_name')).toMatchObject({ duplicate: true });
		expect(failed('duplicate key value violates unique constraint')).toMatchObject({
			duplicate: true
		});
		expect(failed('connection lost')).toMatchObject({ kind: 'failed', duplicate: false });
	});
});

describe.skipIf(!hasVenvPython())('python', () => {
	const runs = (strategy: Parameters<typeof python>[0]['strategy']) =>
		runSnippet(python({ strategy })).trim().split('\n');

	it('append: runs 2 and 3 raise IntegrityError, the counts stay', () => {
		expect(runs('append')).toEqual([
			'run 1: ok, teams=2 personnel=2 team_ids=[1, 2]',
			'run 2: failed (UNIQUE constraint failed: teams.team_name), teams=2 personnel=2 team_ids=[1, 2]',
			'run 3: failed (UNIQUE constraint failed: teams.team_name), teams=2 personnel=2 team_ids=[1, 2]'
		]);
	});
	it('replace: the counts stay, the ids change every run', () => {
		expect(runs('replace')).toEqual([
			'run 1: ok, teams=2 personnel=2 team_ids=[1, 2]',
			'run 2: ok, teams=2 personnel=2 team_ids=[3, 4]',
			'run 3: ok, teams=2 personnel=2 team_ids=[5, 6]'
		]);
	});
	it('upsert with personnel appended: personnel grows by 2 every run', () => {
		expect(runs('upsert-append')).toEqual([
			'run 1: ok, teams=2 personnel=2 team_ids=[1, 2]',
			'run 2: ok, teams=2 personnel=4 team_ids=[1, 2]',
			'run 3: ok, teams=2 personnel=6 team_ids=[1, 2]'
		]);
	});
	it('upsert with personnel only on changes: nothing changes', () => {
		expect(runs('upsert-changes')).toEqual([
			'run 1: ok, teams=2 personnel=2 team_ids=[1, 2]',
			'run 2: ok, teams=2 personnel=2 team_ids=[1, 2]',
			'run 3: ok, teams=2 personnel=2 team_ids=[1, 2]'
		]);
	});
});
