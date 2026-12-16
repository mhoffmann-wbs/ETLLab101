<!--
	Tile illustration, 4 phases: a nested JSON tree (indented bars) on the left and an empty table frame on
	the right; the whole answer lands in one wide cell holding a list; the pages become 4 rows, each still
	holding a list; the revisions become 4 flat rows and two columns (pageid, title) are repeated from the
	parent, drawn in another colour.
-->
<script lang="ts">
	import { ART_H, ART_W, range, rowY as ry } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const Y0 = 4;
	const ROWS = 4;
	/** indent and width of the tree bars */
	const TREE = [
		[0, 60],
		[8, 52],
		[16, 44],
		[24, 36],
		[24, 36],
		[8, 52]
	];
	const TX = 112;
	const COLS = [
		[TX, 30],
		[TX + 31, 30],
		[TX + 62, 30]
	];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<!-- the nested tree -->
	{#each TREE as [indent, w], i (i)}
		<rect
			class="t cell {p === 0
				? 'c4'
				: p === 1
					? i === 0
						? 'c1'
						: 'c4'
					: i >= 1 && i <= 2
						? 'c1'
						: 'c4'}"
			x={14 + indent}
			y={ry(Y0 - 8, i)}
			width={w}
			height="10"
			rx="2"
		/>
	{/each}
	<!-- the table frame -->
	{#each range(ROWS) as r (r)}
		{#each COLS as [x, w], c (c)}
			<rect class="t null" {x} y={ry(Y0 + 3, r)} width={w} height="14" rx="2" />
		{/each}
	{/each}
	<!-- phase 1: one row, one wide cell with a list -->
	<rect
		class="t cell c1"
		x={TX}
		y={ry(Y0 + 3, 0)}
		width="92"
		height="14"
		rx="2"
		style:opacity={p === 1 ? 1 : 0}
	/>
	<!-- phase 2: four rows, the last column still holds a list -->
	{#each range(ROWS) as r (r)}
		{#each COLS as [x, w], c (c)}
			<rect
				class="t cell {c === 2 && p === 2 ? 'c1' : 'c4'}"
				{x}
				y={ry(Y0 + 3, r)}
				width={w}
				height="14"
				rx="2"
				style:opacity={p >= 2 ? 1 : 0}
				style:transition-delay="{p >= 2 ? r * 90 : 0}ms"
			/>
		{/each}
	{/each}
	<!-- phase 3: the parent's fields are repeated on every row -->
	{#each range(ROWS) as r (r)}
		<rect
			class="t cell c2"
			x={TX + 93}
			y={ry(Y0 + 3, r)}
			width="26"
			height="14"
			rx="2"
			style:opacity={p >= 3 ? 1 : 0}
			style:transition-delay="{p === 3 ? r * 90 : 0}ms"
		/>
	{/each}
	<!-- header -->
	{#each COLS as [x, w], c (c)}
		<rect class="fill" {x} y={Y0 + 3} width={w} height="14" rx="3" />
	{/each}
</svg>
