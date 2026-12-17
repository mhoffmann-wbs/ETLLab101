<!--
	Tile illustration, 3 phases: four rows head for a table on the right; one row turns red; the red row
	drops into a dashed box below while the other three move into the table.
-->
<script lang="ts">
	import { ART_H, ART_W, P, range, rowY, tr } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const rows = range(4);
	const BAD = 1;
	/** Where row r sits in each phase: on the left, then in the table or in the box. */
	const at = (r: number) => {
		if (p < 2) return tr(0);
		if (r === BAD) return tr(96, 87 - rowY(4, r));
		const k = r < BAD ? r : r - 1;
		return tr(110, rowY(4, k) - rowY(4, r));
	};
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<rect class="guide" x="140" y="16" width="70" height="58" rx="4" />
	<rect class="guide" x="126" y="82" width="70" height="24" rx="4" />
	{#each rows as r (r)}
		<g class="t" style:transform={at(r)}>
			<rect
				class="t cell"
				class:no={p >= 1 && r === BAD}
				x="34"
				y={rowY(4, r)}
				width="64"
				height={P - 3}
				rx="3"
			/>
		</g>
	{/each}
</svg>
