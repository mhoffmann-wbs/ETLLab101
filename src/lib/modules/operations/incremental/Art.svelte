<!--
	Tile illustration, 3 phases: a column of rows on the left, each with a hash mark; today's column on the
	right appears with two rows whose mark differs; arrows mark those two rows as the only ones written.
-->
<script lang="ts">
	import { ART_H, ART_W, P, range, rowY } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const rows = range(4);
	const CHANGED = [1, 3];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each rows as r (r)}
		<rect class="cell" x="44" y={rowY(0, r)} width="50" height={P - 3} rx="3" />
		<rect class="ink" x="98" y={rowY(0, r) + 3} width="8" height="8" rx="2" />
		<g class="t" style:opacity={p >= 1 ? 1 : 0}>
			<rect
				class="t cell"
				class:hot={p >= 1 && CHANGED.includes(r)}
				x="134"
				y={rowY(0, r)}
				width="50"
				height={P - 3}
				rx="3"
			/>
			<rect
				class="t ink"
				class:lit={p >= 1 && CHANGED.includes(r)}
				x="188"
				y={rowY(0, r) + 3}
				width="8"
				height="8"
				rx="2"
			/>
		</g>
	{/each}
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		{#each CHANGED as r (r)}
			<path
				class="line"
				style="--c: var(--series-2)"
				d="M128,{rowY(0, r) + 7} L110,{rowY(0, r) + 7}"
			/>
		{/each}
	</g>
</svg>
