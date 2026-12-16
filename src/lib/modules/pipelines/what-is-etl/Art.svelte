<!--
	Tile illustration, 4 phases: a document icon on the left (the source); an arrow and a box "E" fills
	in; the "T" box fills in; the "L" box and a stack of table rows on the right fill in (the target).
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const BOX = [
		{ x: 52, k: 'c1', l: 'E' },
		{ x: 90, k: 'c2', l: 'T' },
		{ x: 128, k: 'c3', l: 'L' }
	];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<!-- the source: a page with lines -->
	<rect class="fill" x="12" y="14" width="26" height="36" rx="3" />
	{#each [0, 1, 2, 3] as i (i)}
		<rect class="t cell c4" x="17" y={20 + i * 7} width="16" height="3" rx="1.5" />
	{/each}
	<!-- the three steps -->
	{#each BOX as b, i (i)}
		<rect class="t null" x={b.x} y="22" width="30" height="20" rx="4" />
		<rect
			class="t cell {b.k}"
			x={b.x}
			y="22"
			width="30"
			height="20"
			rx="4"
			style:opacity={p >= i + 1 ? 1 : 0}
		/>
		<text
			class="t"
			x={b.x + 15}
			y="36"
			text-anchor="middle"
			font-size="11"
			font-weight="700"
			fill="var(--ink)"
			style:opacity={p >= i + 1 ? 1 : 0}
		>
			{b.l}
		</text>
		<path
			class="t"
			d="M{b.x - 10} 32 h6 m-3 -3 l3 3 l-3 3"
			fill="none"
			stroke="var(--axis)"
			stroke-width="1.5"
			stroke-linecap="round"
			style:opacity={p >= i + 1 ? 1 : 0.3}
		/>
	{/each}
	<!-- the target: table rows -->
	{#each [0, 1, 2] as i (i)}
		<rect
			class="t cell c4"
			x="168"
			y={20 + i * 9}
			width="26"
			height="6"
			rx="2"
			style:opacity={p >= 4 ? 1 : 0.15}
			style:transition-delay="{p === 4 ? i * 120 : 0}ms"
		/>
	{/each}
</svg>
