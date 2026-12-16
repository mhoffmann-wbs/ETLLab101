<!--
	Tile illustration, 3 phases: a child box arrives first and is red; the parent box appears; arrows attach the children.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const kids = [60, 140];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<g class="t" style:opacity={p >= 1 ? 1 : 0}>
		<rect class="t cell" style="--c: var(--series-1)" x="90" y="10" width="60" height="20" rx="3" />
		<rect class="ink" x="98" y="16" width="44" height="8" rx="2" />
	</g>
	{#each kids as x (x)}
		<g>
			<rect
				class="t cell"
				class:no={p === 0}
				style="--c: var(--series-2)"
				{x}
				y={64}
				width="40"
				height="20"
				rx="3"
			/>
			<rect class="ink" x={x + 7} y={70} width="26" height="8" rx="2" />
		</g>
		<g class="t" style:opacity={p === 2 ? 1 : 0}>
			<path class="line" style="--c: var(--good)" d="M120,30 L{x + 20},62" />
		</g>
	{/each}
</svg>
