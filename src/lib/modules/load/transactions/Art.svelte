<!--
	Tile illustration, 3 phases: a row of cells fills from the left; a break appears and the filled cells
	turn red; they all empty again (a green tick shows the tables are as before).
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const cells = [0, 1, 2, 3, 4, 5];
	const filled = (i: number) => (p === 0 ? i < 6 : p === 1 ? i < 3 : false);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each cells as i (i)}
		<rect
			class="t cell"
			class:no={p === 1 && i < 3}
			class:null={!filled(i)}
			style="--c: var(--series-1)"
			x={30 + i * 29}
			y="38"
			width="24"
			height="34"
			rx="3"
		/>
	{/each}
	<g class="t" style:opacity={p === 1 ? 1 : 0}>
		<path class="line" style="--c: var(--critical)" d="M118,24 L112,55 L124,62 L118,96" />
	</g>
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path class="line" style="--c: var(--good)" d="M96,92 L108,104 L134,82" />
	</g>
</svg>
