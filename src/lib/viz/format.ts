import type { Cell } from '#lib/sql/types.ts';

/** How a cell value prints in the visuals: like the engine prints it, without float noise. */
export function formatCell(value: Cell, decimals?: number): string {
	if (value === null) return 'NULL';
	if (typeof value === 'boolean') return value ? 'true' : 'false';
	if (typeof value === 'number') {
		if (decimals !== undefined) return value.toFixed(decimals);
		return String(Number(value.toPrecision(12)));
	}
	return value;
}
