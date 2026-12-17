import { describe, expect, it } from 'vitest';
import { tableChanges } from './changes.ts';

const teams = (rows: (string | number | null)[][]) => ({
	columns: ['team_id', 'team_name', 'stadium'],
	rows
});

describe('tableChanges', () => {
	it('matches rows by primary key: a renamed team is a changed name, not a new row', () => {
		const c = tableChanges(
			'teams',
			teams([
				[1, 'Las Vegas Raiders', 'Allegiant Stadium'],
				[2, 'Buffalo Bills', null]
			]),
			teams([
				[1, 'Oakland Raiders', 'Allegiant Stadium'],
				[2, 'Buffalo Bills', null]
			])
		);
		expect(c.rows.map((r) => r.status)).toEqual(['changed', 'same']);
		expect([...c.rows[0].old]).toEqual([[1, 'Oakland Raiders']]);
		expect([c.cells, c.added, c.removed]).toEqual([1, 0, 0]);
	});

	it('NULL to a value is a change; 6 and "6" are not', () => {
		const c = tableChanges('teams', teams([[1, 'A', 6]]), teams([[1, 'A', '6']]));
		expect(c.cells).toBe(0);
		const d = tableChanges('teams', teams([[1, 'A', 'Stadium']]), teams([[1, 'A', null]]));
		expect([...d.rows[0].old]).toEqual([[2, null]]);
	});

	it('a row deleted and inserted again with a new id is new, and the old one is gone', () => {
		const c = tableChanges(
			'personnel',
			{ columns: ['personnel_id', 'team_id', 'head_coach'], rows: [[33, 1, 'Mike Vrabel']] },
			{ columns: ['personnel_id', 'team_id', 'head_coach'], rows: [[1, 1, 'Jerod Mayo']] }
		);
		expect(c.rows.map((r) => r.status)).toEqual(['new']);
		expect([c.cells, c.added, c.removed]).toEqual([0, 1, 1]);
	});
});
