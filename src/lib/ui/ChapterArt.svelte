<!--
	Decorative illustration for a chapter tile on the start page (vocabulary in art.css). Each chapter
	tells a short story in phases (ArtPhases): while the tile is hovered or focused the phases play in a
	loop and CSS transitions animate between them. At rest it shows the last phase, the finished picture.
-->
<script lang="ts">
	import { ART_H, ART_W, P, colX as cx, range, rowY as ry, tr } from './art.ts';
	import { ArtPhases } from './artPhases.svelte.ts';

	let { chapter: etlChapter }: { chapter: string } = $props();
	// Placeholder: each ETL chapter borrows the closest SQLLab picture until it gets its own art
	// (see the backlog in PLAN.md).
	const BORROWED: Record<string, string> = {
		pipelines: 'tables',
		'extract-web': 'select',
		'extract-sources': 'set-operations',
		cleaning: 'functions',
		shaping: 'joins',
		load: 'changing-data',
		quality: 'filtering',
		operations: 'transactions'
	};
	const chapter = $derived(BORROWED[etlChapter] ?? etlChapter);

	const PHASES: Record<string, number> = {
		tables: 5,
		select: 4,
		filtering: 7,
		null: 5,
		functions: 6,
		aggregation: 4,
		joins: 5,
		subqueries: 5,
		'set-operations': 5,
		'window-functions': 5,
		'changing-data': 5,
		'creating-tables': 5,
		modelling: 4,
		indexes: 5,
		transactions: 6
	};
	const art = new ArtPhases(() => PHASES[chapter] ?? 1);
	const p = $derived(art.phase);

	// filtering: which rows pass, and where they end up
	const KEEP = [true, false, true, true, false];
	const RANK = [0, 0, 1, 2, 0];
	// null: the cells that become NULL, in order
	const NULLS: [number, number][] = [
		[0, 2],
		[2, 1],
		[3, 3]
	];
	const nullAt = (r: number, c: number) => NULLS.findIndex(([nr, nc]) => nr === r && nc === c);
	// functions: input and output widths per row
	const IN_W = [44, 30, 48, 36];
	const OUT_W = [26, 40, 18, 32];
	// aggregation: group of each row (A = 0, B = 1), its position once sorted, its group's first row
	const GROUP = [0, 1, 0, 1, 0];
	const SORTED = [0, 3, 1, 4, 2];
	// joins: left row → right row
	const MATCH: [number, number][] = [
		[0, 1],
		[1, 0],
		[3, 2]
	];
	const matchOf = (side: 0 | 1, row: number) => MATCH.findIndex((m) => m[side] === row);
	// window functions: running total per row as a bar width
	const RUNNING = [3, 4, 8, 10, 15].map((v) => (v / 15) * 90);
	// modelling: left row → right row through link row k
	const LINKS: [number, number][] = [
		[0, 0],
		[1, 2],
		[3, 1]
	];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#if chapter === 'tables'}
		<!-- a table fills up row by row; then its key column lights up -->
		{@const shown = [0, 2, 4, 5, 5][p]}
		<rect class="fill" x="40" y="12" width="169" height="14" rx="3" />
		{#each range(5) as r (r)}
			<g class="t" style:opacity={r < shown ? 1 : 0} style:transform={tr(0, r < shown ? 0 : -8)}>
				{#each range(4) as c (c)}
					<rect
						class="t cell"
						class:ok={c === 0 && p >= 4}
						style:transition-delay="{c * 50 + (p >= 4 ? r * 60 : 0)}ms"
						x={cx(40, c, 40)}
						y={ry(12, r)}
						width="40"
						height="14"
						rx="2"
					/>
				{/each}
			</g>
		{/each}
	{:else if chapter === 'select'}
		<!-- two columns are picked one after the other; the rest goes, the picks close ranks -->
		{#each range(4) as c (c)}
			{@const picked = (c === 0 && p >= 1) || (c === 2 && p >= 2)}
			<g
				class="t"
				style:opacity={p >= 3 && c % 2 === 1 ? 0 : 1}
				style:transform={tr(p >= 3 && c === 0 ? 43 : 0)}
			>
				<rect class="fill" x={cx(30, c, 40)} y="12" width="40" height="14" rx="3" />
				{#each range(5) as r (r)}
					<rect
						class="t cell"
						class:hot={picked}
						style:transition-delay="{r * 60}ms"
						x={cx(30, c, 40)}
						y={ry(12, r)}
						width="40"
						height="14"
						rx="2"
					/>
				{/each}
			</g>
		{/each}
	{:else if chapter === 'filtering'}
		<!-- WHERE checks one row at a time; the rows that pass move up together -->
		<rect class="fill" x="40" y="12" width="153" height="14" rx="3" />
		{#each range(5) as r (r)}
			{@const judged = r < p}
			<g
				class="t"
				style:opacity={judged && !KEEP[r] ? (p >= 6 ? 0 : 0.18) : 1}
				style:transform={tr(0, p >= 6 && KEEP[r] ? (RANK[r] - r) * P : 0)}
			>
				{#each range(4) as c (c)}
					<rect
						class="t cell"
						class:ok={judged && KEEP[r]}
						x={cx(40, c, 36)}
						y={ry(12, r)}
						width="36"
						height="14"
						rx="2"
					/>
				{/each}
				<circle
					class="t dot oc"
					class:c3={KEEP[r]}
					class:bad={!KEEP[r]}
					cx="206"
					cy={ry(12, r) + 7}
					r="4"
					style:opacity={judged ? 1 : 0}
					style:transform={judged ? 'none' : 'scale(0)'}
				/>
			</g>
		{/each}
		<rect
			class="t guide"
			x="34"
			y={ry(12, 0) - 3}
			width="182"
			height="20"
			rx="4"
			style:opacity={p < 5 ? 1 : 0}
			style:transform={tr(0, Math.min(p, 4) * P)}
		/>
	{:else if chapter === 'null'}
		<!-- three values go missing one by one; IS NULL then finds exactly those -->
		<rect class="fill" x="40" y="12" width="169" height="14" rx="3" />
		{#each range(5) as r (r)}
			{#each range(4) as c (c)}
				{@const n = nullAt(r, c)}
				{@const gone = n >= 0 && p > n}
				<rect
					class="t cell oc"
					x={cx(40, c, 40)}
					y={ry(12, r)}
					width="40"
					height="14"
					rx="2"
					style:opacity={gone ? 0 : p >= 4 ? 0.4 : 1}
					style:transform={gone ? 'scale(0.6)' : 'none'}
				/>
				{#if n >= 0}
					<rect
						class="t null"
						class:found={p >= 4}
						x={cx(40, c, 40)}
						y={ry(12, r)}
						width="40"
						height="14"
						rx="2"
						style:opacity={gone ? 1 : 0}
					/>
				{/if}
			{/each}
		{/each}
	{:else if chapter === 'functions'}
		<!-- each value goes through the function and comes out changed -->
		<rect class="fill" x="16" y="12" width="48" height="14" rx="3" />
		<rect class="fill c3" x="176" y="12" width="48" height="14" rx="3" />
		<path class="axis" d="M70,56H92M148,56H170" />
		<rect
			class="t ink box"
			class:busy={p >= 1 && p <= 4}
			x="96"
			y="38"
			width="48"
			height="36"
			rx="8"
		/>
		<text class="label" x="120" y="60" text-anchor="middle">f(x)</text>
		{#each range(4) as r (r)}
			<rect
				class="t cell"
				class:hot={r === p - 1 && p <= 4}
				x="16"
				y={ry(12, r)}
				width={IN_W[r]}
				height="14"
				rx="2"
			/>
			<rect
				class="t ok"
				x="176"
				y={ry(12, r)}
				width={OUT_W[r]}
				height="14"
				rx="2"
				style:opacity={r < p ? 1 : 0}
				style:transform={tr(r < p ? 0 : -28)}
			/>
		{/each}
	{:else if chapter === 'aggregation'}
		<!-- rows sort into their groups, each group folds into one row, and the counts appear -->
		<rect class="fill" x="20" y="12" width="24" height="14" rx="3" />
		<rect class="fill" x="47" y="12" width="40" height="14" rx="3" />
		<rect
			class="t fill c3"
			x="96"
			y="12"
			width="108"
			height="14"
			rx="3"
			style:opacity={p >= 3 ? 1 : 0}
		/>
		{#each range(5) as r (r)}
			{@const first = r < 2}
			{@const to = p >= 2 ? GROUP[r] : p >= 1 ? SORTED[r] : r}
			<g
				class="t"
				style:transform={tr(0, (to - r) * P)}
				style:opacity={p >= 2 && !first ? 0 : 1}
				style:transition-delay="{r * 50}ms"
			>
				<rect class={GROUP[r] ? 'gb' : 'ga'} x="20" y={ry(12, r)} width="24" height="14" rx="2" />
				<rect class="cell" x="47" y={ry(12, r)} width="40" height="14" rx="2" />
			</g>
		{/each}
		{#each [108, 72] as w, g (g)}
			<rect
				class="t ox {g ? 'gb' : 'ga'}"
				x="96"
				y={ry(12, g)}
				width={w}
				height="14"
				rx="2"
				style:transform={p >= 3 ? 'none' : 'scaleX(0)'}
				style:opacity={p >= 3 ? 1 : 0}
				style:transition-delay="{g * 120}ms"
			/>
		{/each}
	{:else if chapter === 'joins'}
		<!-- matching keys are linked one pair at a time; then the partners line up side by side -->
		<rect class="fill" x="14" y="12" width="63" height="14" rx="3" />
		{#each range(4) as r (r)}
			{@const k = matchOf(0, r)}
			<g class="t" style:opacity={p >= 4 && k < 0 ? 0.15 : 1}>
				<rect class="cell" x="14" y={ry(12, r)} width="30" height="14" rx="2" />
				<rect
					class="t cell"
					class:hot={k >= 0 && p > k}
					x="47"
					y={ry(12, r)}
					width="30"
					height="14"
					rx="2"
				/>
			</g>
		{/each}
		{#each MATCH as [a, b], k (k)}
			<path
				class="t line c2 wire"
				d="M80,{36 + a * P}L147,{36 + b * P}"
				pathLength="1"
				style:stroke-dashoffset={p > k ? 0 : 1}
				style:opacity={p >= 4 ? 0 : 1}
			/>
		{/each}
		<g class="c2">
			<rect
				class="t fill"
				x="150"
				y="12"
				width="63"
				height="14"
				rx="3"
				style:transform={tr(p >= 4 ? -70 : 0)}
			/>
			{#each range(4) as r (r)}
				{@const k = matchOf(1, r)}
				<g
					class="t"
					style:transform={tr(
						p >= 4 && k >= 0 ? -70 : 0,
						p >= 4 && k >= 0 ? (MATCH[k][0] - r) * P : 0
					)}
					style:opacity={p >= 4 && k < 0 ? 0 : 1}
				>
					<rect
						class="t cell"
						class:hot={k >= 0 && p > k}
						x="150"
						y={ry(12, r)}
						width="30"
						height="14"
						rx="2"
					/>
					<rect class="cell" x="183" y={ry(12, r)} width="30" height="14" rx="2" />
				</g>
			{/each}
		</g>
	{:else if chapter === 'subqueries'}
		<!-- the inner query folds into one value, hands it out, and the outer query filters with it -->
		<rect class="fill" x="16" y="12" width="90" height="14" rx="3" />
		{#each range(5) as r (r)}
			{@const keep = r === 1 || r === 3}
			<g class="t" style:opacity={p >= 4 && !keep ? 0.18 : 1} style:transition-delay="{r * 50}ms">
				{#each range(3) as c (c)}
					<rect
						class="t cell"
						class:hot={p >= 4 && keep}
						x={cx(16, c, 28)}
						y={ry(12, r)}
						width="28"
						height="14"
						rx="2"
					/>
				{/each}
			</g>
		{/each}
		<rect class="guide" x="144" y="10" width="82" height="98" rx="6" />
		<g class="c2">
			<rect class="fill" x="158" y="20" width="54" height="14" rx="3" />
			{#each range(4) as r (r)}
				<rect
					class="t cell"
					x="158"
					y={ry(20, r)}
					width="54"
					height="14"
					rx="2"
					style:transform={tr(0, p >= 1 ? (1.5 - r) * P : 0)}
					style:opacity={p >= 2 ? 0 : p >= 1 ? 0.5 : 1}
				/>
			{/each}
		</g>
		<rect
			class="t hot oc"
			x="170"
			y={ry(20, 1) + 8}
			width="30"
			height="14"
			rx="3"
			style:opacity={p >= 2 ? 1 : 0}
			style:transform="{tr(p >= 3 ? -58 : 0)} scale({p >= 2 ? 1 : 0.2})"
		/>
	{:else if chapter === 'set-operations'}
		<!-- both results stack into one; UNION drops the row that appears twice -->
		<rect class="guide" x="143" y="15" width="77" height="77" rx="5" />
		<text class="t label" x="104" y="60" text-anchor="middle" style:opacity={p >= 1 ? 1 : 0}>
			UNION
		</text>
		{#each [14, 31, 72, 89] as y, i (i)}
			<g class={i < 2 ? 'c1' : 'c2'} opacity="0.35">
				<rect class="ghost" x="16" {y} width="30" height="14" rx="2" />
				<rect class="ghost" x="49" {y} width={i === 1 || i === 2 ? 18 : 30} height="14" rx="2" />
			</g>
		{/each}
		{#each [0, 1, 2, 3] as i (i)}
			{@const fromY = [14, 31, 72, 89][i]}
			{@const moved = p >= (i < 2 ? 1 : 2)}
			{@const slot = i === 3 && p >= 4 ? 2 : i}
			{@const dup = i === 2 && p >= 3}
			<g
				class="t {i < 2 ? 'c1' : 'c2'}"
				style:transform={tr(moved ? 134 : 0, moved ? 22 + slot * P - fromY : 0)}
				style:opacity={i === 2 && p >= 4 ? 0 : 1}
				style:transition-delay="{(i % 2) * 90}ms"
			>
				<rect class="t cell" class:no={dup} x="16" y={fromY} width="30" height="14" rx="2" />
				<rect
					class="t cell"
					class:no={dup}
					x="49"
					y={fromY}
					width={i === 1 || i === 2 ? 18 : 30}
					height="14"
					rx="2"
				/>
			</g>
		{/each}
	{:else if chapter === 'window-functions'}
		<!-- the window grows one row at a time; every row keeps its place and gets a running total -->
		<rect class="fill" x="26" y="12" width="90" height="14" rx="3" />
		<rect class="fill c2" x="124" y="12" width="90" height="14" rx="3" />
		<rect
			class="t soft c2"
			x="22"
			y={ry(12, 0) - 3}
			width="196"
			height="20"
			rx="4"
			style:transform={tr(0, p * P)}
		/>
		<path
			class="t line c2 otop"
			d="M16,{ry(12, 0)}V{ry(12, 4) + 14}"
			style:transform="scaleY({(p + 1) / 5})"
		/>
		{#each range(5) as r (r)}
			{#each range(3) as c (c)}
				<rect class="cell" x={cx(26, c, 28)} y={ry(12, r)} width="28" height="14" rx="2" />
			{/each}
			<rect class="cell" x="124" y={ry(12, r)} width="90" height="14" rx="2" />
			<rect
				class="t hot ox"
				x="124"
				y={ry(12, r)}
				width={RUNNING[r]}
				height="14"
				rx="2"
				style:transform={r <= p ? 'none' : 'scaleX(0)'}
				style:opacity={r <= p ? 1 : 0}
			/>
		{/each}
	{:else if chapter === 'changing-data'}
		<!-- INSERT adds a row, UPDATE changes two values, DELETE removes a row and the rest moves up -->
		<rect class="fill" x="40" y="12" width="169" height="14" rx="3" />
		{#each range(5) as r (r)}
			{@const inserted = r === 4}
			<g
				class="t"
				style:opacity={(inserted && p < 1) || (r === 2 && p >= 4) ? 0 : 1}
				style:transform={tr(inserted && p < 1 ? 28 : 0, r >= 3 && p >= 4 ? -P : 0)}
			>
				{#each range(4) as c (c)}
					<rect
						class="t cell"
						class:ok={inserted}
						class:hot={r === 1 && c >= 2 && p >= 2}
						class:no={r === 2 && p >= 3}
						style:transition-delay="{c * 50}ms"
						x={cx(40, c, 40)}
						y={ry(12, r)}
						width="40"
						height="14"
						rx="2"
					/>
				{/each}
			</g>
		{/each}
	{:else if chapter === 'creating-tables'}
		<!-- the columns are defined one by one (the rows stay empty); then ALTER TABLE adds one more -->
		<text class="t label" x="120" y="60" text-anchor="middle" style:opacity={p === 0 ? 1 : 0}>
			CREATE TABLE
		</text>
		<rect
			class="t guide"
			x="161"
			y="8"
			width="48"
			height="90"
			rx="4"
			style:opacity={p >= 4 ? 1 : 0}
		/>
		{#each range(4) as c (c)}
			{@const shown = p > c}
			<g class={c === 3 ? 'c3' : 'c1'}>
				<rect
					class="t fill ox"
					x={cx(36, c, 40)}
					y="12"
					width="40"
					height="14"
					rx="3"
					style:opacity={shown ? 1 : 0}
					style:transform={shown ? 'none' : 'scaleX(0.1)'}
				/>
				{#each range(4) as r (r)}
					<rect
						class="t null"
						x={cx(36, c, 40)}
						y={ry(12, r)}
						width="40"
						height="14"
						rx="2"
						style:opacity={shown ? 1 : 0}
						style:transition-delay="{shown ? 150 + r * 70 : 0}ms"
					/>
				{/each}
			</g>
		{/each}
	{:else if chapter === 'modelling'}
		<!-- the link table gets one row per pair, wiring a row on the left to a row on the right -->
		<rect class="fill" x="14" y="12" width="63" height="14" rx="3" />
		<rect class="fill c3" x="104" y="30" width="31" height="14" rx="3" />
		<rect class="fill c2" x="166" y="12" width="63" height="14" rx="3" />
		{#each range(4) as r (r)}
			{@const a = LINKS.findIndex((l) => l[0] === r)}
			{@const b = LINKS.findIndex((l) => l[1] === r)}
			<rect class="cell" x="14" y={ry(12, r)} width="30" height="14" rx="2" />
			<rect
				class="t cell"
				class:hot={a >= 0 && p > a}
				x="47"
				y={ry(12, r)}
				width="30"
				height="14"
				rx="2"
			/>
			<g class="c2">
				<rect
					class="t cell"
					class:hot={b >= 0 && p > b}
					x="166"
					y={ry(12, r)}
					width="30"
					height="14"
					rx="2"
				/>
				<rect class="cell" x="199" y={ry(12, r)} width="30" height="14" rx="2" />
			</g>
		{/each}
		{#each LINKS as [a, b], k (k)}
			<g
				class="t c3 oc"
				style:opacity={p > k ? 1 : 0}
				style:transform={p > k ? 'none' : 'scale(0.4)'}
			>
				<rect class="soft" x="104" y={ry(30, k)} width="14" height="14" rx="2" />
				<rect class="soft" x="121" y={ry(30, k)} width="14" height="14" rx="2" />
			</g>
			<path
				class="t line wire"
				d="M79,{36 + a * P}L102,{54 + k * P}"
				pathLength="1"
				style:stroke-dashoffset={p > k ? 0 : 1}
			/>
			<path
				class="t line c2 wire"
				d="M137,{54 + k * P}L164,{36 + b * P}"
				pathLength="1"
				style:stroke-dashoffset={p > k ? 0 : 1}
				style:transition-delay="{p > k ? 300 : 0}ms"
			/>
		{/each}
	{:else if chapter === 'indexes'}
		<!-- the lookup walks the tree: root, the right leaf, straight to the one row -->
		{#each [0, 1, 2] as i (i)}
			<path class="axis" d="M{44 + i * 10},30L{22 + i * 34},62" />
			<rect
				class="t ink"
				class:lit={i === 2 && p >= 2}
				x={8 + i * 34}
				y="62"
				width="28"
				height="14"
				rx="3"
			/>
		{/each}
		<rect class="t ink" class:lit={p >= 1} x="34" y="14" width="40" height="16" rx="4" />
		<path
			class="t line c2 wire"
			d="M64,30L90,62"
			pathLength="1"
			style:stroke-dashoffset={p >= 2 ? 0 : 1}
		/>
		<path
			class="t line c2 wire"
			d="M100,76L124,{ry(12, 3) + 7}"
			pathLength="1"
			style:stroke-dashoffset={p >= 3 ? 0 : 1}
		/>
		<rect class="fill" x="126" y="12" width="87" height="14" rx="3" />
		{#each range(5) as r (r)}
			{#each range(3) as c (c)}
				<rect
					class="t cell"
					class:hot={r === 3 && p >= 4}
					style:transition-delay="{c * 50}ms"
					x={cx(126, c, 27)}
					y={ry(12, r)}
					width="27"
					height="14"
					rx="2"
				/>
			{/each}
		{/each}
	{:else if chapter === 'transactions'}
		<!-- three changes collect in a transaction; COMMIT applies them to the table all at once -->
		<rect class="t frame" class:committed={p >= 4} x="16" y="18" width="80" height="84" rx="6" />
		{#each [0, 1, 2] as i (i)}
			<rect
				class="t oc"
				class:pending={p < 4}
				class:ok={p >= 4}
				x="26"
				y={34 + i * 20}
				width={56 - i * 10}
				height="12"
				rx="3"
				style:opacity={p > i ? 1 : 0}
				style:transform={p > i ? 'none' : 'scale(0.3)'}
			/>
		{/each}
		<path
			class="t line c3 wire"
			d="M100,60H120"
			pathLength="1"
			style:stroke-dashoffset={p >= 4 ? 0 : 1}
		/>
		<rect class="fill" x="126" y="12" width="87" height="14" rx="3" />
		{#each range(5) as r (r)}
			{#each range(3) as c (c)}
				<rect
					class="t cell"
					class:ok={[1, 2, 4].includes(r) && p >= 5}
					x={cx(126, c, 27)}
					y={ry(12, r)}
					width="27"
					height="14"
					rx="2"
				/>
			{/each}
		{/each}
	{/if}
</svg>

<style>
	.ga {
		fill: color-mix(in srgb, var(--series-1) 65%, transparent);
	}
	.gb {
		fill: color-mix(in srgb, var(--series-2) 65%, transparent);
	}
	.null.found {
		stroke: var(--series-4);
		stroke-width: 2.2;
		stroke-dasharray: none;
	}
	.box.busy {
		stroke: var(--series-2);
		fill: color-mix(in srgb, var(--series-2) 25%, var(--surface));
	}
	.pending {
		fill: color-mix(in srgb, var(--series-2) 35%, transparent);
	}
	.frame {
		fill: none;
		stroke: var(--ink-2);
		stroke-width: 1.5;
		stroke-dasharray: 4 4;
	}
	.frame.committed {
		stroke: var(--series-3);
		stroke-width: 2.5;
		stroke-dasharray: none;
	}
</style>
