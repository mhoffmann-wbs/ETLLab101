// End-to-end stories: the pipeline over the real snapshots into both real SQL engines.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { datasetScript } from '#lib/sql/dataset/index.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { cloneConfig, NOTEBOOK, ROBUST } from './config.ts';
import { runPipeline, runTimeline, tableCounts, type RunContext } from './pipeline.ts';
import { createWorld, type WorldEvent } from './sources/world.ts';
import { loadFile, parseHtml, snapshotIndex } from './testing.ts';
import type { LoadDetail, PipelineConfig, StageId, Trace } from './types.ts';

const DAYS = snapshotIndex.days.map((d) => d.day);
const LAST = '2026-12-01';

const stage = <I extends StageId>(trace: Trace, id: I) => {
	const s = trace.stages.find((x) => x.id === id);
	if (!s) throw new Error(`no stage ${id}`);
	return s as Extract<Trace['stages'][number], { id: I }>;
};

const engines: Partial<Record<Runnable, Engine>> = {};
beforeAll(async () => {
	engines.postgres = await createNodeEngine('postgres');
	engines.sqlite = await createNodeEngine('sqlite');
});
afterAll(async () => {
	for (const e of Object.values(engines)) await e.close();
});

function context(
	dialect: Runnable,
	events: WorldEvent[] = [],
	shown: RunContext['dialect'] = dialect
): RunContext {
	const engine = engines[dialect]!;
	return {
		world: createWorld(snapshotIndex, loadFile, events),
		parse: parseHtml,
		dialect: shown,
		db: {
			exec: (sql) => engine.exec(sql),
			reset: (schema) => engine.reset(datasetScript(dialect, schema))
		}
	};
}

function config(base: PipelineConfig, change: (c: PipelineConfig) => void): PipelineConfig {
	const c = cloneConfig(base);
	change(c);
	return c;
}

async function query(dialect: Runnable, sql: string) {
	const outcome = await engines[dialect]!.exec(sql);
	if (!outcome.ok) throw new Error(outcome.error);
	return outcome.results[0].rows;
}

