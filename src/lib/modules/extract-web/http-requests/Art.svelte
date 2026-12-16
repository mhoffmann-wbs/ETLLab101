<!--
	Tile illustration, 4 phases: an empty time axis; then three attempts appear one by one, each a light wait
	segment and a request bar with a status dot: 429, 429 (orange), then 200 (green). At rest: all three.
-->
<script lang="ts">
	import { ART_H, ART_W, range } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	// [x, width, colour class] of the three request bars, after a wait segment each
	const bars: [number, number, string][] = [
		[30, 22, 'c4'],
		[88, 22, 'c4'],
		[168, 22, 'c6']
	];
	const waits: [number, number][] = [
		[22, 8],
		[52, 36],
		[110, 58]
	];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<line class="axis" x1="22" y1="88" x2="224" y2="88" />
	{#each range(3) as i (i)}
		<g class="t" style:opacity={p >= i + 1 ? 1 : 0}>
			<rect
				class="t ghost"
				x={waits[i][0]}
				y={22 + i * 20}
				width={waits[i][1]}
				height="14"
				rx="3"
			/>
			<rect
				class="fill {bars[i][2]}"
				x={bars[i][0]}
				y={22 + i * 20}
				width={bars[i][1]}
				height="14"
				rx="3"
			/>
			<circle
				class="dot {i < 2 ? 'hot' : 'ok'}"
				cx={bars[i][0] + bars[i][1] + 10}
				cy={29 + i * 20}
				r="4"
			/>
		</g>
	{/each}
</svg>
