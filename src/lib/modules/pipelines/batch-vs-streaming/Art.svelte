<!--
	Tile illustration, 4 phases: two empty tables, "stream" on the left and "batch" on the right, under a
	time line; page tiles arrive one by one and the stream table fills row by row; the batch table is
	still empty; at the end all its rows appear at once and both tables are full.
-->
<script lang="ts">
	import { ART_W, ART_H, range } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const ROWS = 4;
	const X = [20, 190];
	const rowY = (r: number) => 8 + r * 11;
	/** how many stream rows are filled in each phase */
	const streamRows = $derived([0, 2, 3, 4][p]);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each X as x, k (k)}
		{#each range(ROWS) as r (r)}
			<rect class="t null" {x} y={rowY(r)} width="110" height="8" rx="2" />
			<rect
				class="t cell {k === 0 ? 'c1' : 'c2'}"
				{x}
				y={rowY(r)}
				width="110"
				height="8"
				rx="2"
				style:opacity={(k === 0 ? r < streamRows : p >= 3) ? 1 : 0}
			/>
		{/each}
	{/each}
	<!-- the time line, with a marker that moves right -->
	<rect class="fill" x="20" y="58" width="280" height="2" rx="1" />
	<circle class="t dot" style="--c: var(--accent)" cx={20 + (p / 3) * 280} cy="59" r="4" />
</svg>
