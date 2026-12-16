<!--
	Tile illustration, 4 phases: two text pieces (a "6" block and a "2001" block) sit apart; they slide
	together and fuse into one wide red block "62001"; a red cross appears; finally a gap opens between
	them again and a green tick shows the fix.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	// Phases 1 and 2: glued together. Phase 0 and 3: a gap between the pieces.
	const glued = $derived(p === 1 || p === 2);
	const gap = $derived(glued ? 0 : 14);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<!-- the label -->
	<rect class="fill" x="28" y="26" width="184" height="12" rx="3" />
	<!-- the two pieces -->
	<g class="t" style:transform="translate({-gap / 2}px, 0)">
		<rect
			class="t cell"
			class:no={glued}
			class:ok={p === 3}
			x="62"
			y="52"
			width="28"
			height="22"
			rx="3"
		/>
	</g>
	<g class="t" style:transform="translate({gap / 2}px, 0)">
		<rect
			class="t cell"
			class:no={glued}
			class:ok={p === 3}
			x="90"
			y="52"
			width="88"
			height="22"
			rx="3"
		/>
	</g>
	<!-- verdict -->
	<g class="t" style:opacity={p >= 2 ? 1 : 0}>
		{#if p === 2}
			<path class="line bad" d="M108,86 L132,106 M132,86 L108,106" />
		{:else if p === 3}
			<path class="line" style="--c: var(--good)" d="M106,98 L117,108 L136,86" />
		{/if}
	</g>
</svg>
