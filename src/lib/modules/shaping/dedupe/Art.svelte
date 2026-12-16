<!--
	Tile illustration, 3 phases: a stack of three identical rows; the two copies turn red; they slide out,
	one row stays and a green tick shows it.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const rows = [24, 48, 72];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<rect class="fill" x="60" y="10" width="100" height="8" rx="3" />
	{#each rows as y, i (y)}
		<g
			class="t"
			style:transform={i > 0 && p === 2 ? 'translateX(90px)' : 'none'}
			style:opacity={i > 0 && p === 2 ? 0 : 1}
		>
			<rect
				class="t cell"
				class:no={i > 0 && p >= 1}
				style="--c: var(--series-1)"
				x="60"
				{y}
				width="100"
				height="18"
				rx="3"
			/>
			<rect class="ink" x="68" y={y + 4} width="22" height="10" rx="2" />
			<rect class="ink" x="98" y={y + 4} width="22" height="10" rx="2" />
			<rect class="ink" x="128" y={y + 4} width="22" height="10" rx="2" />
		</g>
	{/each}
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path class="line" style="--c: var(--good)" d="M176,30 L186,40 L204,18" />
	</g>
</svg>
