import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { datasetScript, targetTables } from '../dataset/index.ts';
import type { Engine, ExecOutcome, Runnable, StatementResult } from '../types.ts';
import { createNodeEngine } from './node.ts';

const both = ['postgres', 'sqlite'] as const;
const engines = {} as Record<Runnable, Engine>;

beforeAll(async () => {
	for (const d of both) {
		engines[d] = await createNodeEngine(d);
		await engines[d].reset(datasetScript(d));
	}
}, 30_000);

afterAll(async () => {
	for (const e of Object.values(engines)) await e.close();
});

const fresh = async () => {
	for (const d of both) await engines[d].reset(datasetScript(d));
};

function only(outcome: ExecOutcome): StatementResult {
	if (!outcome.ok) throw new Error(outcome.error);
	expect(outcome.results).toHaveLength(1);
	return outcome.results[0];
}

async function last(d: Runnable, sql: string): Promise<StatementResult> {
	const r = await engines[d].exec(sql);
	if (!r.ok) throw new Error(`${d}: ${r.error}`);
	return r.results.at(-1)!;
}

/** A table's columns in the notebook's schema. */
async function columnsOf(d: Runnable, table: string): Promise<string[]> {
	const e = await createNodeEngine(d);
	try {
		await e.reset(datasetScript(d));
		const r = await e.exec(`SELECT * FROM ${table}`);
		if (!r.ok) throw new Error(r.error);
		return r.results[0].columns.map((c) => c.name);
	} finally {
		await e.close();
	}
}

const addTeam = (name: string, city: string) =>
	`INSERT INTO teams (team_name, city) VALUES ('${name}', '${city}')`;

describe.each(both)('%s engine', (dialect) => {
	it('starts with the four empty target tables', async () => {
		await fresh();
		for (const t of targetTables) {
			const r = only(await engines[dialect].exec(`SELECT COUNT(*) AS n FROM ${t}`));
			expect(r.rows[0][0], t).toBe(0);
			expect(r.columns[0]).toEqual({ name: 'n', kind: 'number' });
		}
	});

	it('adds only the columns the schema options ask for, and none without them', async () => {
		const columns = async (table: string) =>
			only(await engines[dialect].exec(`SELECT * FROM ${table}`)).columns.map((c) => c.name);
		const notebook = {
			teams: ['team_id', 'team_name', 'city', 'state', 'stadium', 'established_year'],
			personnel: ['personnel_id', 'team_id', 'owner', 'president', 'head_coach', 'general_manager']
		};
		expect(datasetScript(dialect, {})).toBe(datasetScript(dialect));
		expect(datasetScript(dialect, { pageId: false, scd2: false })).toBe(datasetScript(dialect));

		await fresh();
		expect((await columns('teams')).slice(0, 6)).toEqual(notebook.teams);
		expect(await columns('personnel')).toEqual([...notebook.personnel, 'extraction_date']);

		await engines[dialect].reset(datasetScript(dialect, { pageId: true, scd2: true }));
		const teams = await columns('teams');
		expect(teams.slice(0, 2)).toEqual(['team_id', 'page_id']);
		expect(teams.filter((c) => c !== 'page_id')).toEqual(await columnsOf(dialect, 'teams'));
		expect(await columns('personnel')).toEqual([...notebook.personnel, 'valid_from', 'valid_to']);
		// page_id is unique; NULL page ids don't collide.
		const run = (sql: string) => engines[dialect].exec(sql);
		expect(
			(
				await run(
					`INSERT INTO teams (team_name, page_id) VALUES ('A', 1), ('B', NULL), ('C', NULL)`
				)
			).ok
		).toBe(true);
		expect((await run(`INSERT INTO teams (team_name, page_id) VALUES ('D', 1)`)).ok).toBe(false);
		// valid_from is required.
		const personnel = `INSERT INTO personnel (team_id, head_coach, valid_from) VALUES (1, 'X', NULL)`;
		expect((await run(personnel)).ok).toBe(false);
		await fresh();
	});

	it('numbers teams by itself (autoId) and reports one result per statement', async () => {
		await fresh();
		const out = await engines[dialect].exec(
			`${addTeam('Buffalo Bills', 'Orchard Park')}; ${addTeam('Miami Dolphins', 'Miami Gardens')}; SELECT team_id FROM teams ORDER BY team_id`
		);
		if (!out.ok) throw new Error(out.error);
		expect(out.results.map((r) => r.command)).toEqual(['INSERT', 'INSERT', 'SELECT']);
		expect(out.results[2].rows).toEqual([[1], [2]]);
	});

	it('returns SQL errors instead of throwing, and keeps working afterwards', async () => {
		const bad = await engines[dialect].exec('SELECT nope FROM teams');
		expect(bad.ok).toBe(false);
		if (!bad.ok) expect(bad.error).toMatch(/nope/);
		expect(only(await engines[dialect].exec('SELECT 1 AS one')).rows).toEqual([[1]]);
	});

	it('keeps dates as ISO strings', async () => {
		await fresh();
		const r = await last(
			dialect,
			`${addTeam('Buffalo Bills', 'Orchard Park')}; INSERT INTO personnel (team_id, head_coach, extraction_date) VALUES (1, 'Sean McDermott', '2024-09-01'); SELECT extraction_date FROM personnel`
		);
		expect(r.rows[0][0]).toBe('2024-09-01');
		expect(r.columns[0].kind).toBe('date');
	});

	it('enforces foreign keys: a conference row needs its team first', async () => {
		await fresh();
		const out = await engines[dialect].exec(
			"INSERT INTO conferences (team_id, conference, division) VALUES (99, 'AFC', 'East')"
		);
		expect(out.ok).toBe(false);
	});

	it('enforces the natural key: a second team with the same name fails', async () => {
		await fresh();
		const out = await engines[dialect].exec(
			`${addTeam('Buffalo Bills', 'Orchard Park')}; ${addTeam('Buffalo Bills', 'Buffalo')}`
		);
		expect(out.ok).toBe(false);
	});

	it('upsert: ON CONFLICT … DO UPDATE updates instead of failing', async () => {
		await fresh();
		const r = await last(
			dialect,
			`${addTeam('Oakland Raiders', 'Oakland')};
			INSERT INTO teams (team_name, city) VALUES ('Oakland Raiders', 'Las Vegas')
			  ON CONFLICT (team_name) DO UPDATE SET city = excluded.city;
			SELECT team_id, city FROM teams`
		);
		expect(r.rows).toEqual([[1, 'Las Vegas']]);
	});

	it('reset restores the empty schema after changes', async () => {
		const e = engines[dialect];
		await e.exec(addTeam('Buffalo Bills', 'Orchard Park'));
		await e.reset(datasetScript(dialect));
		expect(only(await e.exec('SELECT COUNT(*) FROM teams')).rows[0][0]).toBe(0);
	});
});

