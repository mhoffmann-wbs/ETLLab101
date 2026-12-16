// Engines for Vitest (Node): sql.js finds its wasm next to the package there.
import initSqlJs from 'sql.js';
import type { Engine, Runnable } from '../types.ts';
import { createPgliteEngine } from './pglite.ts';
import { createSqliteEngine } from './sqlite.ts';

export function createNodeEngine(dialect: Runnable): Promise<Engine> {
	return dialect === 'postgres' ? createPgliteEngine() : createSqliteEngine(() => initSqlJs());
}
