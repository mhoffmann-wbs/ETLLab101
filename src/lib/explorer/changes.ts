// What a day's run changed in one target table, as the table itself shows it: rows are matched by
// their primary key (team_id, personnel_id), so a renamed team is one row with a changed name, and
// a row deleted and inserted again (replace, personnel "latest") is a new row. Pure, for the
// outline on the Explorer's table view.

import type { TableState } from '#lib/etl/pipeline.ts';
import type { TableName } from '#lib/etl/types.ts';
import type { Cell } from '#lib/sql/types.ts';

export const PRIMARY_KEY: Record<TableName, string> = {
	teams: 'team_id',
	conferences: 'team_id',
	personnel: 'personnel_id',
	championships: 'team_id'
};

export interface RowChange {
	/** Index into the day's rows. */
	index: number;
	/** 'new': no row with this key the day before; 'changed': some value differs. */
	status: 'same' | 'changed' | 'new';
	/** Column index → the value the day before, for every cell that changed. */
	old: Map<number, Cell>;
}

export interface TableChanges {
	rows: RowChange[];
	/** Values that differ from the day before (in rows that were already there). */
	cells: number;
	added: number;
	/** Rows of the day before whose key is gone. */
	removed: number;
}

const same = (a: Cell, b: Cell) => (a === null || b === null ? a === b : String(a) === String(b));

export function tableChanges(table: TableName, now: TableState, before: TableState): TableChanges {
	const key = PRIMARY_KEY[table];
	const k = now.columns.indexOf(key);
	const kb = before.columns.indexOf(key);
	const previous = new Map(before.rows.map((row) => [String(row[kb]), row]));
	const seen = new Set<string>();
	const out: TableChanges = { rows: [], cells: 0, added: 0, removed: 0 };
	now.rows.forEach((row, index) => {
		const id = String(row[k]);
		seen.add(id);
		const old = previous.get(id);
		if (!old) {
			out.added++;
			out.rows.push({ index, status: 'new', old: new Map() });
			return;
		}
		const changed = new Map<number, Cell>();
		now.columns.forEach((column, i) => {
			const j = before.columns.indexOf(column);
			if (j >= 0 && !same(row[i], old[j])) changed.set(i, old[j]);
		});
		out.cells += changed.size;
		out.rows.push({ index, status: changed.size ? 'changed' : 'same', old: changed });
	});
	out.removed = [...previous.keys()].filter((id) => !seen.has(id)).length;
	return out;
}
