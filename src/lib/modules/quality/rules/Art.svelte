<!--
	Tile illustration, 3 phases: four rows, each with a green tick from its row check; one row turns red
	with a cross; the rows are fine again, but the bar for the whole batch below them turns red.
-->
<script lang="ts">
	import { ART_H, ART_W, P, range, rowY } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const rows = range(4);
	const tick = (y: number) => `M162,${y + 7} L167,${y + 12} L176,${y + 2}`;
	const cross = (y: number) => `M163,${y + 2} L175,${y + 12} M175,${y + 2} L163,${y + 12}`;
	const sumY = rowY(4, 4) + 6;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each rows as r (r)}
		{@const y = rowY(4, r)}
		{@const bad = p === 1 && r === 2}
		<rect class="t cell" class:no={bad} x="64" {y} width="84" height={P - 3} rx="3" />
		<path
			class="line t"
			style="--c: {bad ? 'var(--critical)' : 'var(--good)'}"
			d={bad ? cross(y) : tick(y)}
		/>
	{/each}
	<rect
		class="t cell"
		class:no={p === 2}
		class:ok={p !== 2}
		x="64"
		y={sumY}
		width="84"
		height="12"
		rx="3"
	/>
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path class="line" style="--c: var(--critical)" d={cross(sumY - 1)} />
	</g>
</svg>
