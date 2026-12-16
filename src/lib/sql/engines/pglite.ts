import { PGlite, type Results } from '@electric-sql/pglite';
import type {
	Cell,
	ColumnKind,
	Engine,
	ExecOptions,
	ExecOutcome,
	StatementResult,
	TxState
} from '../types.ts';
import { splitStatements } from './split.ts';
import { commandOf, errorMessage, isDml } from './util.ts';

// PostgreSQL type OIDs (pg_type) we map to column kinds.
const NUMBER_OIDS = new Set([20, 21, 23, 26, 700, 701, 1700]);
const DATE_OIDS = new Set([1082, 1083, 1114, 1184, 1266]);
const BOOL_OID = 16;

function kindOf(oid: number): ColumnKind {
	if (NUMBER_OIDS.has(oid)) return 'number';
	if (DATE_OIDS.has(oid)) return 'date';
	if (oid === BOOL_OID) return 'bool';
	return 'text';
}

// Keep dates and times as the strings PostgreSQL prints (psql shows '2024-01-05', not a JS Date).
const keepText = (value: string) => value;
const parsers = Object.fromEntries([...DATE_OIDS].map((oid) => [oid, keepText]));

/** PostgreSQL via PGlite (real Postgres compiled to wasm). Runs in the browser worker and in Node. */
export async function createPgliteEngine(): Promise<Engine> {
	const pg = new PGlite();
	await pg.waitReady;

	function toResult(r: Results<Cell[]>, sql: string): StatementResult {
		const command = (r as { command?: string }).command?.toUpperCase() ?? commandOf(sql);
		return {
			command,
			columns: r.fields.map((f) => ({ name: f.name, kind: kindOf(f.dataTypeID) })),
			rows: r.rows.map((row) => row.map((v) => (typeof v === 'bigint' ? Number(v) : v) as Cell)),
			rowsAffected:
				r.fields.length === 0 && isDml(command)
					? ((r as { rowCount?: number }).rowCount ?? 0)
					: null
		};
	}

	/** After a failed statement inside a transaction, PostgreSQL refuses every query until ROLLBACK. */
	async function transaction(): Promise<TxState> {
		if (!pg.isInTransaction()) return 'none';
		try {
			await pg.exec('SELECT 1');
			return 'open';
		} catch {
			return 'failed';
		}
	}

	async function exec(sql: string, { continueOnError = false }: ExecOptions = {}) {
		const t0 = performance.now();
		const results: StatementResult[] = [];
		let error: string | null = null;
		// One statement at a time, as psql sends them: without BEGIN each one commits on its own,
		// so a later error doesn't undo it. (PGlite would run a whole script as one transaction.)
		for (const stmt of splitStatements(sql)) {
			try {
				const raw = (await pg.exec(stmt, { rowMode: 'array', parsers })) as unknown as Results<
					Cell[]
				>[];
				results.push(...raw.map((r) => toResult(r, stmt)));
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
		const tx = await transaction();
		const ms = performance.now() - t0;
		const outcome: ExecOutcome =
			error === null
				? { ok: true, results, ms, transaction: tx }
				: { ok: false, error, ms, transaction: tx };
		return outcome;
	}

	return {
		dialect: 'postgres',
		exec,
		async reset(script) {
			// Much faster than starting a new PGlite instance (~1 s).
			// RESET ALL: session settings (e.g. SET enable_seqscan = off in chapter 14) must not
			// outlive the run that set them.
			await pg.exec('ROLLBACK').catch(() => {});
			await pg.exec('RESET ALL; DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
			await pg.exec(script);
		},
		async close() {
			await pg.close();
		}
	};
}
