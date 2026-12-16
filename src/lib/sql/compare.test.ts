import { describe, expect, it } from 'vitest';
import { compareResults, isOrdered, normalizeCell } from './compare.ts';
import type { StatementResult } from './types.ts';

const result = (rows: StatementResult['rows'], names = ['a', 'b']): StatementResult => ({
	command: 'SELECT',
	columns: names.map((name) => ({ name, kind: 'other' })),
	rows,
	rowsAffected: null
});

describe('normalizeCell', () => {
	it('treats engine-specific representations of the same value as equal', () => {
		expect(normalizeCell('14.90')).toBe(14.9);
		expect(normalizeCell(true)).toBe(1);
		expect(normalizeCell(0.1 + 0.2)).toBe(0.3);
		expect(normalizeCell('Berlin')).toBe('Berlin');
		expect(normalizeCell(null)).toBeNull();
	});
});

describe('compareResults', () => {
	const a = result([
		[1, 'x'],
		[2, 'y']
	]);
	const swapped = result([
		[2, 'y'],
		[1, 'x']
	]);

	it('ignores row order unless asked', () => {
		expect(compareResults(a, swapped)).toBeNull();
		expect(compareResults(a, swapped, { ordered: true })).toBe('rows');
	});

	it('reports what differs', () => {
		expect(compareResults(a, result([[1, 'x']]))).toBe('rowCount');
		expect(compareResults(a, result([[1], [2]], ['a']))).toBe('columns');
		expect(
			compareResults(
				a,
				result([
					[1, 'x'],
					[2, 'z']
				])
			)
		).toBe('rows');
	});

	it('checks column names only when asked', () => {
		const renamed = result(a.rows, ['A', 'other']);
		expect(compareResults(a, renamed)).toBeNull();
		expect(compareResults(a, renamed, { names: true })).toBe('columns');
	});

	it('counts duplicates (multiset, not set)', () => {
		const dup = result([
			[1, 'x'],
			[1, 'x']
		]);
		expect(
			compareResults(
				dup,
				result([
					[1, 'x'],
					[2, 'y']
				])
			)
		).toBe('rows');
	});
});

describe('isOrdered', () => {
	it('detects a top-level ORDER BY only', () => {
		expect(isOrdered('SELECT * FROM books ORDER BY price')).toBe(true);
		expect(isOrdered('SELECT * FROM books')).toBe(false);
		expect(isOrdered('SELECT RANK() OVER (ORDER BY price) FROM books')).toBe(false);
		expect(isOrdered("SELECT 'order by' FROM books")).toBe(false);
		expect(isOrdered('SELECT * FROM (SELECT * FROM books ORDER BY price) t')).toBe(false);
	});
});
