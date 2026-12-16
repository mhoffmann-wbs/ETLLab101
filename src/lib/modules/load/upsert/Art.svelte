<!--
	Tile illustration, 3 phases: a row is in the table (id, a value, an empty cell); a new row with the same
	name arrives above it; the empty cell fills in and the id stays, the new row is gone.
-->
<script lang="ts">
	import { ART_H, ART_W } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 3);
	const p = $derived(art.phase);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<!-- the incoming row -->
	<g
		class="t"
		style:transform={p === 0 ? 'translateY(-14px)' : p === 1 ? 'none' : 'translateX(60px)'}
		style:opacity={p === 1 ? 1 : 0}
	>
		<rect class="cell" style="--c: var(--series-2)" x="50" y="22" width="140" height="18" rx="3" />
		<rect class="ink" x="58" y="26" width="18" height="10" rx="2" />
		<rect class="ink" x="86" y="26" width="46" height="10" rx="2" />
		<rect class="ink" x="140" y="26" width="42" height="10" rx="2" />
	</g>
	<!-- the row that is there -->
	<rect class="cell" style="--c: var(--series-1)" x="50" y="60" width="140" height="18" rx="3" />
	<rect class="ink" x="58" y="64" width="18" height="10" rx="2" />
	<rect class="ink" x="86" y="64" width="46" height="10" rx="2" />
	<rect
		class="t null"
		x="140"
		y="64"
		width="42"
		height="10"
		rx="2"
		style:opacity={p === 2 ? 0 : 1}
	/>
	<rect
		class="t fill"
		style="--c: var(--good)"
		x="140"
		y="64"
		width="42"
		height="10"
		rx="2"
		style:opacity={p === 2 ? 1 : 0}
	/>
	<path class="line" style="--c: var(--ink-2)" d="M67,86 L67,96" />
	<rect class="fill" x="58" y="98" width="18" height="4" rx="2" />
</svg>
