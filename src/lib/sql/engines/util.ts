import type { ColumnKind } from '../types.ts';

const DML = new Set(['INSERT', 'UPDATE', 'DELETE', 'REPLACE', 'MERGE']);

/** First keyword of a statement ('WITH' counts as the statement it introduces only if obvious). */
export function commandOf(sql: string): string {
	const stripped = sql.replace(/^(\s+|--[^\n]*\n?|\/\*[\s\S]*?\*\/)+/, '');
	const word = /^[A-Za-z]+/.exec(stripped)?.[0].toUpperCase() ?? '';
	return word;
}

export function isDml(command: string): boolean {
	return DML.has(command);
}

/** Infers a column kind from its values (SQLite results carry no types). */
export function kindFromValues(values: unknown[]): ColumnKind {
	const present = values.filter((v) => v !== null && v !== undefined);
	if (present.length === 0) return 'other';
	if (present.every((v) => typeof v === 'number')) return 'number';
	if (present.every((v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v))) return 'date';
	if (present.every((v) => typeof v === 'string')) return 'text';
	return 'other';
}

export function errorMessage(e: unknown): string {
	return e instanceof Error ? e.message : String(e);
}
