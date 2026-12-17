<!--
	Tile illustration, 3 phases: a small DAG, one node on top fanning out to three below through a middle
	node; one bottom node turns red; the other two stay green while the red one gets a retry arrow.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const leaves = [70, 120, 170];
	const BAD = 1;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<path class="guide" d="M120,26 L120,48" />
	{#each leaves as x (x)}
		<path class="guide" d="M120,60 L{x},84" />
	{/each}
	<rect class="cell" x="102" y="10" width="36" height="16" rx="4" />
	<rect class="cell" x="102" y="46" width="36" height="16" rx="4" />
	{#each leaves as x, i (x)}
		<rect
			class="t cell"
			class:no={p >= 1 && i === BAD}
			class:ok={p >= 1 && i !== BAD}
			x={x - 18}
			y="84"
			width="36"
			height="16"
			rx="4"
		/>
	{/each}
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path class="line" d="M144,92 C160,110 92,112 100,94" style="--c: var(--series-2)" />
	</g>
</svg>
