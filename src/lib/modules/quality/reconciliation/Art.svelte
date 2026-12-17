<!--
	Tile illustration, 3 phases: a column of source rows on the left and target rows on the right, joined
	row by row; an extra row appears at the bottom of the target; it has no partner and turns red.
-->
<script lang="ts">
	import { ART_H, ART_W, P, range, rowY } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const rows = range(4);
	const y = (r: number) => rowY(0, r);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each rows as r (r)}
		<rect class="cell" x="40" y={y(r)} width="56" height={P - 3} rx="3" />
		<rect class="cell c2" x="144" y={y(r)} width="56" height={P - 3} rx="3" />
		<path class="guide" d="M98,{y(r) + 7} L142,{y(r) + 7}" />
	{/each}
	<g class="t" style:opacity={p >= 1 ? 1 : 0}>
		<rect class="t cell c2" class:no={p === 2} x="144" y={y(4)} width="56" height={P - 3} rx="3" />
	</g>
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path class="line dashed" style="--c: var(--critical)" d="M98,{y(4) + 7} L142,{y(4) + 7}" />
	</g>
</svg>
