<!--
	Tile illustration, 4 phases: one block of three rows (run 1); a dashed red copy of it appears (run 2);
	and a second one (run 3); then the copies fade away and run 1 gets green dots. At rest: the same rows,
	run after run, and nothing added.
-->
<script lang="ts">
	import { ART_H, ART_W, rowY, range } from '#lib/ui/art.ts';
	import { ArtPhases } from '#lib/ui/artPhases.svelte.ts';

	const art = new ArtPhases(() => 4);
	const p = $derived(art.phase);
	const BLOCKS = [22, 92, 162];
	const W = 56;
	const Y0 = 22;
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#each BLOCKS as x, b (b)}
		<!-- header: run b + 1 -->
		<rect
			class="fill c1 t"
			{x}
			y="8"
			width={W}
			height="10"
			rx="3"
			style:opacity={b === 0 || (b <= p && p < 3) ? 1 : 0}
		/>
		{#each range(3) as r (r)}
			<rect
				class="t cell c4"
				{x}
				y={rowY(Y0, r) - 3}
				width={W}
				height="14"
				rx="2"
				style:opacity={b === 0 || (b <= p && p < 3) ? 1 : 0}
			/>
			{#if b > 0}
				<rect
					class="t ghost bad"
					{x}
					y={rowY(Y0, r) - 3}
					width={W}
					height="14"
					rx="2"
					style:opacity={b <= p && p < 3 ? 1 : 0}
				/>
			{/if}
		{/each}
	{/each}
	<!-- run 1 is all that is left: every row has one check dot -->
	{#each range(3) as r (r)}
		<circle
			class="t dot"
			style="--c: var(--good)"
			cx={BLOCKS[0] + W + 9}
			cy={rowY(Y0, r) + 4}
			r="3.5"
			style:opacity={p >= 3 ? 1 : 0}
			style:transition-delay="{p === 3 ? r * 80 : 0}ms"
		/>
	{/each}
</svg>
