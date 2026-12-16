<!--
	Tile illustration, 3 phases: three bars on a time axis; a marker moves along the axis and the bar under
	it lights up.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const bars = [
		{ x: 30, w: 70 },
		{ x: 100, w: 56 },
		{ x: 156, w: 54 }
	];
	const markerX = $derived([62, 128, 184][p]);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each bars as b, i (b.x)}
		<rect
			class="t cell"
			class:ok={p === i}
			style="--c: var(--series-1)"
			x={b.x + 1}
			y="34"
			width={b.w - 2}
			height="26"
			rx="3"
		/>
	{/each}
	<rect class="fill" x="30" y="78" width="180" height="3" rx="1.5" />
	<g class="t" style:transform="translate({markerX}px, 0px)">
		<path class="line" style="--c: var(--ink-2)" d="M0,18 L0,86" />
		<circle class="dot" cx="0" cy="18" r="5" />
	</g>
</svg>
