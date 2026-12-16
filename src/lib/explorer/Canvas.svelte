<!--
	The pipeline as a flow chart: the lane of steps, the four tables, "+" for a piece that is out and
	✕ to take one out. Each node is coloured by what its stage did on the day shown; a packet runs
	along the edges while a day plays.
-->
<script lang="ts">
	import type { DayResult } from '#lib/etl/pipeline.ts';
	import type { PipelineConfig, StageStatus } from '#lib/etl/types.ts';
	import type { Lang } from '#lib/i18n/langs.ts';
	import {
		buildLayout,
		isLit,
		NODE_H,
		NODE_W,
		TABLE_H,
		TABLE_W,
		type CanvasNode,
		type NodeId,
		type ToggleId
	} from './layout.ts';
	import { nodeStatus, readout } from './summary.ts';
	import { fill, type Text } from './text.ts';

	let {
		config,
		result,
		previous,
		step,
		selected,
		onselect,
		ontoggle,
		L,
		lang
	}: {
		config: PipelineConfig;
		result: DayResult | null;
		previous: DayResult | null;
		step: number;
		selected: NodeId;
		onselect: (id: NodeId) => void;
		ontoggle: (id: ToggleId) => void;
		L: Text;
		lang: Lang;
	} = $props();

	const layout = $derived(buildLayout(config));
	const ran = $derived(result !== null);

	function edgeState(e: { to: NodeId; step: number }): string {
		if (!ran) return 'idle';
		if (nodeStatus(e.to, result) === 'skipped') return 'blocked';
		return e.step < step ? 'done' : e.step === step ? 'active' : 'idle';
	}

	/** Starts an SVG animation when it is inserted (begin="indefinite" waits for this). */
	function start(node: SVGAnimationElement) {
		node.beginElement();
	}

	function key(e: KeyboardEvent, action: () => void) {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			action();
		}
	}

	const halfH = (n: CanvasNode) => (n.shape === 'cylinder' ? TABLE_H : NODE_H) / 2;
	const statusLabel = (s: StageStatus | null) => (s ? ` (${L.status[s]})` : '');
</script>