describe('dialect notes hold in the real engines', () => {
	it('returning: both engines return the changed rows', async () => {
		await fresh();
		for (const d of both) {
			const r = await last(
				d,
				`${addTeam('Oakland Raiders', 'Oakland')}; UPDATE teams SET city = 'Las Vegas' WHERE team_id = 1 RETURNING team_id, team_name`
			);
			expect(r.rows).toEqual([[1, 'Oakland Raiders']]);
		}
	});

	it('updateCount: both engines count rows that keep their value', async () => {
		await fresh();
		for (const d of both) {
			const r = await last(
				d,
				`${addTeam('Buffalo Bills', 'Orchard Park')}; UPDATE teams SET city = city`
			);
			expect(r.rowsAffected).toBe(1);
		}
	});

	it('typeCheck: PostgreSQL rejects text in an integer column, SQLite stores it', async () => {
		await fresh();
		const sql = `${addTeam('Buffalo Bills', 'Orchard Park')}; UPDATE teams SET established_year = 'unknown'`;
		expect((await engines.postgres.exec(sql)).ok).toBe(false);
		const r = await last('sqlite', `${sql}; SELECT established_year FROM teams`);
		expect(r.rows).toEqual([['unknown']]);
	});

	it('varcharLength: SQLite ignores the length', async () => {
		const sql = "CREATE TABLE v (c VARCHAR(3)); INSERT INTO v VALUES ('abcd')";
		expect((await engines.postgres.exec(sql)).ok).toBe(false);
		expect((await engines.sqlite.exec(sql)).ok).toBe(true);
		await fresh();
	});

	it('multiRowInsert: one failing row and none of the statement’s rows is written', async () => {
		await fresh();
		for (const d of both) {
			const bad = await engines[d].exec(
				"INSERT INTO teams (team_name) VALUES ('Buffalo Bills'), ('Miami Dolphins'), ('Buffalo Bills')"
			);
			expect(bad.ok).toBe(false);
			expect((await last(d, 'SELECT COUNT(*) FROM teams')).rows).toEqual([[0]]);
			const good = await last(
				d,
				"INSERT INTO teams (team_name) VALUES ('Buffalo Bills'), ('Miami Dolphins')"
			);
			expect(good.rowsAffected).toBe(2);
		}
	});

	it('valuesTable: column1, column2 …; PostgreSQL types an all-NULL column as text', async () => {
		await fresh();
		for (const d of both) {
			const r = await last(
				d,
				"SELECT * FROM (VALUES ('Buffalo Bills', 2), ('Miami Dolphins', NULL)) AS v"
			);
			expect(r.columns.map((c) => c.name)).toEqual(['column1', 'column2']);
			expect(r.rows).toEqual([
				['Buffalo Bills', 2],
				['Miami Dolphins', null]
			]);
		}
		const insert = (value: string) =>
			`${addTeam('Buffalo Bills', 'Orchard Park')}; INSERT INTO championships (team_id, league_championships) SELECT t.team_id, ${value} FROM (VALUES ('Buffalo Bills', NULL)) AS v JOIN teams t ON t.team_name = v.column1`;
		expect((await engines.postgres.exec(insert('v.column2'))).ok).toBe(false);
		await fresh();
		expect((await engines.postgres.exec(insert('CAST(v.column2 AS INT)'))).ok).toBe(true);
		expect((await engines.sqlite.exec(insert('v.column2'))).ok).toBe(true);
		await fresh();
	});

	it('checkConstraint: both reject a false condition and let NULL through', async () => {
		for (const d of both) {
			await engines[d].exec('CREATE TABLE c (n INT CHECK (n BETWEEN 0 AND 100))');
			expect((await engines[d].exec('INSERT INTO c VALUES (6)')).ok).toBe(true);
			expect((await engines[d].exec('INSERT INTO c VALUES (62001)')).ok).toBe(false);
			expect((await engines[d].exec('INSERT INTO c VALUES (NULL)')).ok).toBe(true);
		}
		await fresh();
	});

	it('foreignKeyCheck: SQLite checks only with the pragma on', async () => {
		await fresh();
		const sql =
			"INSERT INTO conferences (team_id, conference, division) VALUES (99, 'AFC', 'East')";
		expect((await engines.sqlite.exec(`PRAGMA foreign_keys = OFF; ${sql}`)).ok).toBe(true);
		await engines.sqlite.exec('PRAGMA foreign_keys = ON');
		await fresh();
	});
});

