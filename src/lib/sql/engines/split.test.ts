import { describe, expect, it } from 'vitest';
import { splitStatements } from './split.ts';

describe('splitStatements', () => {
	it('splits at semicolons and drops empty and comment-only parts', () => {
		expect(splitStatements('SELECT 1; SELECT 2;\n\n-- done\n;')).toEqual(['SELECT 1', 'SELECT 2']);
		expect(splitStatements('SELECT 1')).toEqual(['SELECT 1']);
		expect(splitStatements('  ')).toEqual([]);
	});

	it('keeps semicolons inside strings, quoted names and comments', () => {
		expect(splitStatements("SELECT 'a;b', 'it''s;'; SELECT 2")).toEqual([
			"SELECT 'a;b', 'it''s;'",
			'SELECT 2'
		]);
		expect(splitStatements('SELECT "x;y" FROM t; SELECT `a;b`')).toEqual([
			'SELECT "x;y" FROM t',
			'SELECT `a;b`'
		]);
		expect(splitStatements("SELECT E'a\\';b'; SELECT 2")).toEqual(["SELECT E'a\\';b'", 'SELECT 2']);
		expect(splitStatements('SELECT 1 -- a; b\n; /* c; /* d; */ e; */ SELECT 2')).toEqual([
			'SELECT 1 -- a; b',
			'/* c; /* d; */ e; */ SELECT 2'
		]);
	});

	it('keeps dollar-quoted bodies whole', () => {
		const fn = 'CREATE FUNCTION f() RETURNS int AS $body$ SELECT 1; $body$ LANGUAGE sql';
		expect(splitStatements(`${fn}; SELECT $$a;b$$`)).toEqual([fn, 'SELECT $$a;b$$']);
	});

	it('keeps a trigger body whole', () => {
		const trigger =
			'CREATE TRIGGER t AFTER INSERT ON orders BEGIN UPDATE books SET stock = 0; DELETE FROM x; END';
		expect(splitStatements(`${trigger}; SELECT 1`)).toEqual([trigger, 'SELECT 1']);
	});
});
