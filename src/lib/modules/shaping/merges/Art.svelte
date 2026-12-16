<!--
	Tile illustration, 4 phases: two columns of bars joined by lines; two bars have no partner; the unmatched
	rows fall away (inner merge); a green tick marks the check that counts the rows.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const ys = [16, 38, 60, 82];
	const lost = [1, 3];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each ys as y, i (y)}
		{@const gone = lost.includes(i)}
		<g class="t" style:opacity={gone && p >= 2 ? 0 : 1}>
			<rect class="cell" style="--c: var(--series-1)" x="22" {y} width="54" height="14" rx="3" />
			{#if gone}
				<path class="line bad" style:opacity={p >= 1 ? 1 : 0} d="M84,{y + 7} L96,{y + 7}" />
			{:else}
				<path class="line" d="M78,{y + 7} L122,{y + 7}" />
				<rect class="cell" style="--c: var(--series-2)" x="124" {y} width="54" height="14" rx="3" />
			{/if}
		</g>
	{/each}
	<g class="t" style:opacity={p >= 3 ? 1 : 0}>
		<path class="line" style="--c: var(--good)" d="M190,60 L200,70 L218,46" />
	</g>
</svg>
