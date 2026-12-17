<!--
	Tile illustration, 3 phases: eight small rows travel to the table one at a time (eight trips); the same
	eight rows travel as one block (one trip); one red row in the block and the whole block bounces back.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const rows = [0, 1, 2, 3, 4, 5, 6, 7];
	// phase 0: rows spread out along the way (one trip each); phase 1: packed into one block at the table
	const x = (i: number) => (p === 0 ? 20 + i * 18 : p === 1 ? 160 : 70);
	const y = (i: number) => (p === 0 ? 30 + (i % 2) * 26 : 30 + i * 8);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<!-- the database table -->
	<rect class="cell null" x="150" y="22" width="70" height="76" rx="4" />
	{#each rows as i (i)}
		<rect
			class="t cell"
			class:no={p === 2 && i === 5}
			style="--c: var(--series-1)"
			style:transform="translate({x(i)}px, {y(i)}px)"
			x="0"
			y="0"
			width={p === 0 ? 14 : 50}
			height={p === 0 ? 14 : 6}
			rx="2"
		/>
	{/each}
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path class="line" style="--c: var(--critical)" d="M128,60 L140,48 M128,60 L140,72" />
	</g>
</svg>