describe.each(['postgres', 'sqlite'] as const)('%s', (dialect) => {
	it('the notebook loads nothing before 2026 and everything on 2026', async () => {
		const results = await runTimeline(NOTEBOOK, DAYS, context(dialect));
		for (const { trace } of results.slice(0, 4)) {
			expect(
				stage(trace, 'extract').log.map((l) => l.code),
				trace.day
			).toContain('table-not-found');
			expect(stage(trace, 'load').status, trace.day).toBe('skipped');
		}
		const last = results[4];
		expect(stage(last.trace, 'report').detail!.after).toEqual({
			teams: 32,
			conferences: 32,
			personnel: 32,
			championships: 32
		});
		expect(
			await query(
				dialect,
				`SELECT league_championships, conference_championships, division_championships
				 FROM championships JOIN teams USING (team_id) WHERE team_name = 'New England Patriots'`
			)
		).toEqual([[6, 12, 23]]);
	});

	it('run it twice: the upserts change no counts', async () => {
		const ctx = context(dialect);
		await ctx.db.reset();
		await runPipeline(NOTEBOOK, LAST, ctx);
		const second = await runPipeline(NOTEBOOK, LAST, ctx);
		const { before, after } = stage(second, 'report').detail!;
		expect(after).toEqual(before);
		expect(stage(second, 'load').status).toBe('ok');
	});

	it('the robust pipeline loads every day; franchise keys keep 32 teams through the renames', async () => {
		const results = await runTimeline(ROBUST, DAYS, context(dialect));
		for (const { trace, tables } of results) {
			expect(stage(trace, 'load').status, trace.day).toBe('ok');
			expect(tables.teams.rows, trace.day).toHaveLength(32);
			expect(tables.conferences.rows, trace.day).toHaveLength(32);
		}
		const names = await query(dialect, 'SELECT team_name FROM teams');
		expect(names.flat()).toContain('Washington Commanders');
		expect(names.flat()).not.toContain('Washington Redskins');
		// Head coaches change between days: personnel keeps a history.
		const patriots = await query(
			dialect,
			`SELECT head_coach FROM personnel JOIN teams USING (team_id)
			 WHERE team_name = 'New England Patriots' ORDER BY extraction_date`
		);
		expect(patriots.flat()).toEqual(['Bill Belichick', 'Jerod Mayo', 'Mike Vrabel']);
	});

	it('natural keys: every rename adds a team', async () => {
		const byName = config(ROBUST, (c) => (c.load.keyBy = 'name'));
		const results = await runTimeline(byName, DAYS, context(dialect));
		expect(results.map((r) => r.tables.teams.rows.length)).toEqual([32, 34, 35, 35, 35]);
	});

	it('without a User-Agent, every request gets 403 and nothing loads', async () => {
		const noUa = config(NOTEBOOK, (c) => (c.http.userAgent = false));
		const ctx = context(dialect);
		await ctx.db.reset();
		const trace = await runPipeline(noUa, LAST, ctx);
		expect(stage(trace, 'fetch').status).toBe('error');
		expect(stage(trace, 'fetch').detail!.requests[0].attempts.map((a) => a.status)).toEqual([403]);
		expect(stage(trace, 'load').status).toBe('skipped');
	});

	it('append fails on the second run; a transaction leaves the tables as they were', async () => {
		for (const transaction of [false, true]) {
			const append = config(NOTEBOOK, (c) => {
				c.load.strategy = 'append';
				c.load.transaction = transaction;
			});
			const ctx = context(dialect);
			await ctx.db.reset();
			await runPipeline(append, LAST, ctx);
			const second = await runPipeline(append, LAST, ctx);
			const load = stage(second, 'load').detail as LoadDetail;
			expect(load.statements.find((s) => s.ran && !s.ok)?.table).toBe('teams');
			expect(load.rolledBack).toBe(transaction);
			expect(stage(second, 'report').detail!.after).toEqual(stage(second, 'report').detail!.before);
		}
	});

	it('a dropped connection: partial load without a transaction, nothing with one', async () => {
		const drop: WorldEvent[] = [{ kind: 'db-drop', day: LAST, afterStatements: 40 }];
		const plain = context(dialect, drop);
		await plain.db.reset();
		await runPipeline(NOTEBOOK, LAST, plain);
		expect(await tableCounts(plain.db)).toEqual({
			teams: 32,
			conferences: 8,
			personnel: 0,
			championships: 0
		});

		const tx = context(dialect, drop);
		await tx.db.reset();
		const trace = await runPipeline(
			config(NOTEBOOK, (c) => (c.load.transaction = true)),
			LAST,
			tx
		);
		expect((stage(trace, 'load').detail as LoadDetail).rolledBack).toBe(true);
		expect(await tableCounts(tx.db)).toEqual({
			teams: 0,
			conferences: 0,
			personnel: 0,
			championships: 0
		});
	});

	it('replace gives new team_ids on every run', async () => {
		const replace = config(NOTEBOOK, (c) => (c.load.strategy = 'replace'));
		const ctx = context(dialect);
		await ctx.db.reset();
		await runPipeline(replace, LAST, ctx);
		const first = await query(dialect, 'SELECT MIN(team_id) FROM teams');
		await runPipeline(replace, LAST, ctx);
		const second = await query(dialect, 'SELECT MIN(team_id) FROM teams');
		expect(await tableCounts(ctx.db)).toMatchObject({ teams: 32, personnel: 32 });
		expect(second[0][0]).toBe(Number(first[0][0]) + 32);
	});
});

