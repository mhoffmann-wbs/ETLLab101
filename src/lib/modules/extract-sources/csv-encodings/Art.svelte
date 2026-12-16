<!--
	Tile illustration, 4 phases: a file of bytes (a row of small squares) with one highlighted run; the
	same bytes read two ways below: the right reading puts a dash in a row of letters, the wrong one
	shows three odd marks; a cross appears on the broken row while the other rows keep their ticks.
-->
<script lang="ts">
	import { ART_H, ART_W, range, rowY as ry } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const Y0 = 4;
	const ROWS = 4;
	const BAD = 2;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<!-- the bytes of the file -->
	{#each range(10) as i (i)}
		<rect
			class="t cell {i >= 4 && i <= 6 ? 'c2' : 'c4'}"
			x={14 + i * 12}
			y={Y0}
			width="10"
			height="12"
			rx="2"
			style:opacity={p >= 0 ? 1 : 0}
		/>
	{/each}
	<!-- the decoded rows -->
	{#each range(ROWS) as r (r)}
		<rect
			class="fill"
			x="14"
			y={ry(Y0 + 18, r) - 4}
			width={r === BAD ? 40 : 100}
			height="10"
			rx="3"
			style:opacity={p >= 1 ? 1 : 0}
		/>
		{#if r === BAD}
			{#each range(3) as k (k)}
				<rect
					class="t cell c2"
					x={56 + k * 12}
					y={ry(Y0 + 18, r) - 4}
					width="10"
					height="10"
					rx="2"
					style:opacity={p >= 2 ? 1 : 0}
				/>
			{/each}
		{/if}
		<circle
			class="t dot"
			style="--c: {r === BAD ? 'var(--critical)' : 'var(--good)'}"
			cx="148"
			cy={ry(Y0 + 18, r) + 1}
			r="3.5"
			style:opacity={p >= 3 ? 1 : 0}
			style:transition-delay="{p === 3 ? r * 80 : 0}ms"
		/>
	{/each}
</svg>
