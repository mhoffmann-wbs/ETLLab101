<!--
	Tile illustration, 4 phases: a long text bar with a short block inside; the block is lifted out and
	slides down into a number slot; the slot turns green; a tick shows the range check passed.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<!-- the long text -->
	<rect class="fill" x="28" y="24" width="184" height="12" rx="3" />
	<!-- the number slot -->
	<rect class="ghost" style="--c: var(--ink-2)" x="92" y="84" width="56" height="24" rx="3" />
	<!-- the block read from the text, then lifted into the slot -->
	<g class="t" style:transform="translate(0px, {p >= 1 ? 60 : 0}px)">
		<rect class="t cell" class:ok={p >= 2} x="92" y="22" width="56" height="16" rx="3" />
	</g>
	<g class="t" style:opacity={p === 3 ? 1 : 0}>
		<path class="line" style="--c: var(--good)" d="M162,96 L172,106 L190,84" />
	</g>
</svg>
