<!--
	Tile illustration, 4 phases: one page of tiles with a token tag; a second page is requested with the
	token; more pages follow in a chain until the last has no token; the collected tiles are filtered and
	the category tiles (dashed, outlined) drop away.
-->
<script lang="ts">
	import { ART_H, ART_W, range } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const PAGES = 3;
	const px = (i: number) => 14 + i * 56;
	// 2 x 2 tiles per page; the last tile of every page is a category.
	const isCat = (k: number) => k === 3;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<g transform="translate(0 22)">
		{#each range(PAGES) as i (i)}
			<g
				class="t"
				style:opacity={i === 0 || p >= (i === 1 ? 1 : 2) ? 1 : 0}
				style:transition-delay="{p === i ? 100 : 0}ms"
			>
				<rect class="fill" x={px(i)} y="8" width="48" height="52" rx="4" />
				{#each range(4) as k (k)}
					<rect
						class="t cell c1"
						class:null={isCat(k)}
						x={px(i) + 5 + (k % 2) * 21}
						y={13 + Math.floor(k / 2) * 19}
						width="17"
						height="15"
						rx="2"
						style:opacity={isCat(k) && p >= 3 ? 0 : 1}
						style:stroke={isCat(k) ? 'var(--critical)' : undefined}
					/>
				{/each}
				{#if i < PAGES - 1}
					<circle
						class="t dot"
						style="--c: var(--accent)"
						cx={px(i) + 24}
						cy="52"
						r="3"
						style:opacity={p >= i + 1 ? 1 : 0}
					/>
				{/if}
			</g>
		{/each}
		{#each range(PAGES - 1) as i (i)}
			<path
				class="t"
				d="M {px(i) + 28} 52 H {px(i + 1) + 20}"
				fill="none"
				stroke="var(--accent)"
				stroke-width="1.5"
				stroke-dasharray="3 3"
				style:opacity={p >= i + 1 && (i === 0 || p >= 2) ? 1 : 0}
			/>
		{/each}
		<!-- the verdict: a tick over the collected team tiles -->
		<circle
			class="t dot"
			style="--c: var(--good)"
			cx={ART_W - 16}
			cy="70"
			r="5"
			style:opacity={p >= 3 ? 1 : 0}
		/>
	</g>
</svg>
