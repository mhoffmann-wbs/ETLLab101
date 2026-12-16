// Rebuilds the rectangle a browser draws from an HTML table with rowspan/colspan: the notebook's
// grid algorithm, step by step, plus where each slot came from (for the grid-builder module).

import { getText, squash, pyStrip, span } from './dom.ts';

export interface GridSlot {
	value: string;
	/** The source cell: its row and its index among that row's cells. */
	row: number;
	cell: number;
	/** True for the slot where the cell starts; false for slots its span copied it into. */
	origin: boolean;
}

export interface Grid {
	cols: number;
	slots: (GridSlot | null)[][];
	/** Cells that found no free slot in their row and were dropped (the notebook's `break`). */
	dropped: { row: number; cell: number }[];
}

/** The notebook's cell text: glued pieces, whitespace runs squashed. */
export function gridCellText(cell: Element): string {
	return pyStrip(squash(getText(cell)));
}

/**
 * The notebook's algorithm: the column count comes from the first row's colspans; each cell goes
 * into the next free slot of its row and is copied into every slot its rowspan × colspan covers.
 */
export function buildGrid(rows: Element[], text: (cell: Element) => string = gridCellText): Grid {
	const first = rows[0] ? [...rows[0].querySelectorAll('th')] : [];
	const cols = first.reduce((n, th) => n + span(th, 'colspan'), 0);
	const slots: (GridSlot | null)[][] = rows.map(() => Array.from({ length: cols }, () => null));
	const dropped: Grid['dropped'] = [];

	rows.forEach((row, r) => {
		let c = 0;
		const cells = [...row.querySelectorAll('th, td')];
		for (let k = 0; k < cells.length; k++) {
			while (c < cols && slots[r][c] !== null) c++;
			if (c >= cols) {
				for (let rest = k; rest < cells.length; rest++) dropped.push({ row: r, cell: rest });
				break;
			}
			const cell = cells[k];
			const rowspan = span(cell, 'rowspan');
			const colspan = span(cell, 'colspan');
			const value = text(cell);
			for (let i = r; i < r + rowspan; i++) {
				for (let j = c; j < c + colspan; j++) {
					if (i < slots.length && j < cols) {
						slots[i][j] = { value, row: r, cell: k, origin: i === r && j === c };
					}
				}
			}
			c += colspan;
		}
	});
	return { cols, slots, dropped };
}

/** Just the values, null where nothing landed. */
export function gridValues(grid: Grid): (string | null)[][] {
	return grid.slots.map((row) => row.map((slot) => slot?.value ?? null));
}
