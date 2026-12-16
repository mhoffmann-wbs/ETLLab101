<!--
	Tile illustration, 4 phases: three boxes in the ETL order (extract, transform, load) with a small
	table after the transform; the transform box slides behind the load box (ELT); a raw table appears
	under "load"; the transform box lights up on the database side and a clean table appears.
-->
<script lang="ts">
	import { ART_H, ART_W, range, rowY as ry } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	// Slot x of the three boxes: ETL order in phase 0, ELT order from phase 1 on.
	const W = 54;
	const X = [14, 14 + W + 14, 14 + 2 * (W + 14)];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<rect class="t ink c4" x={X[0]} y="12" width={W} height="22" rx="4" />
	<rect
		class="t ink c2 {p >= 3 ? 'lit' : ''}"
		x={X[1]}
		y="12"
		width={W}
		height="22"
		rx="4"
		style:transform={p >= 1 ? `translate(${X[2] - X[1]}px, 0px)` : 'none'}
	/>
	<rect
		class="t ink c1"
		x={X[2]}
		y="12"
		width={W}
		height="22"
		rx="4"
		style:transform={p >= 1 ? `translate(${X[1] - X[2]}px, 0px)` : 'none'}
	/>
	<!-- raw rows stored by the load step (ELT) -->
	{#each range(3) as r (r)}
		<rect
			class="t cell c4"
			x={X[1]}
			y={ry(30, r)}
			width={W}
			height="14"
			rx="2"
			style:opacity={p >= 2 ? 1 : 0}
			style:transition-delay="{p === 2 ? r * 90 : 0}ms"
		/>
	{/each}
	<!-- finished rows under the transform box -->
	{#each range(3) as r (r)}
		<rect
			class="t cell c3"
			x={X[2]}
			y={ry(30, r)}
			width={W}
			height="14"
			rx="2"
			style:opacity={p >= 3 ? 1 : 0}
			style:transition-delay="{p === 3 ? r * 90 : 0}ms"
		/>
	{/each}
	<circle
		class="t dot"
		style="--c: var(--good)"
		cx={X[2] + W - 6}
		cy={ry(30, 2) + 22}
		r="3.5"
		style:opacity={p >= 3 ? 1 : 0}
	/>
</svg>
