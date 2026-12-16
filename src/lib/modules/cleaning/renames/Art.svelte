<!--
	Tile illustration, 3 phases: three name tags sit as separate rows; the two lower ones slide up and fuse
	with the first into one row; a green tick appears next to the single row.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
	const merged = $derived(p >= 1);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<rect class="fill" x="28" y="16" width="184" height="10" rx="3" />
	<g class="t" style:transform="translate(0px, 0px)">
		<rect class="t cell" class:ok={p === 2} x="50" y="38" width="120" height="16" rx="3" />
	</g>
	<g
		class="t"
		style:transform="translate(0px, {merged ? -22 : 0}px)"
		style:opacity={merged ? 0.5 : 1}
	>
		<rect class="t cell c2" x="50" y="60" width="120" height="16" rx="3" />
	</g>
	<g
		class="t"
		style:transform="translate(0px, {merged ? -44 : 0}px)"
		style:opacity={merged ? 0.5 : 1}
	>
		<rect class="t cell c3" x="50" y="82" width="120" height="16" rx="3" />
	</g>
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path class="line" style="--c: var(--good)" d="M184,46 L192,54 L206,36" />
	</g>
</svg>
