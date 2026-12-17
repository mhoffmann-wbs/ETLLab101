<!--
	Tile illustration, 3 phases: five daily runs on a time axis, the middle one failed (an empty dashed
	box); a late run appears after the last day; an arrow carries it back to its own date and fills the gap.
-->
<script lang="ts">
	import { ART_H, ART_W, BASE, range } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const days = range(5);
	const GAP = 2;
	const x = (i: number) => 30 + i * 34;
	const LATE = x(5) + 6;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<line class="axis" x1="24" y1={BASE} x2="226" y2={BASE} />
	{#each days as i (i)}
		{#if i === GAP}
			<rect
				class="t null dashed"
				class:ok={p === 2}
				x={x(i)}
				y={BASE - 34}
				width="24"
				height="28"
				rx="3"
			/>
		{:else}
			<rect class="cell ok" x={x(i)} y={BASE - 34} width="24" height="28" rx="3" />
		{/if}
	{/each}
	<g class="t" style:opacity={p >= 1 ? 1 : 0}>
		<rect
			class="cell"
			style="--c: var(--series-2)"
			x={LATE}
			y={BASE - 34}
			width="24"
			height="28"
			rx="3"
		/>
	</g>
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path
			class="line"
			style="--c: var(--series-2)"
			d="M{LATE + 12},{BASE - 40} C{LATE},{BASE - 80} {x(GAP) + 24},{BASE - 80} {x(GAP) +
				12},{BASE - 42}"
		/>
	</g>
</svg>
