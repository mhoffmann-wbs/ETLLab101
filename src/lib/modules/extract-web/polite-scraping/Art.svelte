<!--
	Tile illustration, 4 phases: a row of page tiles; every page gets three request dots (one per team
	function); the cache removes the second and third dot of each page; the remaining requests are
	spread out along a time line (the polite pause).
-->
<script lang="ts">
	import { ART_H, ART_W, range } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const N = 5;
	const x = (i: number) => 22 + i * 40;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<!-- the pages -->
	{#each range(N) as i (i)}
		<rect class="fill" x={x(i)} y="14" width="32" height="22" rx="3" />
	{/each}
	<!-- three requests per page; a cache removes the repeats -->
	{#each range(N) as i (i)}
		{#each range(3) as k (k)}
			<circle
				class="t dot"
				style="--c: {k === 0 ? 'var(--accent)' : 'var(--critical)'}"
				cx={x(i) + 16}
				cy={46 + k * 12}
				r="4"
				style:opacity={p < 1 ? 0 : k > 0 && p >= 2 ? 0 : 1}
				style:transition-delay="{p === 1 ? (i * 3 + k) * 40 : 0}ms"
			/>
		{/each}
	{/each}
	<!-- time line: with a pause, the requests are spread out -->
	<line class="axis" x1="22" y1="96" x2="218" y2="96" />
	{#each range(N) as i (i)}
		<circle
			class="t dot"
			style="--c: var(--accent)"
			cx={x(i) + 16}
			cy="96"
			r="4"
			style:transform={`translateX(${p >= 3 ? 0 : (2 - i) * 22}px)`}
			style:opacity={p >= 2 ? 1 : 0}
		/>
	{/each}
</svg>
