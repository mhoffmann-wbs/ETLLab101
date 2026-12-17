// End-to-end stories: the pipeline over the real snapshots into both real SQL engines.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { datasetScript } from '#lib/sql/dataset/index.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { cloneConfig, NOTEBOOK, ROBUST } from './config.ts';
import { runPipeline, runTimeline, tableCounts, type RunContext } from './pipeline.ts';
import { createWorld, type WorldEvent } from './sources/world.ts';
import { loadFile, parseHtml, snapshotIndex, wikiApi } from './testing.ts';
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
		world: createWorld(snapshotIndex, loadFile, events, wikiApi),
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

	describe('one INSERT per table (rowsPerStatement 32)', () => {
		const modes = ['append', 'changes', 'latest'] as const;
		const strategies = ['upsert', 'replace', 'append'] as const;
		it.each(strategies.flatMap((s) => modes.map((p) => [s, p] as const)))(
			'%s, personnel %s: the same tables as row by row, every day',
			async (strategy, personnel) => {
				const rows = config(ROBUST, (c) => {
					c.load.strategy = strategy;
					c.load.personnel = personnel;
				});
				const bulk = config(rows, (c) => (c.load.rowsPerStatement = 32));
				const a = await runTimeline(rows, DAYS, context(dialect));
				const b = await runTimeline(bulk, DAYS, context(dialect));
				for (let d = 0; d < DAYS.length; d++) {
					expect(b[d].tables, DAYS[d]).toEqual(a[d].tables);
					expect(stage(b[d].trace, 'load').status).toBe(stage(a[d].trace, 'load').status);
				}
				// Two renames, then one statement per table (and a DELETE per table or for personnel).
				const statements = (d: number) =>
					(stage(b[d].trace, 'load').detail as LoadDetail).statements.filter((s) => s.table);
				const deletes = (strategy === 'replace' ? 4 : 0) + (personnel === 'latest' ? 1 : 0);
				expect(statements(4)).toHaveLength(2 + 4 + deletes);
				const insert = statements(4).find((s) => s.table === 'teams' && s.teams)!;
				expect(insert.team).toBeNull();
				expect(insert.teams).toHaveLength(32);
			},
			60_000
		);

		it('a statement of n rows counts as n towards the connection drop', async () => {
			const drop: WorldEvent[] = [{ kind: 'db-drop', day: LAST, afterStatements: 40 }];
			const ctx = context(dialect, drop);
			await ctx.db.reset();
			const trace = await runPipeline(
				config(NOTEBOOK, (c) => (c.load.rowsPerStatement = 32)),
				LAST,
				ctx
			);
			const load = stage(trace, 'load').detail as LoadDetail;
			// Row by row 32 teams and 8 conferences get in; in bulk the conferences statement is cut.
			expect(load.statements.map((s) => [s.table, s.ran && s.ok])).toEqual([
				['teams', true],
				['conferences', false],
				['personnel', false],
				['championships', false]
			]);
			expect(load.statements[1].synthetic).toBe(true);
			expect(await tableCounts(ctx.db)).toEqual({
				teams: 32,
				conferences: 0,
				personnel: 0,
				championships: 0
			});
		});

		it('a child row without its team is reported with how many rows are missing', async () => {
			const ctx = context(dialect);
			await ctx.db.reset();
			// The teams statement loses Miami's row on its way to the database.
			const exec = ctx.db.exec;
			const trace = await runPipeline(
				config(ROBUST, (c) => {
					c.load.rowsPerStatement = 32;
					c.extract.missingAsZero = true; // the reference: no championship row quarantined
				}),
				LAST,
				{
					...ctx,
					db: {
						...ctx.db,
						exec: (sql) => exec(sql.replace(/,\n {2}\('Miami Dolphins'[^\n]*\)/, ''))
					}
				}
			);
			// teams itself writes 31 of its 32 rows; personnel is never checked (it may skip rows).
			expect(stage(trace, 'load').log).toEqual(
				['teams', 'conferences', 'championships'].map((table) => ({
					level: 'warn',
					code: 'rows-not-inserted',
					params: { table, n: 1, of: 32 }
				}))
			);
			expect(await tableCounts(ctx.db)).toEqual({
				teams: 31,
				conferences: 31,
				personnel: 31,
				championships: 31
			});
		});
	});

	describe('teams keyed by page id', () => {
		const REF = config(ROBUST, (c) => (c.extract.missingAsZero = true));
		const byPage = (base: PipelineConfig = REF) => config(base, (c) => (c.load.keyBy = 'pageid'));
		const withoutPageId = (t: { columns: string[]; rows: unknown[][] }) => {
			const i = t.columns.indexOf('page_id');
			return {
				columns: t.columns.filter((_, j) => j !== i),
				rows: t.rows.map((r) => r.filter((_, j) => j !== i))
			};
		};

		it('the same tables as the hand-kept franchise list, with one API request more', async () => {
			const franchise = await runTimeline(REF, DAYS, context(dialect));
			for (const rows of [1, 32] as const) {
				const runs = await runTimeline(
					config(byPage(), (c) => (c.load.rowsPerStatement = rows)),
					DAYS,
					context(dialect)
				);
				for (let d = 0; d < DAYS.length; d++) {
					const [a, b] = [franchise[d], runs[d]];
					expect(withoutPageId(b.tables.teams), DAYS[d]).toEqual(a.tables.teams);
					for (const t of ['conferences', 'personnel', 'championships'] as const) {
						expect(b.tables[t], `${DAYS[d]} ${t}`).toEqual(a.tables[t]);
					}
					const fetch = stage(b.trace, 'fetch').detail!;
					expect(fetch.sent).toBe(34);
					const api = fetch.requests[1];
					expect(api.url).toMatch(/^https:\/\/en\.wikipedia\.org\/w\/api\.php\?action=query/);
					expect(new URL(api.url).searchParams.get('titles')!.split('|')).toHaveLength(32);
					const load = stage(b.trace, 'load').detail as LoadDetail;
					expect(load.statements.some((s) => s.sql.startsWith('UPDATE'))).toBe(false);
				}
				const teams = runs[4].tables.teams;
				const id = (name: string) =>
					teams.rows.find((r) => r[teams.columns.indexOf('team_name')] === name)![
						teams.columns.indexOf('page_id')
					];
				expect(id('Las Vegas Raiders')).toBe(22312);
				expect(id('Washington Commanders')).toBe(33673);
				expect(id('Buffalo Bills')).toBe(4315);
			}
		}, 60_000);

		it('a title the API does not know gets no page id, and its rows stay out of the load', async () => {
			// Columns by position on 2019: the cities are read as team names.
			const ctx = context(dialect);
			await ctx.db.reset({ pageId: true });
			const trace = await runPipeline(
				config(byPage(), (c) => {
					c.extract.columnMap = 'position';
					c.validate.enabled = false;
				}),
				DAYS[0],
				ctx
			);
			const missing = stage(trace, 'extract').log.filter((l) => l.code === 'no-page-id');
			expect(missing).toHaveLength(34);
			expect(missing).toContainEqual({
				level: 'warn',
				code: 'no-page-id',
				params: { team: 'Orchard Park, New York' }
			});
			// Only BEGIN and COMMIT: no statement for any table.
			expect(stage(trace, 'load').detail!.statements.filter((s) => s.table)).toHaveLength(0);
			expect(await tableCounts(ctx.db)).toEqual({
				teams: 0,
				conferences: 0,
				personnel: 0,
				championships: 0
			});
		});

		it('no answer from the API: one error, and no team is loaded', async () => {
			const busy: WorldEvent[] = [{ kind: 'status', day: LAST, match: '/w/api.php', status: 503 }];
			const ctx = context(dialect, busy);
			await ctx.db.reset({ pageId: true });
			const trace = await runPipeline(
				config(byPage(), (c) => (c.http.retries = 0)),
				LAST,
				ctx
			);
			expect(stage(trace, 'extract').log.filter((l) => l.code.startsWith('no-page'))).toEqual([
				{ level: 'error', code: 'no-page-ids' }
			]);
			expect(await tableCounts(ctx.db)).toMatchObject({ teams: 0 });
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

	it('one INSERT per table: VALUES ROW(…) and a derived table for the upserts', async () => {
		const ctx = context('postgres', [], 'mysql');
		await ctx.db.reset();
		const trace = await runPipeline(
			config(NOTEBOOK, (c) => (c.load.rowsPerStatement = 32)),
			LAST,
			ctx
		);
		const load = stage(trace, 'load').detail as LoadDetail;
		expect(load.statements.every((s) => s.ok)).toBe(true);
		const sql = (table: string) => load.statements.find((s) => s.table === table)!.sql;
		expect(sql('teams')).toContain('),\n  (');
		expect(sql('teams')).toContain('AS new\nON DUPLICATE KEY UPDATE');
		expect(sql('conferences')).toContain('VALUES\n  ROW(');
		expect(sql('conferences')).toContain(') AS new\nON DUPLICATE KEY UPDATE');
		expect(sql('championships')).toContain('CAST(v.column_1 AS SIGNED)');
		expect(sql('personnel')).toContain('p.owner <=> v.column_1');
		expect(await tableCounts(ctx.db)).toEqual({
			teams: 32,
			conferences: 32,
			personnel: 32,
			championships: 32
		});
	});
});
