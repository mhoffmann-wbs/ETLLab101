<!--
	Tile illustration, 4 phases: a rendered infobox on the left (label and value bars) and a wikitext
	source on the right ("| key = value" bars); the left labels turn dashed with a cross (renamed); the
	right keys keep a tick; the right values show a raw tail that is cut off in the last phase.
-->
<script lang="ts">
	import { ART_H, ART_W, range, rowY as ry } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const Y0 = 4;
	const ROWS = 4;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each range(ROWS) as r (r)}
		<!-- rendered side: label and value -->
		<rect class="fill" x="10" y={ry(Y0, r)} width="38" height="14" rx="3" />
		<rect class="t cell c4" x="51" y={ry(Y0, r)} width="46" height="14" rx="2" />
		{#if r < 2}
			<rect
				class="t null"
				x="10"
				y={ry(Y0, r)}
				width="38"
				height="14"
				rx="3"
				style:opacity={p >= 1 ? 1 : 0}
			/>
		{/if}
		<!-- source side: key and value, the value with a raw tail -->
		<rect class="t cell c1" x="130" y={ry(Y0, r)} width="34" height="14" rx="2" />
		<rect class="t cell c2" x="167" y={ry(Y0, r)} width={p >= 3 ? 40 : 58} height="14" rx="2" />
		<rect
			class="t null"
			x="209"
			y={ry(Y0, r)}
			width="18"
			height="14"
			rx="2"
			style:opacity={p >= 2 && p < 3 ? 1 : 0}
		/>
	{/each}
	<text
		class="t"
		x="113"
		y={ry(Y0, 0) + 11}
		text-anchor="middle"
		fill="var(--critical)"
		font-size="11"
		style:opacity={p >= 1 ? 1 : 0}
	>
		✗
	</text>
	<text
		class="t"
		x="113"
		y={ry(Y0, 2) + 11}
		text-anchor="middle"
		fill="var(--good)"
		font-size="11"
		style:opacity={p >= 1 ? 1 : 0}
	>
		✓
	</text>
</svg>
