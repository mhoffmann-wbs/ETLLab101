<!--
	Tile illustration, 3 phases: five runs as bars of their duration on a time axis; the fourth bar grows
	three times as tall; a red marker flags it as an alert.
-->
<script lang="ts">
	import { ART_H, ART_W, BASE, range } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const runs = range(5);
	const SLOW = 3;
	const h = (i: number) => (i === SLOW && p >= 1 ? 66 : 22);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<line class="axis" x1="40" y1={BASE} x2="200" y2={BASE} />
	{#each runs as i (i)}
		<rect
			class="t fill"
			class:bad={p === 2 && i === SLOW}
			x={50 + i * 30}
			y={BASE - h(i)}
			width="20"
			height={h(i)}
			rx="2"
		/>
	{/each}
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<circle class="fill bad" cx={50 + SLOW * 30 + 10} cy={BASE - 66 - 12} r="5" />
	</g>
</svg>
