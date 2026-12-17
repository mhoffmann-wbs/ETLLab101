// The one Web Worker that hosts the real SQL engines. There is one engine per dialect and named
// database (`DbName`); each starts on its first request and starts with the empty NFL target schema.
// Messages are answered in order per engine.
import initSqlJs from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { datasetScript, type SchemaOptions } from '../dataset/index.ts';
import type { DbName, Engine, ExecOutcome, Runnable } from '../types.ts';
import { createPgliteEngine } from './pglite.ts';
import { createSqliteEngine } from './sqlite.ts';

export type WorkerRequest =
	| {
			id: number;
			type: 'exec';
			dialect: Runnable;
			db: DbName;
			sql: string;
			fresh?: boolean;
			continueOnError?: boolean;
	  }
	| { id: number; type: 'reset'; dialect: Runnable; db: DbName; schema?: SchemaOptions };

export type WorkerResponse =
	| { id: number; type: 'exec'; outcome: ExecOutcome }
	| { id: number; type: 'reset' }
	| { id: number; type: 'error'; error: string };

const engines = new Map<string, Promise<Engine>>();

function engine(dialect: Runnable, db: DbName): Promise<Engine> {
	const key = `${dialect}/${db}`;
	let e = engines.get(key);
	if (!e) {
		e = (async () => {
			const created =
				dialect === 'postgres'
					? await createPgliteEngine()
					: await createSqliteEngine(() => initSqlJs({ locateFile: () => sqlWasmUrl }));
			await created.reset(datasetScript(dialect));
			return created;
		})();
		engines.set(key, e);
		e.catch(() => engines.delete(key));
	}
	return e;
}

// Serialise requests per engine so a reset never interleaves with a query.
const queues = new Map<string, Promise<unknown>>();

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
	const req = event.data;
	const key = `${req.dialect}/${req.db}`;
	const prev = queues.get(key) ?? Promise.resolve();
	const next = prev.then(async () => {
		try {
			const e = await engine(req.dialect, req.db);
			if (req.type === 'exec') {
				if (req.fresh) await e.reset(datasetScript(req.dialect));
				post({
					id: req.id,
					type: 'exec',
					outcome: await e.exec(req.sql, { continueOnError: req.continueOnError })
				});
			} else {
				await e.reset(datasetScript(req.dialect, req.schema));
				post({ id: req.id, type: 'reset' });
			}
		} catch (err) {
			post({ id: req.id, type: 'error', error: err instanceof Error ? err.message : String(err) });
		}
	});
	queues.set(key, next);
};

function post(message: WorkerResponse) {
	self.postMessage(message);
}
