import type { Database, SqlJsStatic } from 'sql.js';
import type { Cell, Engine, ExecOptions, ExecOutcome, StatementResult, TxState } from '../types.ts';
import { splitStatements } from './split.ts';
import { commandOf, errorMessage, isDml, kindFromValues } from './util.ts';

/**
 * SQLite via sql.js. `init` loads the sql.js module; the browser worker passes one that locates the
 * wasm file through Vite, Node tests pass plain `initSqlJs()`.
 */
export async function createSqliteEngine(init: () => Promise<SqlJsStatic>): Promise<Engine> {
	const SQL = await init();
	let db: Database = new SQL.Database();
	db.run('PRAGMA foreign_keys = ON');

	function run(sql: string): StatementResult {
		const stmt = db.prepare(sql);
		try {
			const command = commandOf(sql);
			const names = stmt.getColumnNames();
			const rows: Cell[][] = [];
			while (stmt.step()) rows.push(stmt.get() as Cell[]);
			return {
				command,
				columns: names.map((name, i) => ({ name, kind: kindFromValues(rows.map((r) => r[i])) })),
				rows,
				rowsAffected: names.length === 0 && isDml(command) ? db.getRowsModified() : null
			};
		} finally {
			stmt.free();
		}
	}

	/** sql.js can't ask SQLite directly, but BEGIN fails while a transaction is open. */
	function transaction(): TxState {
		try {
			db.run('BEGIN');
			db.run('ROLLBACK');
			return 'none';
		} catch {
			return 'open';
		}
	}

	async function exec(sql: string, { continueOnError = false }: ExecOptions = {}) {
		const t0 = performance.now();
		const results: StatementResult[] = [];
		let error: string | null = null;
		// One statement at a time, so each one reports its own columns and changed-row count, and a
		// run can go on after an error. A failed statement is undone; an open transaction stays open.
		for (const stmt of splitStatements(sql)) {
			try {
				results.push(run(stmt));
			} catch (e) {
				if (!continueOnError) {
					error = errorMessage(e);
					break;
				}
				results.push({
					command: commandOf(stmt),
					columns: [],
					rows: [],
					rowsAffected: null,
					error: errorMessage(e)
				});
			}
		}
		const tx = transaction();
		const ms = performance.now() - t0;
		const outcome: ExecOutcome =
			error === null
				? { ok: true, results, ms, transaction: tx }
				: { ok: false, error, ms, transaction: tx };
		return outcome;
	}

	return {
		dialect: 'sqlite',
		exec,
		async reset(script) {
			db.close();
			db = new SQL.Database();
			db.run('PRAGMA foreign_keys = ON');
			db.exec(script);
		},
		async close() {
			db.close();
		}
	};
}
