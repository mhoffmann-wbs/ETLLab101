<!--
	Tile illustration, 3 phases: three layers of tests as sieves with gaps in different places; a bug (a
	dot) falls through the gaps of the first two layers; the third layer catches it and turns red.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	/** Each layer: its y and the x of its gap. */
	const layers = [
		{ y: 34, gap: 150 },
		{ y: 62, gap: 150 },
		{ y: 90, gap: 90 }
	];
	const X = 150;
	const dy = $derived(p === 0 ? 0 : p === 1 ? 58 : 68);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each layers as l, i (i)}
		<rect
			class="t cell"
			class:no={p === 2 && i === 2}
			x="50"
			y={l.y}
			width={l.gap - 8 - 50}
			height="8"
			rx="2"
		/>
		<rect
			class="t cell"
			class:no={p === 2 && i === 2}
			x={l.gap + 8}
			y={l.y}
			width={190 - l.gap - 8}
			height="8"
			rx="2"
		/>
	{/each}
	<g class="t" style:transform="translate(0px, {dy}px)">
		<circle class="fill bad" cx={X} cy="16" r="5" />
	</g>
</svg>