describe('transactions', () => {
	const teams = async (d: Runnable) =>
		only(await engines[d].exec('SELECT COUNT(*) FROM teams')).rows[0][0];
	/** Runs with continueOnError; returns each statement's command, or `!` + its error. */
	const steps = async (d: Runnable, sql: string) => {
		const out = await engines[d].exec(sql, { continueOnError: true });
		if (!out.ok) throw new Error(out.error);
		return out.results.map((r) => (r.error ? `!${r.error}` : r.command));
	};

	it.each(both)(
		'%s: without BEGIN every statement commits on its own, even if a later one fails',
		async (d) => {
			await fresh();
			const out = await engines[d].exec(
				`${addTeam('Buffalo Bills', 'Orchard Park')}; ${addTeam('Buffalo Bills', 'Buffalo')}`
			);
			expect(out.ok).toBe(false);
			expect(out.transaction).toBe('none');
			expect(await teams(d)).toBe(1);
		}
	);

	it.each(both)('%s: BEGIN … ROLLBACK undoes a half-done load', async (d) => {
		await fresh();
		const open = await engines[d].exec(`BEGIN; ${addTeam('Buffalo Bills', 'Orchard Park')}`);
		expect(open.transaction).toBe('open');
		expect((await engines[d].exec('ROLLBACK')).transaction).toBe('none');
		expect(await teams(d)).toBe(0);
	});

	it('errorInTransaction: PostgreSQL aborts the whole transaction, SQLite only the statement', async () => {
		await fresh();
		const sql = `BEGIN; ${addTeam('Buffalo Bills', 'Orchard Park')}; ${addTeam('Buffalo Bills', 'Buffalo')}; SELECT COUNT(*) FROM teams; COMMIT`;
		expect(await steps('postgres', sql)).toEqual([
			'BEGIN',
			'INSERT',
			expect.stringMatching(/^!duplicate key value violates unique constraint/),
			expect.stringMatching(/^!current transaction is aborted/),
			'ROLLBACK'
		]);
		expect(await teams('postgres')).toBe(0);
		expect(await steps('sqlite', sql)).toEqual([
			'BEGIN',
			'INSERT',
			'!UNIQUE constraint failed: teams.team_name',
			'SELECT',
			'COMMIT'
		]);
		expect(await teams('sqlite')).toBe(1);
	});

	it.each(both)('transactionalDdl: %s rolls back a CREATE TABLE', async (d) => {
		await fresh();
		await engines[d].exec('BEGIN; CREATE TABLE staging (id INTEGER PRIMARY KEY); ROLLBACK');
		expect((await engines[d].exec('SELECT * FROM staging')).ok).toBe(false);
	});

	it('startTransaction: START TRANSACTION in PostgreSQL (and MySQL), not in SQLite', async () => {
		expect((await engines.postgres.exec('START TRANSACTION; END')).ok).toBe(true);
		const lite = await engines.sqlite.exec('START TRANSACTION');
		expect(lite.ok || lite.error).toMatch(/syntax error/);
	});

	it('strayCommands: SQLite refuses COMMIT without BEGIN, PostgreSQL only warns', async () => {
		expect((await engines.postgres.exec('COMMIT')).ok).toBe(true);
		const commit = await engines.sqlite.exec('COMMIT');
		expect(commit.ok || commit.error).toBe('cannot commit - no transaction is active');
	});

	it('savepoints: PostgreSQL needs a transaction, in SQLite a savepoint starts one', async () => {
		const pg = await engines.postgres.exec('SAVEPOINT s');
		expect(pg.ok || pg.error).toMatch(/can only be used in transaction blocks/);
		const lite = await engines.sqlite.exec('SAVEPOINT s');
		expect(lite.transaction).toBe('open');
		await engines.sqlite.exec('RELEASE SAVEPOINT s');
	});
});
