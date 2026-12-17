<!--
	Decorative illustration for a chapter tile on the start page (vocabulary in art.css). Each chapter
	tells a short story in phases (ArtPhases): while the tile is hovered or focused the phases play in a
	loop and CSS transitions animate between them. At rest it shows the last phase, the finished picture.
-->
<script lang="ts">
	import { ART_H, ART_W, BASE, P, colX as cx, range, rowY as ry, tr } from './art.ts';
	import { ArtPhases } from './artPhases.svelte.ts';

	let { chapter }: { chapter: string } = $props();

	const PHASES: Record<string, number> = {
		pipelines: 4,
		'extract-web': 3,
		'extract-sources': 4,
		cleaning: 3,
		shaping: 3,
		load: 3,
		quality: 3,
		operations: 4
	};
	const art = new ArtPhases(() => PHASES[chapter] ?? 1);
	const p = $derived(art.phase);

	// cleaning: the cells that carry a footnote mark
	const DIRTY = [true, false, true, false, true];
	// load: staging row → target row, and whether it updates a row that was there
	const TARGET = [1, 2, 3];
	const UPDATE = [true, false, false];
	// quality: the row that fails the check
	const BAD = 2;
	// operations: the run that fails and is retried
	const FAILED = 2;
	const runState = (i: number) =>
		p === 0 ? '' : p === 1 ? (i < 2 ? 'ok' : '') : p === 2 && i === FAILED ? 'no' : 'ok';
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#if chapter === 'pipelines'}
		<!-- a record travels through extract, transform and load, and lands as rows in a table -->
		{#each ['E', 'T', 'L'] as s, i (s)}
			<rect
				class="t cell"
				class:hot={p === i}
				x={20 + i * 75}
				y="12"
				width="50"
				height="30"
				rx="4"
			/>
			<text class="label" x={45 + i * 75} y="32" text-anchor="middle">{s}</text>
			{#if i < 2}<path class="guide" d="M{74 + i * 75},27 L{91 + i * 75},27" />{/if}
		{/each}
		<g class="t" style:transform={tr(Math.min(p, 2) * 75)}>
			<circle class="dot c2" cx="45" cy="54" r="5" />
		</g>
		{#each range(3) as r (r)}
			<rect
				class="t cell"
				class:ok={p >= 3}
				style:opacity={p >= 3 ? 1 : 0.3}
				style:transition-delay="{r * 80}ms"
				x="170"
				y={ry(48, r)}
				width="50"
				height="14"
				rx="2"
			/>
		{/each}
	{:else if chapter === 'extract-web'}
		<!-- a page with a table in it; the table is found, then lifted out as a grid -->
		<rect class="ink" x="16" y="8" width="104" height="104" rx="4" />
		{#each range(3) as l (l)}
			<rect class="soft" x="26" y={18 + l * 9} width={[70, 84, 56][l]} height="4" rx="2" />
		{/each}
		{#each range(3) as r (r)}
			{#each range(3) as c (c)}
				<rect class="cell" x={cx(26, c, 26)} y={ry(36, r)} width="26" height="14" rx="2" />
			{/each}
		{/each}
		<rect
			class="t guide"
			x="22"
			y="49"
			width="92"
			height="55"
			rx="3"
			style:opacity={p >= 1 ? 1 : 0}
		/>
		<g class="t" style:opacity={p >= 2 ? 1 : 0} style:transform={tr(p >= 2 ? 112 : 0)}>
			{#each range(3) as r (r)}
				{#each range(3) as c (c)}
					<rect class="ok" x={cx(26, c, 26)} y={ry(36, r)} width="26" height="14" rx="2" />
				{/each}
			{/each}
		</g>
	{:else if chapter === 'extract-sources'}
		<!-- an API, a paged result and a file each deliver rows into one table -->
		{#each range(3) as s (s)}
			{@const y = 10 + s * 36}
			<g class="c{s + 1}">
				{#if s === 1}
					<rect class="ink" x="28" y={y + 6} width="44" height="24" rx="3" />
					<rect class="ink" x="24" y={y + 3} width="44" height="24" rx="3" />
				{/if}
				<rect class="cell" x="20" {y} width="44" height="24" rx="3" />
				<text class="label" x="42" y={y + 16} text-anchor="middle">
					{['{ }', '1 2', 'a,b'][s]}
				</text>
				<path
					class="t line wire"
					d="M78,{y + 12} L148,{ry(18, s) + 7}"
					pathLength="1"
					style:stroke-dashoffset={p > s ? 0 : 1}
				/>
				<rect
					class="t"
					class:cell={p <= s}
					class:soft={p > s}
					x="150"
					y={ry(18, s)}
					width="70"
					height="14"
					rx="2"
				/>
			</g>
		{/each}
		<rect class="fill" x="150" y="18" width="70" height="14" rx="3" />
	{:else if chapter === 'cleaning'}
		<!-- a column of values, three with a stray mark; a pass over it removes the marks -->
		<rect class="fill" x="70" y="4" width="100" height="14" rx="3" />
		{#each range(5) as r (r)}
			<rect
				class="t cell"
				class:ok={p >= 2}
				style:transition-delay="{r * 60}ms"
				x="70"
				y={ry(4, r)}
				width="100"
				height="14"
				rx="2"
			/>
			{#if DIRTY[r]}
				<rect
					class="t no oc"
					x="156"
					y={ry(4, r) + 3}
					width="8"
					height="8"
					rx="1"
					style:opacity={p >= 2 ? 0 : 1}
					style:transform={p >= 2 ? 'scale(0)' : 'none'}
				/>
			{/if}
		{/each}
		<rect
			class="t guide"
			x="64"
			y={ry(4, 0) - 3}
			width="112"
			height={5 * P + 3}
			rx="4"
			style:opacity={p === 1 ? 1 : 0}
		/>
	{:else if chapter === 'shaping'}
		<!-- one wide table splits in two; the key column, copied to both, links them -->
		{#each range(5) as c (c)}
			<g class="t" style:transform={tr(c >= 3 && p >= 1 ? 45 : 0)}>
				<rect class="fill" x={cx(14, c, 30)} y="12" width="30" height="14" rx="3" />
				{#each range(4) as r (r)}
					<rect
						class="t cell"
						class:hot={c === 0 && p >= 2}
						x={cx(14, c, 30)}
						y={ry(12, r)}
						width="30"
						height="14"
						rx="2"
					/>
				{/each}
			</g>
		{/each}
		<g class="t" style:opacity={p >= 1 ? 1 : 0}>
			<rect class="fill" x={cx(14, 3, 30) + 12} y="12" width="30" height="14" rx="3" />
			{#each range(4) as r (r)}
				<rect
					class="t cell"
					class:hot={p >= 2}
					x={cx(14, 3, 30) + 12}
					y={ry(12, r)}
					width="30"
					height="14"
					rx="2"
				/>
			{/each}
		</g>
		<path
			class="t line wire c2"
			d="M29,{ry(12, 3) + 18} C29,{ry(12, 3) + 30} {cx(14, 3, 30) + 27},{ry(12, 3) + 30} {cx(
				14,
				3,
				30
			) + 27},{ry(12, 3) + 18}"
			pathLength="1"
			style:stroke-dashoffset={p >= 2 ? 0 : 1}
		/>
	{:else if chapter === 'load'}
		<!-- rows from staging move into the target table: one updates a row, two are inserted -->
		<rect class="fill" x="140" y="6" width="80" height="14" rx="3" />
		{#each range(4) as r (r)}
			<rect class={r < 2 ? 'cell' : 'null'} x="140" y={ry(6, r)} width="80" height="14" rx="2" />
		{/each}
		{#each range(3) as s (s)}
			<rect
				class="t cell c2"
				class:hot={p >= 2 && UPDATE[s]}
				class:ok={p >= 2 && !UPDATE[s]}
				style:transform={tr(p >= 1 ? 120 : 0, p >= 1 ? (TARGET[s] - s) * P : 0)}
				style:transition-delay="{s * 90}ms"
				x="20"
				y={ry(6, s)}
				width="80"
				height="14"
				rx="2"
			/>
		{/each}
	{:else if chapter === 'quality'}
		<!-- rows pass a check; the one that fails is set aside in quarantine -->
		<line class="axis" x1="118" y1="10" x2="118" y2="84" />
		<rect class="guide" x="86" y="92" width="68" height="22" rx="4" />
		{#each range(4) as r (r)}
			{@const bad = r === BAD}
			<rect
				class="t cell"
				class:ok={p >= 1 && !bad}
				class:no={p >= 1 && bad}
				style:transform={bad
					? tr(p >= 2 ? 70 : p >= 1 ? 30 : 0, p >= 2 ? 96 - ry(4, r) : 0)
					: tr(p >= 1 ? 140 : 0)}
				style:transition-delay="{r * 70}ms"
				x="20"
				y={ry(4, r)}
				width="60"
				height="14"
				rx="2"
			/>
		{/each}
	{:else if chapter === 'operations'}
		<!-- runs on a time axis go through one by one; one fails and is retried -->
		<line class="axis" x1="16" y1={BASE} x2="224" y2={BASE} />
		{#each range(5) as i (i)}
			<rect
				class="t cell {runState(i)}"
				style:transition-delay="{i * 70}ms"
				x={24 + i * 40}
				y={BASE - 32}
				width="28"
				height="28"
				rx="4"
			/>
		{/each}
		<path
			class="t line wire c2"
			d="M{24 + FAILED * 40 + 4},{BASE - 38} C{24 + FAILED * 40 + 4},{BASE - 62} {24 +
				FAILED * 40 +
				24},{BASE - 62} {24 + FAILED * 40 + 24},{BASE - 40}"
			pathLength="1"
			style:stroke-dashoffset={p >= 3 ? 0 : 1}
		/>
	{/if}
</svg>
