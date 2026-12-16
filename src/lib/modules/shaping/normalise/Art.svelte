<!--
	Tile illustration, 2 phases: a tall striped wide table; it gives way to three small tables (teams,
	conferences, personnel) with the personnel table the longest.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 2);
	const split = $derived(art.phase >= 1);
	const stripes = [0, 1, 2, 3, 4, 5];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<g class="t" style:opacity={split ? 0 : 1}>
		<rect class="fill" x="40" y="14" width="160" height="10" rx="3" />
		{#each stripes as i (i)}
			<rect
				class="soft"
				class:c2={i % 2 === 1}
				x="40"
				y={30 + i * 12}
				width="160"
				height="9"
				rx="2"
			/>
		{/each}
	</g>
	<g class="t" style:opacity={split ? 1 : 0}>
		<rect class="fill c1" x="16" y="14" width="48" height="8" rx="3" />
		<rect class="soft c1" x="16" y="28" width="48" height="9" rx="2" />
		<rect class="soft c1" x="16" y="41" width="48" height="9" rx="2" />
		<rect class="fill c3" x="74" y="14" width="48" height="8" rx="3" />
		<rect class="soft c3" x="74" y="28" width="48" height="9" rx="2" />
		<rect class="soft c3" x="74" y="41" width="48" height="9" rx="2" />
		<rect class="fill c2" x="132" y="14" width="92" height="8" rx="3" />
		<rect class="soft c2" x="132" y="28" width="92" height="9" rx="2" />
		<rect class="soft c2" x="132" y="41" width="92" height="9" rx="2" />
		<rect class="soft c2" x="132" y="54" width="92" height="9" rx="2" />
	</g>
</svg>
