<!--
	Tile illustration, 4 phases: five snapshots of the table (the first three have no caption bar); a probe
	on the caption bar (found only on the last one: four red, one green); the header rows light up; all
	five probes turn green.
-->
<script lang="ts">
	import { ART_H, ART_W, range } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const W = 38;
	const X0 = 8;
	const x = (i: number) => X0 + i * (W + 6);
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each range(5) as i (i)}
		<!-- caption bar: only the last two snapshots have one -->
		{#if i >= 3}
			<rect
				class="t fill c2"
				x={x(i)}
				y="14"
				width={W}
				height="6"
				rx="2"
				style:opacity={p >= 0 ? 1 : 0}
			/>
		{:else}
			<rect class="t null" x={x(i)} y="14" width={W} height="6" rx="2" />
		{/if}
		<!-- header row: lights up when selected by its names -->
		<rect
			class="t cell c1"
			x={x(i)}
			y="24"
			width={W}
			height="10"
			rx="2"
			style:opacity={p >= 2 ? 0 : 1}
		/>
		<rect
			class="t ok"
			x={x(i)}
			y="24"
			width={W}
			height="10"
			rx="2"
			style:opacity={p >= 2 ? 1 : 0}
		/>
		{#each range(3) as r (r)}
			<rect class="t cell c1" x={x(i)} y={38 + r * 12} width={W} height="9" rx="2" />
		{/each}
		<!-- probe result below the table -->
		<circle
			class="t dot"
			style="--c: {p >= 2 || i === 4 ? 'var(--good)' : 'var(--critical)'}"
			cx={x(i) + W / 2}
			cy="90"
			r="5"
			style:opacity={p >= 1 ? 1 : 0}
		/>
	{/each}
</svg>
