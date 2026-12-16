<!--
	Tile illustration, 4 phases: a column of count cells with one empty cell; the empty cell gets a red "0"
	block; the block turns into a dashed "unknown" cell; a green tick shows the honest column.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const rows = [28, 50, 72];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<rect class="fill" x="82" y="10" width="76" height="9" rx="3" />
	{#each rows as y, i (y)}
		{#if i === 1}
			<rect
				class="t cell"
				class:no={p === 1 || p === 2}
				class:null={p === 3}
				style="--c: var(--series-1)"
				x="82"
				{y}
				width="76"
				height="16"
				rx="3"
			/>
			<g class="t" style:opacity={p === 1 || p === 2 ? 1 : 0}>
				<rect class="ink" x="114" y={y + 3} width="12" height="10" rx="2" />
			</g>
		{:else}
			<rect class="cell" style="--c: var(--series-1)" x="82" {y} width="76" height="16" rx="3" />
			<rect class="ink" x="114" y={y + 3} width="12" height="10" rx="2" />
		{/if}
	{/each}
	<g class="t" style:opacity={p >= 2 ? 1 : 0}>
		{#if p === 2}
			<path class="line bad" d="M176,60 L194,78 M194,60 L176,78" />
		{:else}
			<path class="line" style="--c: var(--good)" d="M176,70 L186,80 L204,58" />
		{/if}
	</g>
</svg>
