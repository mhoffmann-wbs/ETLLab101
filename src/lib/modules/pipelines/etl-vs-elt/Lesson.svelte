<!--
	ETL or ELT: a diagram toggle that shows the order of the boxes and where the raw data lives, the same
	bug (a missing label) fixed both ways, and the ELT transform as a SQL query on the stored raw rows,
	before and after the fix. The raw table is created on the scratch database before every run.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import SqlPanel, { type RunEvent } from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import {
		DAY,
		FULL_RUN_REQUESTS,
		RAW_ROWS,
		pivotSql,
		setupSql,
		summarize,
		type Summary
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			order: 'Approach',
			diagram: 'The order of the steps',
			extract: 'Extract',
			transform: 'Transform',
			load: 'Load',
			where: 'Where the transform runs',
			inCode: 'in your code',
			inDb: 'in the database (SQL)',
			etlRaw: 'The raw rows are thrown away after the transform.',
			eltRaw: 'The raw rows stay in the table raw_infobox.',
			etlNote:
				'Only the finished rows reach the database. A wrong transform means fetching the pages again.',
			eltNote:
				'The database keeps the raw rows and does the work. A wrong transform means editing the SQL.',
			scenario: 'You notice that owner is empty for some teams',
			fixIn: 'Fix it',
			etlSteps: [
				'Fix the label list in your code',
				'Run the pipeline again',
				'The pages are fetched again'
			],
			eltSteps: ['Fix the SQL', 'Run the query again', 'The raw rows are already stored'],
			requests: '{n} requests',
			requestsEtl: '1 NFL page + 32 team pages: the full run',
			requestsElt: 'no new request',
			rawTitle: 'The raw table raw_infobox',
			rawNote:
				'The first {n} of {total} rows (four teams, day {day}). Every infobox row is stored.',
			version: 'Query',
			before: 'before the fix',
			after: 'after the fix',
			explainIdle: 'Run the query to see which teams get a value.',
			explainBad:
				'{n} of {total} teams have no owner and {m} have no colors. The raw table has the values, but under the labels “Owner(s)” and “Team colors”.',
			explainGood:
				'All {total} teams have an owner and colors. You fixed it in the SQL, and no request was sent.',
			explainOther: 'The query returned {total} rows.',
			prepare:
				'Before each run, raw_infobox is created again on the scratch database from the stored rows.'
		},
		de: {
			order: 'Ansatz',
			diagram: 'Die Reihenfolge der Schritte',
			extract: 'Extract',
			transform: 'Transform',
			load: 'Load',
			where: 'Wo die Transformation läuft',
			inCode: 'in deinem Code',
			inDb: 'in der Datenbank (SQL)',
			etlRaw: 'Die Rohzeilen werden nach der Transformation verworfen.',
			eltRaw: 'Die Rohzeilen bleiben in der Tabelle raw_infobox.',
			etlNote:
				'Nur die fertigen Zeilen erreichen die Datenbank. Eine falsche Transformation heißt: die Seiten neu laden.',
			eltNote:
				'Die Datenbank behält die Rohzeilen und übernimmt die Arbeit. Eine falsche Transformation heißt: das SQL ändern.',
			scenario: 'Dir fällt auf, dass owner bei einigen Teams leer ist',
			fixIn: 'Beheben',
			etlSteps: [
				'Die Label-Liste in deinem Code korrigieren',
				'Die Pipeline erneut ausführen',
				'Die Seiten werden erneut geladen'
			],
			eltSteps: [
				'Das SQL korrigieren',
				'Die Abfrage erneut ausführen',
				'Die Rohzeilen liegen schon da'
			],
			requests: '{n} Requests',
			requestsEtl: '1 NFL-Seite + 32 Team-Seiten: der ganze Lauf',
			requestsElt: 'kein neuer Request',
			rawTitle: 'Die Rohtabelle raw_infobox',
			rawNote:
				'Die ersten {n} von {total} Zeilen (vier Teams, Tag {day}). Jede Infobox-Zeile wird gespeichert.',
			version: 'Abfrage',
			before: 'vor der Korrektur',
			after: 'nach der Korrektur',
			explainIdle: 'Führe die Abfrage aus, um zu sehen, welche Teams einen Wert bekommen.',
			explainBad:
				'{n} von {total} Teams haben keinen owner und {m} keine colors. Die Rohtabelle enthält die Werte, aber unter den Labels „Owner(s)“ und „Team colors“.',
			explainGood:
				'Alle {total} Teams haben einen owner und colors. Du hast es im SQL behoben, und es wurde kein Request gesendet.',
			explainOther: 'Die Abfrage lieferte {total} Zeilen.',
			prepare:
				'Vor jedem Lauf wird raw_infobox auf der Scratch-Datenbank aus den gespeicherten Zeilen neu angelegt.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let mode = $state<'etl' | 'elt'>('elt');
	let version = $state<'before' | 'after'>('before');
	let summary = $state<Summary | null>(null);
	let ran = $state(false);

	const shownRows = 8;
	const steps = $derived(
		mode === 'etl' ? ['extract', 'transform', 'load'] : ['extract', 'load', 'transform']
	);

	async function prepare(target: Runnable) {
		await runSql(target, setupSql(), 'scratch');
	}

	function onran(event: RunEvent) {
		ran = true;
		const result = event.outcome.ok ? event.outcome.results.at(-1) : undefined;
		summary = result
			? summarize(
					result.columns.map((c) => c.name),
					result.rows
				)
			: null;
		if (result && !summary) summary = { total: result.rows.length, noOwner: -1, noColors: -1 };
	}

	// Another version of the query starts a new run.
	$effect(() => {
		void version;
		summary = null;
		ran = false;
	});

	const code = $derived(python({ fixed: version === 'after' }));
</script>

<div class="lesson panel">
	<SegmentedControl
		label={L.order}
		bind:value={mode}
		options={[
			{ value: 'etl', label: 'ETL' },
			{ value: 'elt', label: 'ELT' }
		]}
	/>

	<div
		class="diagram"
		role="img"
		aria-label="{L.diagram}: {steps.map((s) => L[s as 'extract']).join(' → ')}"
	>
		{#each steps as step, i (step)}
			{#if i > 0}<span class="arrow" aria-hidden="true">→</span>{/if}
			<div class="step" class:transform={step === 'transform'}>
				<span class="num">{i + 1}</span>
				<strong>{L[step as 'extract']}</strong>
				{#if step === 'transform'}
					<span class="where">{mode === 'etl' ? L.inCode : L.inDb}</span>
				{/if}
				{#if step === 'load' && mode === 'elt'}
					<span class="where raw">raw_infobox</span>
				{/if}
			</div>
		{/each}
	</div>
	<p class="explain" aria-live="polite">
		<strong>{mode === 'etl' ? L.etlRaw : L.eltRaw}</strong>
		{mode === 'etl' ? L.etlNote : L.eltNote}
	</p>

	<section>
		<h3>{L.scenario}</h3>
		<div class="cards">
			<div class="card" class:on={mode === 'etl'}>
				<h4>ETL</h4>
				<ol>
					{#each L.etlSteps as s (s)}<li>{s}</li>{/each}
				</ol>
				<p class="cost bad">
					✗ {fill(L.requests, { n: FULL_RUN_REQUESTS })}
					<span>{L.requestsEtl}</span>
				</p>
			</div>
			<div class="card" class:on={mode === 'elt'}>
				<h4>ELT</h4>
				<ol>
					{#each L.eltSteps as s (s)}<li>{s}</li>{/each}
				</ol>
				<p class="cost good">
					✓ {fill(L.requests, { n: 0 })}
					<span>{L.requestsElt}</span>
				</p>
			</div>
		</div>
	</section>

	<section>
		<h3>{L.rawTitle}</h3>
		<p class="hint">{fill(L.rawNote, { n: shownRows, total: RAW_ROWS.length, day: DAY })}</p>
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">team_name</th>
						<th scope="col">label</th>
						<th scope="col">value</th>
					</tr>
				</thead>
				<tbody>
					{#each RAW_ROWS.slice(0, shownRows) as row, i (i)}
						<tr>
							{#each row as cell, j (j)}<td>{cell}</td>{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section>
		<h3>{L.transform}</h3>
		<div class="query">
			<SegmentedControl
				label={L.version}
				bind:value={version}
				options={[
					{ value: 'before', label: L.before },
					{ value: 'after', label: L.after }
				]}
			/>
		</div>
		{#key version}
			<SqlPanel snippet={pivotSql(version === 'after')} db="scratch" {prepare} {onran} lines={7} />
		{/key}
		<p class="hint">{L.prepare}</p>
		<p class="explain" aria-live="polite">
			{#if !ran}
				{L.explainIdle}
			{:else if !summary || summary.noOwner < 0}
				{fill(L.explainOther, { total: summary?.total ?? 0 })}
			{:else if summary.noOwner > 0 || summary.noColors > 0}
				<span class="bad">✗</span>
				{fill(L.explainBad, { n: summary.noOwner, m: summary.noColors, total: summary.total })}
			{:else}
				<span class="good">✓</span>
				{fill(L.explainGood, { total: summary.total })}
			{/if}
		</p>
	</section>
</div>

<PythonPanel {code} day={DAY} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 1rem;
	}
	h3 {
		margin: 0 0 0.4rem;
		font-size: 1rem;
	}
	h4 {
		margin: 0 0 0.4rem;
		font-size: 0.95rem;
	}
	.diagram {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		gap: 0.5rem;
	}
	.arrow {
		align-self: center;
		color: var(--ink-2);
		font-size: 1.3rem;
	}
	.step {
		display: grid;
		gap: 0.2rem;
		align-content: start;
		min-width: 8.5rem;
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface-2);
		color: var(--ink);
	}
	.step.transform {
		border: 2px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
	}
	.num {
		font-size: 0.8rem;
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}
	.where {
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.where.raw {
		font-family: var(--mono);
		padding: 0.1rem 0.35rem;
		border: 1px dashed var(--axis);
		border-radius: 4px;
		justify-self: start;
		color: var(--ink);
	}
	.explain {
		margin: 0;
		min-height: 3em;
		color: var(--ink);
	}
	.hint {
		margin: 0.2rem 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.cards {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 0.8rem;
	}
	@media (max-width: 640px) {
		.cards {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.card {
		padding: 0.7rem 0.9rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.card.on {
		border: 2px solid var(--accent);
		padding: calc(0.7rem - 1px) calc(0.9rem - 1px);
	}
	.card ol {
		margin: 0 0 0.5rem;
		padding-left: 1.2rem;
		color: var(--ink);
	}
	.cost {
		margin: 0;
		font-weight: 600;
		display: grid;
	}
	.cost span {
		font-weight: 400;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.cost.bad,
	.bad {
		color: var(--critical);
	}
	.cost.good,
	.good {
		color: var(--good);
	}
	.query {
		margin-bottom: 0.6rem;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		font-size: 0.85rem;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		padding: 0.25rem 0.5rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
	}
	th {
		font-family: var(--mono);
		font-weight: 600;
		color: var(--ink-2);
	}
</style>
