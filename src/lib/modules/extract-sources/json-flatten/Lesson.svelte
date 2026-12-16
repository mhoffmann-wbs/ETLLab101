<!--
	The flattener: the real API answer for four team pages as a tree on the left, the table that
	pd.json_normalize makes of it on the right. Choose what one row is (the answer, a page, a revision) and
	whether pageid and title are copied from the parent. The nodes that become rows are marked in the tree;
	cells that still hold a list are marked "nested".
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { wikiApi } from '#lib/etl/browser.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		API_PARAMS,
		DAY,
		cellText,
		flatten,
		isNested,
		toTree,
		verdict,
		type Json,
		type RowPer,
		type TreeNode
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			rowPer: 'One row per',
			answer: 'the whole answer',
			page: 'page',
			revision: 'revision',
			keep: 'Keep from the parent',
			none: 'nothing',
			ids: 'pageid + title',
			keepHint:
				'Only for rows per revision: a page and a whole answer have no parent fields to keep.',
			loading: 'Loading the answer …',
			failed: 'The saved answer could not be loaded.',
			tree: 'The JSON answer',
			treeHint: 'Long strings are cut. Rows are marked with their number.',
			table: 'The table',
			rowLabel: 'row {n}',
			nested: 'still nested',
			rows: '{n} row',
			rowsMany: '{n} rows',
			columns: '{n} columns',
			column1: '1 column',
			// the explanation sentences
			answerSentence: '1 row: the pages are still a list inside one cell.',
			pageSentence: '4 rows, one per page: the revisions are still a list inside each cell.',
			lostSentence:
				'4 rows, one per revision; without pageid and title you can’t tell which team each belongs to.',
			flatSentence: '4 rows with pageid and title: a flat table.'
		},
		de: {
			rowPer: 'Eine Zeile pro',
			answer: 'ganze Antwort',
			page: 'Seite',
			revision: 'Revision',
			keep: 'Vom Elternobjekt behalten',
			none: 'nichts',
			ids: 'pageid + title',
			keepHint:
				'Nur für Zeilen pro Revision: Eine Seite und die ganze Antwort haben keine Felder eines Elternobjekts zum Behalten.',
			loading: 'Lade die Antwort …',
			failed: 'Die gespeicherte Antwort konnte nicht geladen werden.',
			tree: 'Die JSON-Antwort',
			treeHint: 'Lange Strings sind gekürzt. Zeilen sind mit ihrer Nummer markiert.',
			table: 'Die Tabelle',
			rowLabel: 'Zeile {n}',
			nested: 'noch verschachtelt',
			rows: '{n} Zeile',
			rowsMany: '{n} Zeilen',
			columns: '{n} Spalten',
			column1: '1 Spalte',
			answerSentence: '1 Zeile: Die Seiten sind noch eine Liste in einer einzigen Zelle.',
			pageSentence: '4 Zeilen, eine pro Seite: Die Revisionen sind noch eine Liste in jeder Zelle.',
			lostSentence:
				'4 Zeilen, eine pro Revision; ohne pageid und title siehst du nicht, zu welchem Team jede gehört.',
			flatSentence: '4 Zeilen mit pageid und title: eine flache Tabelle.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let rowPer = $state<RowPer>('revision');
	let keepMeta = $state<'none' | 'ids'>('none');
	let data = $state<Json | null>(null);
	let failed = $state(false);

	$effect(() => {
		wikiApi(DAY, API_PARAMS).then(
			(d) => (data = d as Json),
			() => (failed = true)
		);
	});

	const meta = $derived(rowPer === 'revision' && keepMeta === 'ids');
	const flat = $derived(data ? flatten(data, rowPer, meta) : null);
	const tree = $derived(data ? toTree(data, rowPer) : null);
	const kind = $derived(verdict(rowPer, meta));
	const sentence = $derived(
		{
			answer: L.answerSentence,
			page: L.pageSentence,
			lost: L.lostSentence,
			flat: L.flatSentence
		}[kind]
	);
	const code = $derived(python({ rowPer, keepMeta: meta }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.rowPer}
			bind:value={rowPer}
			options={[
				{ value: 'answer', label: L.answer },
				{ value: 'page', label: L.page },
				{ value: 'revision', label: L.revision }
			]}
		/>
		<SegmentedControl
			label={L.keep}
			bind:value={keepMeta}
			disabled={rowPer !== 'revision'}
			options={[
				{ value: 'none', label: L.none },
				{ value: 'ids', label: L.ids }
			]}
		/>
	</div>
	<p class="hint">{L.keepHint}</p>

	<p class="explain" aria-live="polite">{sentence}</p>

	{#if failed}
		<p>{L.failed}</p>
	{:else if !flat || !tree}
		<p class="hint">{L.loading}</p>
	{:else}
		<div class="views">
			<section>
				<h3>{L.tree}</h3>
				<p class="hint">{L.treeHint}</p>
				<div class="tree">
					{@render node(tree)}
				</div>
			</section>

			<section>
				<h3>{L.table}</h3>
				<p class="hint">
					{fill(flat.rows.length === 1 ? L.rows : L.rowsMany, { n: flat.rows.length })}, {flat
						.columns.length === 1
						? L.column1
						: fill(L.columns, { n: flat.columns.length })}
				</p>
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must be focusable) -->
				<div class="scroll" role="region" aria-label={L.table} tabindex="0">
					<table>
						<thead>
							<tr>
								<th scope="col"><span class="visually-hidden">#</span></th>
								{#each flat.columns as c (c)}
									<th scope="col">{c}</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each flat.rows as row, i (i)}
								<tr>
									<th scope="row" class="idx">{i + 1}</th>
									{#each flat.columns as c (c)}
										{@const cell = row[c]}
										<td class:nested={isNested(cell)}>
											<code>{cellText(cell)}</code>
											{#if isNested(cell)}<span class="badge">{L.nested}</span>{/if}
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>
		</div>
	{/if}
</div>

{#snippet node(n: TreeNode)}
	{#if n.container}
		<details open class:inrow={n.inRow} class:isrow={n.row !== null}>
			<summary>
				{#if n.key !== null}<span class="key">{n.key}</span>{/if}
				<span class="preview">{n.preview}</span>
				{#if n.row !== null}<span class="badge row">{fill(L.rowLabel, { n: n.row })}</span>{/if}
			</summary>
			<div class="children">
				{#each n.children as child, i (i)}
					{@render node(child)}
				{/each}
			</div>
		</details>
	{:else}
		<div class="leaf" class:inrow={n.inRow}>
			<span class="key">{n.key}</span>
			<code class="value">{n.preview}</code>
		</div>
	{/if}
{/snippet}

<PythonPanel {code} day={DAY} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.8rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1.5rem;
		align-items: center;
	}
	.explain {
		margin: 0;
		min-height: 3em;
		color: var(--ink);
		font-weight: 600;
	}
	.views {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
		gap: 1rem;
	}
	@media (max-width: 760px) {
		.views {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	.hint {
		margin: 0.2rem 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink-2);
		hyphens: manual;
	}
	.tree {
		font-size: 0.8rem;
		max-height: 26rem;
		overflow: auto;
		hyphens: manual;
	}
	.children {
		margin-left: 0.7rem;
		padding-left: 0.5rem;
		border-left: 1px solid var(--border);
	}
	summary {
		cursor: pointer;
		padding: 0.1rem 0.2rem;
		border-radius: 4px;
		color: var(--ink);
	}
	.leaf {
		padding: 0.1rem 0.2rem;
		display: flex;
		gap: 0.4rem;
		align-items: baseline;
		color: var(--ink);
	}
	.key {
		font-family: var(--mono);
		font-weight: 600;
		color: var(--ink);
	}
	.preview {
		font-family: var(--mono);
		color: var(--ink-2);
		margin-left: 0.25rem;
	}
	.value {
		word-break: break-all;
		color: var(--ink-2);
	}
	.inrow {
		background: color-mix(in srgb, var(--series-1) 10%, var(--surface));
	}
	.isrow > summary {
		outline: 2px solid var(--accent);
		outline-offset: -1px;
	}
	.badge {
		display: inline-block;
		font-size: 0.7rem;
		padding: 0 0.35rem;
		margin-left: 0.3rem;
		border-radius: 999px;
		border: 1px solid var(--border);
		background: var(--surface-2);
		color: var(--ink);
		white-space: nowrap;
	}
	.badge.row {
		border-color: var(--accent);
		font-weight: 600;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		font-size: 0.8rem;
	}
	th,
	td {
		text-align: left;
		padding: 0.25rem 0.5rem;
		border-bottom: 1px solid var(--grid);
		white-space: nowrap;
		hyphens: manual;
	}
	thead th {
		font-family: var(--mono);
		font-weight: 600;
		color: var(--ink-2);
	}
	.idx {
		color: var(--ink-2);
		font-weight: 400;
		font-variant-numeric: tabular-nums;
	}
	td.nested {
		background: color-mix(in srgb, var(--series-2) 16%, var(--surface));
	}
	td code {
		color: var(--ink);
	}
</style>
