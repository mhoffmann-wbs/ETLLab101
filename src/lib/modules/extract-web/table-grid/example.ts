// The first rows of the NFL teams table as it was on 2026-12-01 (four of its eight columns), from
// static/snapshots/2026-12-01/National_Football_League.html. Wikipedia, CC BY-SA 4.0.

import type { CellSpec } from '#lib/etl/html/grid.ts';

const th = (value: string, rowspan = 1): CellSpec => ({ value, rowspan, colspan: 1, header: true });
const td = (value: string): CellSpec => ({ value, rowspan: 1, colspan: 1, header: false });

/** The rows with `East` spanning `eastSpan` rows (4 on the real page). */
export function teamRows(eastSpan = 4): CellSpec[][] {
	return [
		[th('Conference'), th('Division'), th('Team'), th('Head coach')],
		[th('AFC', 8), th('East', eastSpan), th('Buffalo Bills'), td('Joe Brady')],
		[th('Miami Dolphins'), td('Jeff Hafley')],
		[th('New England Patriots'), td('Mike Vrabel')],
		[th('New York Jets'), td('Aaron Glenn')],
		[th('North', 4), th('Baltimore Ravens'), td('Jesse Minter')],
		[th('Cincinnati Bengals'), td('Zac Taylor')],
		[th('Cleveland Browns'), td('Todd Monken')],
		[th('Pittsburgh Steelers'), td('Mike McCarthy')]
	];
}
