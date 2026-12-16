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

/** One cell of a table row, as the grid algorithm sees it. */
export interface CellSpec {
	value: string;
	rowspan: number;
	colspan: number;
	/** A `th`: only header cells of the first row count towards the column number. */
	header: boolean;
}

/**
 * The notebook's algorithm: the column count comes from the first row's header colspans; each cell
 * goes into the next free slot of its row and is copied into every slot its rowspan × colspan
 * covers. With `spans: false`, every cell counts as 1 × 1 (what code that ignores spans gets).
 */
export function placeCells(rows: CellSpec[][], { spans = true } = {}): Grid {
	const cols = (rows[0] ?? [])
		.filter((cell) => cell.header)
		.reduce((n, cell) => n + (spans ? cell.colspan : 1), 0);
	const slots: (GridSlot | null)[][] = rows.map(() => Array.from({ length: cols }, () => null));
	const dropped: Grid['dropped'] = [];

	rows.forEach((cells, r) => {
		let c = 0;
		for (let k = 0; k < cells.length; k++) {
			while (c < cols && slots[r][c] !== null) c++;
			if (c >= cols) {
				for (let rest = k; rest < cells.length; rest++) dropped.push({ row: r, cell: rest });
				break;
			}
			const { value } = cells[k];
			const rowspan = spans ? cells[k].rowspan : 1;
			const colspan = spans ? cells[k].colspan : 1;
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

/** The cells of HTML table rows (`th` and `td` in document order, as bs4's find_all). */
export function cellSpecs(
	rows: Element[],
	text: (cell: Element) => string = gridCellText
): CellSpec[][] {
	return rows.map((row) =>
		[...row.querySelectorAll('th, td')].map((cell) => ({
			value: text(cell),
			rowspan: span(cell, 'rowspan'),
			colspan: span(cell, 'colspan'),
			header: cell.localName === 'th'
		}))
	);
}

/** The grid of HTML table rows (see placeCells). */
export function buildGrid(rows: Element[], text: (cell: Element) => string = gridCellText): Grid {
	return placeCells(cellSpecs(rows, text));
}

/** Just the values, null where nothing landed. */
export function gridValues(grid: Grid): (string | null)[][] {
	return grid.slots.map((row) => row.map((slot) => slot?.value ?? null));
}