describe('fetch', () => {
	it('a 429 on the first attempt is retried; without retries the page is lost', async () => {
		const events: WorldEvent[] = [
			{ kind: 'status', day: LAST, match: 'Patriots', status: 429, failures: 1 }
		];
		const ctx = context('sqlite', events);
		await ctx.db.reset();
		const trace = await runPipeline(NOTEBOOK, LAST, ctx);
		const patriots = stage(trace, 'fetch').detail!.requests.find((r) =>
			r.url.includes('Patriots')
		)!;
		expect(patriots.attempts.map((a) => a.status)).toEqual([429, 200]);
		expect(patriots.attempts[0].synthetic).toBe(true);

		const noRetry = config(NOTEBOOK, (c) => (c.http.retries = 0));
		await ctx.db.reset();
		const lost = await runPipeline(noRetry, LAST, ctx);
		const team = stage(lost, 'extract').detail!.teams.find(
			(t) => t.team_name === 'New England Patriots'
		)!;
		expect(team.fetched).toBe(false);
		expect(team.static.stadium).toBeNull();
		expect(stage(lost, 'validate').log.map((l) => l.code)).toContain('rule-has_stadium');
	});

	it('a hanging server without a timeout stalls the run', async () => {
		const events: WorldEvent[] = [{ kind: 'timeout', day: LAST, match: 'Bills', failures: 1 }];
		const ctx = context('sqlite', events);
		const waitForever = config(NOTEBOOK, (c) => (c.http.timeoutMs = null));
		const stuck = await runPipeline(waitForever, LAST, ctx);
		expect(stuck.stages.map((s) => s.status)).toEqual([
			'error',
			'skipped',
			'skipped',
			'skipped',
			'skipped',
			'skipped'
		]);

		const fine = await runPipeline(NOTEBOOK, LAST, ctx);
		const bills = stage(fine, 'fetch').detail!.requests.find((r) => r.url.includes('Bills'))!;
		expect(bills.attempts.map((a) => a.error ?? a.status)).toEqual(['timeout', 200]);
	});

	it('without the cache, each team page is downloaded three times', async () => {
		const ctx = context('sqlite');
		await ctx.db.reset();
		const cached = await runPipeline(NOTEBOOK, LAST, ctx);
		const uncached = await runPipeline(
			config(NOTEBOOK, (c) => (c.http.cache = false)),
			LAST,
			ctx
		);
		expect(stage(cached, 'fetch').detail!.sent).toBe(33);
		expect(stage(uncached, 'fetch').detail!.sent).toBe(97);
	});
});

describe('validate', () => {
	it('glued text (62001) breaks the range rule; quarantine keeps that row out', async () => {
		const glued = config(NOTEBOOK, (c) => {
			c.extract.textMode = 'glued';
			c.validate.rules.championship_range = 'quarantine';
		});
		const ctx = context('sqlite');
		await ctx.db.reset();
		const trace = await runPipeline(glued, LAST, ctx);
		const v = stage(trace, 'validate').detail!;
		expect(v.violations).toContainEqual(
			expect.objectContaining({
				rule: 'championship_range',
				team: 'New England Patriots',
				value: 62001
			})
		);
		expect(v.quarantined).toContainEqual({ table: 'championships', team: 'New England Patriots' });
		expect(await tableCounts(ctx.db)).toMatchObject({
			teams: 32,
			championships: 32 - v.quarantined.length
		});
	});

	it('a stop rule keeps the load from running', async () => {
		const strict = config(ROBUST, (c) => (c.validate.rules.has_stadium = 'stop'));
		const ctx = context('sqlite');
		await ctx.db.reset();
		const trace = await runPipeline(strict, '2019-09-01', ctx);
		expect(stage(trace, 'validate').status).toBe('error');
		expect(stage(trace, 'load').status).toBe('skipped');
		expect(await tableCounts(ctx.db)).toMatchObject({ teams: 0 });
	});
});

describe('MySQL (notes mode)', () => {
	it('shows MySQL text and runs the PostgreSQL text', async () => {
		const ctx = context('postgres', [], 'mysql');
		await ctx.db.reset();
		const trace = await runPipeline(NOTEBOOK, LAST, ctx);
		const load = stage(trace, 'load').detail as LoadDetail;
		expect(load.statements.every((s) => s.ok)).toBe(true);
		expect(load.statements.find((s) => s.table === 'teams')!.sql).toContain(
			'AS new\nON DUPLICATE KEY UPDATE'
		);
		expect(load.statements.find((s) => s.table === 'personnel')!.sql).toContain('<=>');
		expect(await tableCounts(ctx.db)).toMatchObject({ teams: 32 });
	});
});
