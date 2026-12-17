// Browser-side access to the engine worker. The worker is created on the first call, never during
// prerendering, so components may import this module freely.
import type { SchemaOptions } from '../dataset/index.ts';
import type { DbName, ExecOutcome, Runnable } from '../types.ts';
import type { WorkerRequest, WorkerResponse } from './engine.worker.ts';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (r: WorkerResponse) => void>();
const started = new Set<string>();

function getWorker(): Worker {
	if (!worker) {
		worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
		worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
			pending.get(event.data.id)?.(event.data);
			pending.delete(event.data.id);
		};
	}
	return worker;
}

type Request = WorkerRequest extends infer R
	? R extends { id: number }
		? Omit<R, 'id'>
		: never
	: never;

function send(request: Request): Promise<WorkerResponse> {
	const id = nextId++;
	return new Promise((resolve) => {
		pending.set(id, resolve);
		getWorker().postMessage({ ...request, id } as WorkerRequest);
	});
}

/** True once an engine has answered at least once (so the UI can say "starting…" the first time). */
export function isStarted(dialect: Runnable, db: DbName = 'lessons'): boolean {
	return started.has(`${dialect}/${db}`);
}

/**
 * Runs `sql` on one database; with `fresh`, on the original data (reset first, in the same job);
 * with `continueOnError`, past failing statements (see ExecOptions).
 */
export async function runSql(
	dialect: Runnable,
	sql: string,
	db: DbName = 'lessons',
	{ fresh = false, continueOnError = false }: { fresh?: boolean; continueOnError?: boolean } = {}
): Promise<ExecOutcome> {
	const r = await send({ type: 'exec', dialect, db, sql, fresh, continueOnError });
	started.add(`${dialect}/${db}`);
	if (r.type === 'exec') return r.outcome;
	return { ok: false, error: r.type === 'error' ? r.error : 'Unexpected response', ms: 0 };
}

/**
 * Restores the empty target schema in one database, undoing every change made so far. `schema`
 * adds the columns some pipeline configs need; a later `fresh` run goes back to the plain schema.
 */
export async function resetDatabase(
	dialect: Runnable,
	db: DbName = 'lessons',
	schema: SchemaOptions = {}
): Promise<void> {
	const r = await send({ type: 'reset', dialect, db, schema });
	started.add(`${dialect}/${db}`);
	if (r.type === 'error') throw new Error(r.error);
}
