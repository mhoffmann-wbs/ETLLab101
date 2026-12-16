// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { gridValues, placeCells } from '#lib/etl/html/grid.ts';
import { teamRows } from './example.ts';

const rowsOf = (grid: ReturnType<typeof placeCells>) =>
	gridValues(grid)
		.slice(1)
		.map((r) => r.slice(0, 3));

describe('table-grid example', () => {
	it('with spans, every team is next to AFC and its division', () => {
		const rows = rowsOf(placeCells(teamRows()));
		expect(rows[1]).toEqual(['AFC', 'East', 'Miami Dolphins']);
		expect(rows[7]).toEqual(['AFC', 'North', 'Pittsburgh Steelers']);
	});

	it('ignoring spans, the Dolphins become a conference and only row 1 stays right', () => {
		const right = rowsOf(placeCells(teamRows()));
		const naive = rowsOf(placeCells(teamRows(), { spans: false }));
		expect(naive[1][0]).toBe('Miami Dolphins');
		expect(naive.filter((r, i) => r.every((v, j) => v === right[i][j]))).toHaveLength(1);
	});

	it('East with rowspan 2 pushes the Patriots into the division column and leaves column 3 empty', () => {
		const grid = gridValues(placeCells(teamRows(2)));
		expect(grid[3]).toEqual(['AFC', 'New England Patriots', 'Mike Vrabel', null]);
	});
});
