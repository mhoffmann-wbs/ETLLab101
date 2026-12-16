<!--
	Tile illustration, 4 phases: a text bar with three small bracket blocks; the blocks turn red (marked);
	they vanish, leaving a trailing gap behind the text; the gap closes and a green tick shows the clean bar.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const gone = $derived(p >= 2);
	const closed = $derived(p === 3);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<rect class="fill" x="28" y="26" width="184" height="12" rx="3" />
	<!-- the text -->
	<rect class="t cell" class:ok={closed} x="28" y="52" width="96" height="22" rx="3" />
	<!-- trailing gap: the space stays until the tidy-up -->
	<rect
		class="t fill"
		x="124"
		y="52"
		width={p === 2 ? 14 : 0}
		height="22"
		style:opacity={p === 2 ? 1 : 0}
	/>
	<!-- the bracket blocks -->
	<g class="t" style:opacity={gone ? 0 : 1}>
		<rect class="t cell" class:no={p === 1} x="128" y="52" width="24" height="22" rx="3" />
		<rect class="t cell" class:no={p === 1} x="156" y="52" width="24" height="22" rx="3" />
	</g>
	<!-- verdict -->
	<g class="t" style:opacity={closed ? 1 : 0}>
		<path class="line" style="--c: var(--good)" d="M106,98 L117,108 L136,86" />
	</g>
</svg>
