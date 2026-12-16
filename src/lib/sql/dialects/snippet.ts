import type { Dialect, Runnable } from '../types.ts';
import type { FeatureId } from './features.ts';

/**
 * A SQL example in the content. A plain string is the same in every dialect. The object form gives
 * the shared text (`sql`) plus overrides for the dialects that differ, and the features it touches.
 */
export type SqlSnippet =
	| string
	| {
			sql: string;
			postgres?: string;
			sqlite?: string;
			mysql?: string;
			/**
			 * What runs in MySQL mode when the PostgreSQL text would give a different result than MySQL
			 * (e.g. CONCAT with a NULL): a PostgreSQL query that reproduces MySQL's answer.
			 */
			mysqlEquivalent?: string;
			features?: FeatureId[];
	  };

export interface ResolvedSnippet {
	/** What the editor shows in the selected dialect. */
	shown: string;
	/** What actually runs, and where. */
	run: string;
	runOn: Runnable;
	/** True in MySQL mode: the query that runs is the PostgreSQL equivalent, not the text shown. */
	equivalent: boolean;
	/** True if the dialects don't all use the same text. */
	differs: boolean;
	features: FeatureId[];
}

export function textFor(snippet: SqlSnippet, dialect: Dialect): string {
	return typeof snippet === 'string' ? snippet : (snippet[dialect] ?? snippet.sql);
}

export function resolveSnippet(snippet: SqlSnippet, dialect: Dialect): ResolvedSnippet {
	const differs =
		typeof snippet !== 'string' && (!!snippet.postgres || !!snippet.sqlite || !!snippet.mysql);
	const features = typeof snippet === 'string' ? [] : (snippet.features ?? []);
	if (dialect === 'mysql') {
		const shown = textFor(snippet, 'mysql');
		const run =
			(typeof snippet !== 'string' && snippet.mysqlEquivalent) || textFor(snippet, 'postgres');
		return { shown, run, runOn: 'postgres', equivalent: true, differs, features };
	}
	const text = textFor(snippet, dialect);
	return { shown: text, run: text, runOn: dialect, equivalent: false, differs, features };
}
