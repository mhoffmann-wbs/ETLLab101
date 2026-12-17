// Shared types of the SQL layer. UI-free: used by the engines, the worker, tests and components.

export const dialects = ['postgres', 'sqlite', 'mysql'] as const;
export type Dialect = (typeof dialects)[number];
/** Dialects with a real engine in the browser. MySQL is shown as syntax + notes only. */
export type Runnable = 'postgres' | 'sqlite';

/**
 * Named browser databases, each a separate engine so changes never leak between them: `lessons`
 * for the SQL panels in the modules, `explorer` for the tables the Explorer's pipeline loads,
 * `bench` for the Explorer's A/B compare and scoreboard runs, and `scratch` for runs that must
 * start from the empty schema (`{ fresh: true }`).
 */
export type DbName = 'lessons' | 'explorer' | 'bench' | 'scratch';

export const dialectNames: Record<Dialect, string> = {
	postgres: 'PostgreSQL',
	sqlite: 'SQLite',
	mysql: 'MySQL'
};

export function isDialect(value: unknown): value is Dialect {
	return (dialects as readonly unknown[]).includes(value);
}

/** One value in a result row, after the engine adapters normalised it. Dates stay ISO strings. */
export type Cell = string | number | boolean | null;

export type ColumnKind = 'number' | 'text' | 'bool' | 'date' | 'other';

export interface Column {
	name: string;
	kind: ColumnKind;
}

/** The outcome of one statement in a script. */
export interface StatementResult {
	/** First keyword(s) of the statement in upper case, e.g. 'SELECT', 'UPDATE', 'CREATE'. */
	command: string;
	/** Empty for statements that return no rows (DDL, plain DML). */
	columns: Column[];
	rows: Cell[][];
	/** Rows changed by INSERT/UPDATE/DELETE; null for other statements. */
	rowsAffected: number | null;
	/** Set when the statement failed in a run with `continueOnError`; it then has no columns or rows. */
	error?: string;
}

/**
 * The connection's transaction after a run: `open` after BEGIN until COMMIT or ROLLBACK;
 * `failed` when a statement failed inside it (PostgreSQL only: it then refuses everything but
 * ROLLBACK; SQLite and MySQL undo only the failed statement and keep the transaction open).
 */
export type TxState = 'none' | 'open' | 'failed';

export interface ExecOptions {
	/**
	 * Run the remaining statements after one fails, as psql and the sqlite3 shell do; each failure
	 * becomes a result with `error`. By default a run stops at the first error (`ok: false`).
	 */
	continueOnError?: boolean;
}

export type ExecOutcome = (
	{ ok: true; results: StatementResult[] } | { ok: false; error: string }
) & { ms: number; transaction?: TxState };

export interface Engine {
	readonly dialect: Runnable;
	/**
	 * Runs one or more statements, one at a time: without an open transaction, each one commits on
	 * its own. Never throws for SQL errors; they come back as `ok: false` (or, with
	 * `continueOnError`, as results with `error`).
	 */
	exec(sql: string, options?: ExecOptions): Promise<ExecOutcome>;
	/** Drops everything and runs `script` (e.g. the dataset) on an empty database. */
	reset(script: string): Promise<void>;
	close(): Promise<void>;
}
