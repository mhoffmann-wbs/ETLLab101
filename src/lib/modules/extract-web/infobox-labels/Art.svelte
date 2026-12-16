<!--
	Tile illustration, 4 phases: an infobox of label and value rows; the labels light up in turn (the
	mapping); one label ("Team colors") has no partner, its field slot on the right stays empty with a
	cross; an alias arrow appears and the slot fills with a tick.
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
		<!-- label and value of the infobox row -->
		<rect class="fill" x="14" y={ry(Y0, r)} width="46" height="14" rx="3" />
		<rect class="t cell c4" x="63" y={ry(Y0, r)} width="46" height="14" rx="2" />
		<!-- the field it maps to -->
		<rect
			class="t cell {r === 0 ? 'c1' : 'c2'}"
			x="150"
			y={ry(Y0, r)}
			width="76"
			height="14"
			rx="2"
			style:opacity={p >= (r === 0 ? 3 : 1) ? 1 : 0.15}
			style:transition-delay="{p === 1 ? r * 120 : 0}ms"
		/>
		<line
			class="t"
			x1="112"
			y1={ry(Y0, r) + 7}
			x2="146"
			y2={ry(Y0, r) + 7}
			stroke="var(--ink-2)"
			stroke-width="1.5"
			style:opacity={p >= (r === 0 ? 3 : 1) ? 1 : 0}
			style:transition-delay="{p === 1 ? r * 120 : 0}ms"
		/>
	{/each}
	<!-- the label without a partner: a cross, then an alias fixes it -->
	<text
		class="t"
		x="128"
		y={ry(Y0, 0) + 11}
		text-anchor="middle"
		fill="var(--critical)"
		font-size="11"
		style:opacity={p === 2 ? 1 : 0}
	>
		✗
	</text>
	<text
		class="t"
		x="128"
		y={ry(Y0, 0) + 11}
		text-anchor="middle"
		fill="var(--good)"
		font-size="11"
		style:opacity={p >= 3 ? 1 : 0}
	>
		✓
	</text>
</svg>
