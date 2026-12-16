import { describe, expect, it } from 'vitest';
import { dialects } from '../types.ts';
import { features } from './features.ts';
import { resolveSnippet } from './snippet.ts';

describe('dialect features', () => {
	it('give syntax for every dialect and text in both languages', () => {
		for (const [id, f] of Object.entries(features)) {
			for (const d of dialects) expect(f.syntax[d], `${id}.${d}`).toBeTruthy();
			expect(f.title.en && f.title.de && f.note.en && f.note.de, id).toBeTruthy();
		}
	});
});

describe('resolveSnippet', () => {
	const snippet = {
		sql: "SELECT team_name || '!' FROM teams",
		mysql: "SELECT CONCAT(team_name, '!') FROM teams",
		features: ['concat' as const]
	};

	it('uses the shared text where a dialect has no override', () => {
		const r = resolveSnippet(snippet, 'sqlite');
		expect(r).toMatchObject({ shown: snippet.sql, run: snippet.sql, runOn: 'sqlite' });
		expect(r.differs).toBe(true);
		expect(r.equivalent).toBe(false);
	});

	it('shows MySQL text but runs the PostgreSQL equivalent', () => {
		const r = resolveSnippet(snippet, 'mysql');
		expect(r).toMatchObject({
			shown: snippet.mysql,
			run: snippet.sql,
			runOn: 'postgres',
			equivalent: true
		});
	});

	it('runs mysqlEquivalent in MySQL mode when the PostgreSQL text would answer differently', () => {
		const r = resolveSnippet({ ...snippet, mysqlEquivalent: 'SELECT 2' }, 'mysql');
		expect(r).toMatchObject({ shown: snippet.mysql, run: 'SELECT 2', runOn: 'postgres' });
		expect(resolveSnippet({ ...snippet, mysqlEquivalent: 'SELECT 2' }, 'postgres').run).toBe(
			snippet.sql
		);
	});

	it('treats a plain string as the same everywhere', () => {
		const r = resolveSnippet('SELECT 1', 'postgres');
		expect(r.differs).toBe(false);
		expect(r.features).toEqual([]);
	});
});
