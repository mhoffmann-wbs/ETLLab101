<!--
	A small table drawn inside a tile illustration (art.css vocabulary): a header bar and rows of cells.
	Highlighted rows/columns switch to the accent colour on hover; dimmed rows fade back; NULL cells
	are drawn as dashed outlines. Render it inside an `<svg class="art">`.
-->
<script lang="ts">
	interface Props {
		x?: number;
		y?: number;
		cols?: number;
		rows?: number;
		cellW?: number;
		cellH?: number;
		/** Columns (0-based) that turn to the accent colour on hover. */
		pickCols?: number[];
		/** Rows (0-based) that turn to the accent colour on hover. */
		pickRows?: number[];
		/** Rows that fade out on hover (e.g. filtered away). */
		dropRows?: number[];
		/** Cells drawn as NULL, as [row, col]. */
		nulls?: [number, number][];
		/** Series class for the header bar, e.g. 'c1'. */
		tone?: string;
	}
	let {
		x = 40,
		y = 12,
		cols = 4,
		rows = 5,
		cellW = 40,
		cellH = 14,
		pickCols = [],
		pickRows = [],
		dropRows = [],
		nulls = [],
		tone = 'c1'
	}: Props = $props();

	const gap = 3;
	const isNull = (r: number, c: number) => nulls.some(([nr, nc]) => nr === r && nc === c);
</script>

<g class={tone}>
	<rect class="fill" {x} {y} width={cols * (cellW + gap) - gap} height={cellH} rx="3" />
	{#each Array.from({ length: rows }, (_, r) => r) as r (r)}
		<g class="row" class:drop={dropRows.includes(r)}>
			{#each Array.from({ length: cols }, (_, c) => c) as c (c)}
				{@const pick = pickCols.includes(c) || pickRows.includes(r)}
				<rect
					class={isNull(r, c) ? 'null' : pick ? 'soft cell turn' : 'cell'}
					style="--to: var(--series-2); --i: {r + c}"
					x={x + c * (cellW + gap)}
					y={y + (r + 1) * (cellH + gap)}
					width={cellW}
					height={cellH}
					rx="2"
				/>
			{/each}
		</g>
	{/each}
</g>

<style>
	.cell {
		fill: color-mix(in srgb, var(--c) 18%, transparent);
	}
	.cell.soft {
		fill: color-mix(in srgb, var(--c) 30%, transparent);
	}
	.null {
		fill: none;
		stroke: var(--ink-2);
		stroke-width: 1.2;
		stroke-dasharray: 3 2;
	}
	@media (prefers-reduced-motion: no-preference) {
		.row {
			transition: opacity 0.35s;
		}
		.cell {
			transition: fill 0.3s;
		}
	}
	:global(.tile:is(:hover, :focus-visible)) .drop {
		opacity: 0.15;
	}
</style>
