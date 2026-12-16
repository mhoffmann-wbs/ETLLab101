<!--
	Tile illustration, 3 phases: a name tag and a key badge sit side by side; the tag's text changes
	(a new colour) while the badge stays the same; a green tick confirms the badge held.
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
	<rect class="t cell c1" class:hot={p >= 1} x="22" y="38" width="120" height="28" rx="4" />
	<rect class="fill" x="34" y="49" width="70" height="6" rx="3" />
	<rect class="t fill" x="34" y="49" width={p >= 1 ? 96 : 70} height="6" rx="3" />
	<rect class="ink c2" x="160" y="34" width="52" height="36" rx="8" />
	<rect class="fill c2" x="172" y="46" width="28" height="12" rx="3" />
	<path class="guide" d="M142,52 L160,52" />
	<g class="t" style:opacity={p === 2 ? 1 : 0}>
		<path class="line" style="--c: var(--good)" d="M178,82 L186,90 L200,76" />
	</g>
</svg>
