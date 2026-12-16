<!--
	Tile illustration, 5 phases: an empty grid of dashed slots; the conference cell stretches down over
	all rows; the two division cells stretch over their halves; the team cells fill the rest row by row.
-->
<script lang="ts">
	import { ART_H, ART_W, P, range, rowY as ry } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 5);
	const p = $derived(art.phase);
	const X0 = 30;
	const W = [40, 40, 64, 40];
	const x = (c: number) => X0 + W.slice(0, c).reduce((s, w) => s + w + 3, 0);
	const Y0 = 4;
	const ROWS = 5;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	<!-- header -->
	{#each range(4) as c (c)}
		<rect class="fill" x={x(c)} y={Y0 + 3} width={W[c]} height="14" rx="3" />
	{/each}
	<!-- empty slots -->
	{#each range(ROWS) as r (r)}
		{#each range(4) as c (c)}
			<!-- an empty slot disappears once its cell covers it (conference, divisions, teams) -->
			<rect
				class="t null"
				x={x(c)}
				y={ry(Y0 + 3, r)}
				width={W[c]}
				height="14"
				rx="2"
				style:opacity={p >= Math.min(c, 2) + 1 ? 0 : 1}
			/>
		{/each}
	{/each}
	<!-- conference: one cell over all rows -->
	<rect
		class="t cell otop c1"
		x={x(0)}
		y={ry(Y0 + 3, 0)}
		width={W[0]}
		height={ROWS * P - 3}
		rx="2"
		style:transform={p >= 1 ? 'none' : 'scaleY(0.2)'}
		style:opacity={p >= 1 ? 1 : 0}
	/>
	<!-- divisions: 3 rows + 2 rows -->
	{#each [[0, 3, 'c2'], [3, 2, 'c3']] as [start, n, cls], i (i)}
		<rect
			class="t cell otop {cls}"
			x={x(1)}
			y={ry(Y0 + 3, start as number)}
			width={W[1]}
			height={(n as number) * P - 3}
			rx="2"
			style:transform={p >= 2 ? 'none' : 'scaleY(0.3)'}
			style:opacity={p >= 2 ? 1 : 0}
			style:transition-delay="{p === 2 ? i * 200 : 0}ms"
		/>
	{/each}
	<!-- teams and coaches, row by row -->
	{#each range(ROWS) as r (r)}
		{#each [2, 3] as c (c)}
			<rect
				class="t cell c4"
				x={x(c)}
				y={ry(Y0 + 3, r)}
				width={W[c]}
				height="14"
				rx="2"
				style:opacity={p >= 3 ? 1 : 0}
				style:transition-delay="{p === 3 ? r * 90 : 0}ms"
			/>
		{/each}
	{/each}
	<!-- every team row lines up with its conference and division -->
	{#each range(ROWS) as r (r)}
		<circle
			class="t dot"
			style="--c: var(--good)"
			cx={X0 - 12}
			cy={ry(Y0 + 3, r) + 7}
			r="3.5"
			style:opacity={p >= 4 ? 1 : 0}
			style:transition-delay="{p === 4 ? r * 80 : 0}ms"
		/>
	{/each}
</svg>
