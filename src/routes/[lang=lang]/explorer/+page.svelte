<script lang="ts">
	import { untrack } from 'svelte';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import { CompareState, ScoreboardState } from '#lib/explorer/bench.svelte.ts';
	import Canvas from '#lib/explorer/Canvas.svelte';
	import ComparePanel from '#lib/explorer/ComparePanel.svelte';
	import Inspector from '#lib/explorer/Inspector.svelte';
	import { presetGroups, PRESETS } from '#lib/explorer/presets.ts';
	import Scoreboard from '#lib/explorer/Scoreboard.svelte';
	import { ExplorerSession } from '#lib/explorer/session.svelte.ts';
	import StepPlayer from '#lib/explorer/StepPlayer.svelte';
	import { text } from '#lib/explorer/text.ts';
	import Timeline from '#lib/explorer/Timeline.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import PageMeta from '#lib/ui/PageMeta.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
	const L = $derived(text[lang]);

	const session = new ExplorerSession();
	const compare = new CompareState(session);
	const board = new ScoreboardState(session);
	/** What the card under the canvas shows. */
	let panel = $state<'inspector' | 'compare' | 'scoreboard'>('inspector');

	// Any change to the pipeline or the dialect starts the runs over (and so does the first render).
	$effect(() => {
		JSON.stringify(session.config);
		const d = dialect.current;
		untrack(() => session.sync(d));
	});

	const legend = ['source', 'step', 'check', 'store'] as const;
	const query = String.raw`SELECT t.team_name, c.conference, c.division, ch.league_championships
FROM teams t
LEFT JOIN conferences c ON c.team_id = t.team_id
LEFT JOIN championships ch ON ch.team_id = t.team_id
ORDER BY t.team_name;`;
</script>

<PageMeta
	title={`${t(lang, 'explorer.title')} – ETLLab101`}
	description={t(lang, 'explorer.intro')}
	{lang}
/>

<div class="explorer">
	<header class="head">
		<h1>{t(lang, 'explorer.title')}</h1>
		<p class="lead">{L.intro}</p>
	</header>

	<section class="card scenario" aria-label={L.scenario}>
		<div class="pick">
			<h2 class="pick-title">{L.scenario}</h2>
			{#each presetGroups as group (group)}
				<SegmentedControl
					label={group === 'reference' ? L.referenceGroup : L.nodes[group].label}
					options={PRESETS.filter((p) => p.group === group).map((p) => ({
						value: p.id,
						label: p.title[lang]
					}))}
					bind:value={
						() => session.preset.id, (id) => session.applyPreset(PRESETS.find((p) => p.id === id)!)
					}
				/>
			{/each}
			{#if session.edited}<span class="edited">{L.edited}</span>{/if}
		</div>
		<div class="story">
			<div>
				<h2>{L.notice}</h2>
				<p>{session.preset.notice[lang]}</p>
			</div>
			<div>
				<h2>{L.tryThis}</h2>
				<p>{session.preset.tryThis[lang]}</p>
			</div>
		</div>
	</section>

	<section class="card" id="explorer-canvas" aria-label={t(lang, 'explorer.title')}>
		<ul class="legend">
			{#each legend as c (c)}
				<li><span class="swatch cat-{c}" aria-hidden="true"></span>{L.legend[c]}</li>
			{/each}
		</ul>
		<Canvas
			config={session.config}
			result={session.result}
			previous={session.previous}
			step={session.step}
			selected={session.selected}
			onselect={(id) => {
				session.selected = id;
				panel = 'inspector';
			}}
			ontoggle={(id) => session.toggle(id)}
			{L}
			{lang}
		/>
		<StepPlayer {session} {L} {lang} />
		<Timeline {session} {L} {lang} />
	</section>

	<section class="card">
		<SegmentedControl
			label={L.views.label}
			options={(['inspector', 'compare', 'scoreboard'] as const).map((v) => ({
				value: v,
				label: L.views[v]
			}))}
			bind:value={panel}
		/>
		{#if panel === 'compare'}
			<ComparePanel {compare} {L} {lang} />
		{:else if panel === 'scoreboard'}
			<Scoreboard
				{board}
				{session}
				{L}
				{lang}
				onuse={() =>
					document.getElementById('explorer-canvas')?.scrollIntoView({ behavior: 'smooth' })}
			/>
		{:else}
			<Inspector {session} {L} {lang} />
		{/if}
	</section>

	<section class="card" aria-labelledby="explorer-sql">
		<h2 id="explorer-sql" class="sql-title">{L.sql.title}</h2>
		<p class="muted">{L.sql.note}</p>
		<SqlPanel snippet={query} db="explorer" lines={5} onreset={() => session.startOver()} />
	</section>
</div>

<style>
	.explorer {
		display: grid;
		gap: 1.25rem;
		max-width: 1200px;
		margin: 0 auto;
	}
	.head h1 {
		margin: 0 0 0.4rem;
	}
	.lead {
		color: var(--ink-2);
		margin: 0;
		max-width: 60rem;
	}
	.card {
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		padding: 1rem 1.25rem;
		display: grid;
		gap: 0.9rem;
		min-width: 0;
	}
	.pick {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
	}
	.pick-title {
		flex-basis: 100%;
		margin: 0;
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ink-2);
	}
	.edited {
		font-size: 0.8rem;
		color: var(--ink-2);
		border: 1px dashed var(--axis);
		border-radius: 999px;
		padding: 0.05rem 0.6rem;
	}
	.story {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.25rem;
	}
	.story h2 {
		margin: 0 0 0.2rem;
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ink-2);
	}
	.story p {
		margin: 0;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1rem;
		list-style: none;
		margin: 0;
		padding: 0;
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.legend li {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.swatch {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 2px;
		background: var(--series-1);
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
	.sql-title {
		margin: 0;
		font-size: 1.1rem;
	}
	.muted {
		color: var(--ink-2);
		margin: 0;
	}
	@media (max-width: 700px) {
		.story {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
