<!--
	The piece selected on the canvas: what it is for, its settings, what it did on the day shown,
	how it works and where to learn more.
-->
<script lang="ts">
	import type { Lang } from '#lib/i18n/langs.ts';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import ModuleLink from '#lib/ui/ModuleLink.svelte';
	import DayDetail from './DayDetail.svelte';
	import { buildLayout } from './layout.ts';
	import { LINKS } from './links.ts';
	import type { ExplorerSession } from './session.svelte.ts';
	import Settings from './Settings.svelte';
	import { nodeStatus } from './summary.ts';
	import { fill, type Text } from './text.ts';

	let { session, L, lang }: { session: ExplorerSession; L: Text; lang: Lang } = $props();
	const node = $derived(session.selected);
	const T = $derived(L.nodes[node]);
	const category = $derived(
		buildLayout(session.config).nodes.find((n) => n.id === node)?.category ?? 'step'
	);
	const isTable = $derived(['teams', 'conferences', 'personnel', 'championships'].includes(node));
	const status = $derived(session.step === Infinity ? nodeStatus(node, session.result) : null);
</script>

<section class="inspector" aria-labelledby="inspector-title">
	<header>
		<span class="swatch cat-{category}" aria-hidden="true"></span>
		<div>
			<h2 id="inspector-title">
				<span class:mono={isTable}>{T.label}</span>
				{#if status}<span class="chip st-{status}">{L.status[status]}</span>{/if}
			</h2>
			<p class="role">{T.role}</p>
		</div>
	</header>

	<div class="cols" class:wide={isTable}>
		{#if !isTable}
			<div class="col">
				<h3>{L.inspector.settings}</h3>
				<Settings {node} {session} {L} />
				<h3>{L.inspector.how}</h3>
				<p>{T.how}</p>
				<h3>{L.inspector.learn}</h3>
				<ul class="links">
					{#each LINKS[node] as to (to)}<li><ModuleLink {to} /></li>{/each}
				</ul>
			</div>
		{/if}
		<div class="col">
			<h3>
				{session.result
					? fill(L.inspector.onDay, { day: session.result.trace.day })
					: L.inspector.did}
			</h3>
			{#if session.result}
				{#if isTable}<p class="muted">{L.tableHow}</p>{/if}
				<DayDetail
					{node}
					result={session.result}
					previous={session.previous}
					dialect={dialect.current}
					{L}
					{lang}
				/>
			{:else}
				<p class="muted">{L.inspector.notRun}</p>
			{/if}
			{#if isTable}
				<h3>{L.inspector.learn}</h3>
				<ul class="links">
					{#each LINKS[node] as to (to)}<li><ModuleLink {to} /></li>{/each}
				</ul>
			{/if}
		</div>
	</div>
</section>

<style>
	.inspector {
		display: grid;
		gap: 1rem;
	}
	header {
		display: flex;
		gap: 0.75rem;
		align-items: flex-start;
	}
	.swatch {
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 3px;
		margin-top: 0.45rem;
		background: var(--series-1);
		flex: none;
	}
	.cat-source {
		background: var(--series-2);
	}
	.cat-check {
		background: var(--series-7);
	}
	.cat-store {
		background: var(--series-3);
	}
	h2 {
		margin: 0;
		font-size: 1.3rem;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex-wrap: wrap;
	}
	.mono {
		font-family: var(--mono);
	}
	.role {
		margin: 0.2rem 0 0;
		color: var(--ink-2);
	}
	.chip {
		font-size: 0.75rem;
		font-weight: 600;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		border: 2px solid var(--good);
		color: var(--ink);
	}
	.chip.st-warn {
		border-color: var(--series-4);
	}
	.chip.st-error {
		border-color: var(--critical);
	}
	.chip.st-skipped {
		border-color: var(--muted);
		border-style: dashed;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
		gap: 1.5rem;
	}
	.cols.wide {
		grid-template-columns: minmax(0, 1fr);
	}
	.col {
		display: grid;
		gap: 0.6rem;
		align-content: start;
		min-width: 0;
	}
	h3 {
		margin: 0.4rem 0 0;
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ink-2);
	}
	.col > p {
		margin: 0;
	}
	.muted {
		color: var(--ink-2);
	}
	.links {
		margin: 0;
		padding-left: 1.1rem;
	}
	@media (max-width: 900px) {
		.cols {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
