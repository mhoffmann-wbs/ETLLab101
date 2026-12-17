<!--
	Tile illustration, 3 phases: two fingerprints, last run on top and today below, the same five parts;
	one part of today's fingerprint changes its shape; a red mark flags the part that no longer matches.
-->
<script lang="ts">
	import { ART_H, ART_W, range } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const parts = range(5);
	const W = [26, 18, 30, 22, 20];
	const x = (i: number) => 46 + W.slice(0, i).reduce((s, w) => s + w + 4, 0);
	const CHANGED = 2;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each parts as i (i)}
		<rect class="cell" x={x(i)} y="26" width={W[i]} height="22" rx="3" />
		<rect
			class="t ox cell"
			class:hot={p >= 1 && i === CHANGED}
			style:transform={p >= 1 && i === CHANGED ? 'scaleX(0.55)' : 'none'}
			x={x(i)}
			y="62"
			width={W[i]}
			height="22"
			rx="3"
		/>
	{/each}
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path
			class="line"
			style="--c: var(--critical)"
			d="M{x(CHANGED) + W[CHANGED] / 2},92 L{x(CHANGED) + W[CHANGED] / 2},104"
		/>
		<circle
			class="fill"
			style="--c: var(--critical)"
			cx={x(CHANGED) + W[CHANGED] / 2}
			cy="110"
			r="2.5"
		/>
	</g>
</svg>