<!-- Narrow screens scroll the canvas sideways instead of shrinking it past reading. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="scroller" tabindex="0" role="group" aria-label={L.canvasLabel}>
	<svg class="canvas" viewBox="0 0 {layout.width} {layout.height}">
		<defs>
			<marker
				id="explorer-arrow"
				viewBox="0 0 10 10"
				refX="9"
				refY="5"
				markerWidth="7"
				markerHeight="7"
				orient="auto-start-reverse"
			>
				<path d="M0,0 L10,5 L0,10 z" class="arrowhead" />
			</marker>
		</defs>

		{#each layout.adders as a (a.toggle)}
			{#if a.ghost}<path class="ghost" d={a.ghost} />{/if}
		{/each}

		{#each layout.edges as e (e.from + e.to)}
			{@const state = edgeState(e)}
			<g class="edge {state}" class:dashed={e.dashed}>
				<path d={e.path} marker-end="url(#explorer-arrow)" />
				{#if state === 'active'}
					<circle r="6" class="packet">
						<animateMotion
							{@attach start}
							dur="0.26s"
							begin="indefinite"
							fill="freeze"
							path={e.path}
						/>
					</circle>
				{/if}
			</g>
		{/each}

		{#each layout.nodes as n (n.id)}
			{@const status = nodeStatus(n.id, result)}
			{@const lit = !ran || isLit(n, step)}
			{@const text = lit ? readout(n.id, result, previous, L, lang) : null}
			{@const T = L.nodes[n.id]}
			<g
				class="node cat-{n.category} shape-{n.shape} st-{lit ? (status ?? 'none') : 'none'}"
				class:selected={selected === n.id}
				transform="translate({n.x},{n.y})"
				role="button"
				tabindex="0"
				aria-pressed={selected === n.id}
				aria-label={[T.label, T.sub, text].filter(Boolean).join(' ') +
					(lit ? statusLabel(status) : '')}
				onclick={() => onselect(n.id)}
				onkeydown={(e) => key(e, () => onselect(n.id))}
			>
				{#if n.shape === 'cylinder'}
					{@const w = TABLE_W / 2}
					{@const h = TABLE_H / 2}
					<path
						class="shape"
						d="M{-w},{-h + 7} L{-w},{h - 7} A{w},8 0 0,0 {w},{h - 7} L{w},{-h +
							7} A{w},8 0 0,0 {-w},{-h + 7} Z"
					/>
					<path class="shape-line" d="M{-w},{-h + 7} A{w},8 0 0,0 {w},{-h + 7}" />
					<text class="label mono" y={text ? 3 : 8}>{T.label + ' '}</text>
					{#if text}<text class="inner" y="17">{text}</text>{/if}
				{:else}
					{#if n.shape === 'stack'}
						<rect
							class="shape back"
							x={-NODE_W / 2 + 8}
							y={-NODE_H / 2 - 8}
							width={NODE_W}
							height={NODE_H}
							rx="8"
						/>
						<rect
							class="shape back"
							x={-NODE_W / 2 + 4}
							y={-NODE_H / 2 - 4}
							width={NODE_W}
							height={NODE_H}
							rx="8"
						/>
						<rect
							class="shape"
							x={-NODE_W / 2}
							y={-NODE_H / 2}
							width={NODE_W}
							height={NODE_H}
							rx="8"
						/>
					{:else if n.shape === 'hex'}
						{@const w = NODE_W / 2}
						{@const h = NODE_H / 2}
						<polygon
							class="shape"
							points="{-w + 14},{-h} {w - 14},{-h} {w},0 {w - 14},{h} {-w + 14},{h} {-w},0"
						/>
					{:else}
						<rect
							class="shape"
							x={-NODE_W / 2}
							y={-NODE_H / 2}
							width={NODE_W}
							height={NODE_H}
							rx="10"
						/>
					{/if}
					<!-- The trailing spaces keep the texts apart in the accessible name (SVG drops them on screen). -->
					<text class="label" y="-3">{T.label + ' '}</text>
					<text class="sub" y="13">{T.sub + ' '}</text>
					{#if text}
						<text class="readout" x={layout.summaryDx[n.id] ?? 0} y={halfH(n) + 18}>{text}</text>
					{/if}
				{/if}
				{#if lit && status && status !== 'ok'}
					<g
						class="badge"
						transform="translate({-(n.shape === 'cylinder' ? TABLE_W : NODE_W) / 2 + 2},{-halfH(n) +
							2})"
					>
						<circle r="8" />
						{#if status === 'error'}
							<path d="M-3,-3 L3,3 M3,-3 L-3,3" />
						{:else if status === 'warn'}
							<path d="M0,-4 L0,1 M0,3.5 L0,3.6" />
						{:else}
							<path d="M-3.5,0 L3.5,0" />
						{/if}
					</g>
				{/if}
			</g>
			{#if n.toggle}
				<g
					class="remove"
					transform="translate({n.x + NODE_W / 2 - 2},{n.y - NODE_H / 2 + 2})"
					role="button"
					tabindex="0"
					aria-label={fill(L.remove, { name: T.label })}
					onclick={() => ontoggle(n.toggle!)}
					onkeydown={(e) => key(e, () => ontoggle(n.toggle!))}
				>
					<title>{fill(L.remove, { name: T.label })}</title>
					<circle r="9" />
					<path d="M-3,-3 L3,3 M3,-3 L-3,3" />
				</g>
			{/if}
		{/each}

		{#each layout.adders as a (a.toggle)}
			{@const label = fill(L.add, { name: L.nodes[a.toggle].label })}
			{@const w = label.length * 7 + 20}
			<g
				class="adder"
				transform="translate({a.x},{a.y})"
				role="button"
				tabindex="0"
				aria-label={label}
				onclick={() => ontoggle(a.toggle)}
				onkeydown={(e) => key(e, () => ontoggle(a.toggle))}
			>
				<circle class="hit" r="14" />
				<circle class="dot" r="8" />
				<path d="M-3.5,0 L3.5,0 M0,-3.5 L0,3.5" />
				<g class="tip" transform="translate(0,-28)">
					<rect x={-w / 2} y="-12" width={w} height="24" rx="12" />
					<text y="4.5">{label}</text>
				</g>
			</g>
		{/each}
	</svg>
</div>

<style>
	.scroller {
		overflow-x: auto;
	}
	.scroller:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.canvas {
		display: block;
		width: 100%;
		min-width: 760px;
		height: auto;
		font-family: var(--font);
		user-select: none;
	}
	.arrowhead {
		fill: var(--axis);
	}
	.edge path {
		fill: none;
		stroke: var(--axis);
		stroke-width: 2;
	}
	.edge.done path {
		stroke: var(--ink-2);
	}
	.edge.active path {
		stroke: var(--accent);
	}
	.edge.blocked path,
	.edge.dashed path {
		stroke-dasharray: 5 5;
	}
	.edge.blocked {
		opacity: 0.45;
	}
	.packet {
		fill: var(--accent);
	}
	.ghost {
		fill: none;
		stroke: var(--axis);
		stroke-width: 2;
		stroke-dasharray: 2 6;
	}

	.node {
		cursor: pointer;
		--c: var(--series-1);
	}
	.cat-source {
		--c: var(--series-2);
	}
	.cat-check {
		--c: var(--series-7);
	}
	.cat-store {
		--c: var(--series-3);
	}
	.shape,
	.shape-line {
		fill: var(--surface);
		stroke: var(--c);
		stroke-width: 2;
	}
	.shape-line {
		fill: none;
	}
	.shape.back {
		opacity: 0.6;
	}
	.st-warn {
		--s: var(--series-4);
	}
	.st-error {
		--s: var(--critical);
	}
	.st-skipped {
		--s: var(--muted);
	}
	.st-warn .shape,
	.st-error .shape {
		stroke: var(--s);
		stroke-width: 3;
	}
	.st-skipped .shape,
	.st-skipped .shape-line {
		stroke-dasharray: 5 4;
		stroke: var(--muted);
	}
	.node.selected .shape {
		fill: var(--surface-2);
		stroke-width: 4;
	}
	.node:focus-visible {
		outline: none;
	}
	.node:focus-visible .shape {
		stroke: var(--accent);
		stroke-width: 4;
	}
	text {
		text-anchor: middle;
		fill: var(--ink);
	}
	.label {
		font-size: 15px;
		font-weight: 650;
	}
	.label.mono {
		font-family: var(--mono);
		font-size: 13px;
	}
	.sub,
	.inner {
		font-size: 11px;
		fill: var(--ink-2);
	}
	.readout {
		font-size: 12px;
		font-weight: 600;
		fill: var(--ink-2);
	}
	.badge circle {
		fill: var(--s);
	}
	.badge path,
	.remove path,
	.adder path {
		fill: none;
		stroke: var(--surface);
		stroke-width: 2;
		stroke-linecap: round;
	}
	.remove {
		cursor: pointer;
	}
	.remove circle {
		fill: var(--ink-2);
	}
	.remove:hover circle,
	.remove:focus-visible circle {
		fill: var(--critical);
	}
	.remove:focus-visible,
	.adder:focus-visible {
		outline: none;
	}
	.adder {
		cursor: pointer;
	}
	.adder .hit {
		fill: transparent;
	}
	.adder .dot {
		fill: var(--ink-2);
	}
	.adder:hover .dot,
	.adder:focus-visible .dot {
		fill: var(--accent);
	}
	.tip {
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.15s;
	}
	.tip rect {
		fill: var(--ink);
	}
	.tip text {
		fill: var(--page);
		font-size: 12px;
		font-weight: 600;
	}
	.adder:hover .tip,
	.adder:focus-visible .tip {
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.tip {
			transition: none;
		}
	}
</style>
