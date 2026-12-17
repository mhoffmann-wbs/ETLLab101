<!--
	Pick a step from one snapshot day to the next and a way to find what changed: reload everything, a
	watermark on the pages' revision ids, or a hash of each extracted row. Bars show the pages downloaded
	and the rows written per table; a list shows, column by column, what changed in one table. The Python
	panel finds the changed championships rows with hashes. Facts are pinned in incremental.test.ts.
-->
<script lang="ts">
	import { browserContext, loadSnapshotIndex } from '#lib/etl/browser.ts';
	import type { RunContext } from '#lib/etl/pipeline.ts';
	import type { TableName, Tables } from '#lib/etl/types.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		STEPS,
		TABLES,
		changedPages,
		changes,
		plan,
		referenceRows,
		strategies,
		writtenTotal,
		type Strategy
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			step: 'From the last run to today',
			strategy: 'How the run finds what changed',
			strategies: {
				full: 'reload everything',
				watermark: 'watermark: page revision',
				hash: 'hash of each row'
			} satisfies Record<Strategy, string>,
			how: {
				full: 'Download every page, write every row.',
				watermark:
					'Ask for each page’s revision id first. Download only the pages whose revision is not the one saved after the last run, and write their teams’ rows.',
				hash: 'Download and extract every page, hash each row, and write only the rows whose hash differs from the one saved after the last run.'
			} satisfies Record<Strategy, string>,
			loading: 'Running the pipeline on both days (without a load) …',
			failedToRun: 'The run could not finish: {error}',
			pages: 'Pages downloaded',
			rows: 'Rows written',
			of: '{n} of {total}',
			revisions: '{n} of {total} pages have a revision the last run did not see.',
			perTable: 'Rows written per table',
			list: 'What changed in',
			col: { team: 'Team', column: 'Column', from: 'Last run', to: 'Today' },
			newRow: 'new row (a team name the last run did not have)',
			nothing: 'Nothing changed in this table.',
			pyHint: 'The hash comparison in Python, on the championships rows of both days.'
		},
		de: {
			step: 'Vom letzten Lauf zu heute',
			strategy: 'Wie der Lauf findet, was sich geändert hat',
			strategies: {
				full: 'alles neu laden',
				watermark: 'Watermark: Seitenrevision',
				hash: 'Hash jeder Zeile'
			} satisfies Record<Strategy, string>,
			how: {
				full: 'Jede Seite herunterladen, jede Zeile schreiben.',
				watermark:
					'Zuerst die Revisions-ID jeder Seite abfragen. Nur die Seiten herunterladen, deren Revision nicht die nach dem letzten Lauf gespeicherte ist, und die Zeilen ihrer Teams schreiben.',
				hash: 'Jede Seite herunterladen und extrahieren, jede Zeile hashen und nur die Zeilen schreiben, deren Hash von dem nach dem letzten Lauf gespeicherten abweicht.'
			} satisfies Record<Strategy, string>,
			loading: 'Die Pipeline läuft an beiden Tagen (ohne Load) …',
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			pages: 'Heruntergeladene Seiten',
			rows: 'Geschriebene Zeilen',
			of: '{n} von {total}',
			revisions: '{n} von {total} Seiten haben eine Revision, die der letzte Lauf nicht kannte.',
			perTable: 'Geschriebene Zeilen je Tabelle',
			list: 'Was sich geändert hat in',
			col: { team: 'Team', column: 'Spalte', from: 'Letzter Lauf', to: 'Heute' },
			newRow: 'neue Zeile (ein Teamname, den der letzte Lauf nicht hatte)',
			nothing: 'In dieser Tabelle hat sich nichts geändert.',
			pyHint: 'Der Hash-Vergleich in Python, auf den championships-Zeilen beider Tage.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let stepIndex = $state(1);
	let strategy = $state<Strategy>('hash');
	let table = $state<TableName>('personnel');
	let error = $state<string | null>(null);
	let rows = $state<Record<string, Tables>>({});
	let pagesByStep = $state<Record<number, { changed: string[]; total: number }>>({});

	const step = $derived(STEPS[stepIndex]);

	let ctx: Promise<RunContext> | null = null;
	function context() {
		ctx ??= browserContext('sqlite', [], 'lessons').then(async (c) => {
			await c.db.reset();
			return c;
		});
		return ctx;
	}
	const pending: Record<string, true> = {};
	async function ensure(day: string) {
		if (rows[day] || pending[day]) return;
		pending[day] = true;
		try {
			rows[day] = await referenceRows(day, await context());
		} catch (e) {
			ctx = null;
			error = e instanceof Error ? e.message : String(e);
		} finally {
			delete pending[day];
		}
	}

	$effect(() => {
		const i = stepIndex;
		const { from, to } = STEPS[i];
		error = null;
		void loadSnapshotIndex().then((index) => {
			const total = Object.keys(index.days.find((d) => d.day === to)?.pages ?? {}).length;
			pagesByStep[i] = { changed: changedPages(index, from, to), total };
		});
		void ensure(from).then(() => ensure(to));
	});

	const a = $derived(rows[step.from]);
	const b = $derived(rows[step.to]);
	const pages = $derived(pagesByStep[stepIndex]);
	const result = $derived(
		a && b && pages ? plan(strategy, a, b, pages.changed, pages.total) : null
	);
	const full = $derived(a && b && pages ? plan('full', a, b, pages.changed, pages.total) : null);
	const list = $derived(a && b ? changes(a, b, table) : []);

	const show = (v: unknown) => (v === null || v === undefined ? 'NULL' : String(v));
	const pct = (n: number, total: number) => (total ? (100 * n) / total : 0);

	const code = $derived(
		a && b
			? python({ from: step.from, to: step.to, last: a.championships, today: b.championships })
			: null
	);
	const year = (d: string) => d.slice(0, 4);
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.step}
			options={STEPS.map((s, i) => ({ value: i, label: `${year(s.from)} → ${year(s.to)}` }))}
			bind:value={stepIndex}
		/>
		<SegmentedControl
			label={L.strategy}
			options={strategies.map((s) => ({ value: s, label: L.strategies[s] }))}
			bind:value={strategy}
		/>
	</div>
	<p class="how">{L.how[strategy]}</p>

	{#if error}
		<p class="status" aria-live="polite">{fill(L.failedToRun, { error })}</p>
	{:else if !result || !full || !pages}
		<p class="status" aria-live="polite">{L.loading}</p>
	{:else}
		<p class="status" aria-live="polite">
			{fill(L.revisions, { n: pages.changed.length, total: pages.total })}
		</p>
		<dl class="totals">
			<div>
				<dt>{L.pages}</dt>
				<dd>{fill(L.of, { n: result.fetched, total: pages.total })}</dd>
			</div>
			<div>
				<dt>{L.rows}</dt>
				<dd>{fill(L.of, { n: writtenTotal(result), total: writtenTotal(full) })}</dd>
			</div>
		</dl>

		<section>
			<h3>{L.perTable}</h3>
			<ul class="bars">
				{#each TABLES as t (t)}
					<li>
						<code class="name">{t}</code>
						<span class="track" aria-hidden="true">
							<span class="bar" style:width="{pct(result.written[t], full.written[t])}%"></span>
						</span>
						<span class="n">{fill(L.of, { n: result.written[t], total: full.written[t] })}</span>
					</li>
				{/each}
			</ul>
		</section>

		<section>
			<SegmentedControl
				label={L.list}
				options={TABLES.map((t) => ({ value: t, label: t }))}
				bind:value={table}
			/>
			{#if list.length}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div class="scroll" role="region" aria-label="{L.list} {table}" tabindex="0">
					<table>
						<thead>
							<tr>
								<th scope="col">{L.col.team}</th>
								<th scope="col">{L.col.column}</th>
								<th scope="col">{L.col.from}</th>
								<th scope="col">{L.col.to}</th>
							</tr>
						</thead>
						<tbody>
							{#each list as c (c.team)}
								{#if c.kind === 'new'}
									<tr class="new">
										<th scope="row">{c.team}</th>
										<td colspan="3">{L.newRow}</td>
									</tr>
								{:else}
									{#each c.diffs as d, i (d.column)}
										<tr class:first={i === 0}>
											{#if i === 0}<th scope="row" rowspan={c.diffs.length}>{c.team}</th>{/if}
											<td><code>{d.column}</code></td>
											<td class="old">{show(d.from)}</td>
											<td>{show(d.to)}</td>
										</tr>
									{/each}
								{/if}
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="muted">{L.nothing}</p>
			{/if}
		</section>
	{/if}
</div>

{#if code}
	<p class="hint">{L.pyHint}</p>
	<PythonPanel {code} />
{/if}

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
	.controls {
		display: grid;
		gap: 0.8rem;
	}
	.how {
		margin: 0;
		color: var(--ink);
	}
	.status {
		margin: 0;
		color: var(--ink-2);
		font-size: 0.9rem;
	}
	.totals {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2rem;
		margin: 0;
	}
	.totals div {
		display: grid;
	}
	.totals dt {
		color: var(--ink-2);
		font-size: 0.85rem;
	}
	.totals dd {
		margin: 0;
		font-size: 1.4rem;
		font-weight: 700;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	section {
		min-width: 0;
		display: grid;
		gap: 0.5rem;
	}
	.bars {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.35rem;
	}
	.bars li {
		display: grid;
		grid-template-columns: 7.5rem minmax(0, 1fr) 5.5rem;
		gap: 0.6rem;
		align-items: center;
		color: var(--ink);
		font-size: 0.88rem;
	}
	.track {
		height: 0.8rem;
		border-radius: 3px;
		border: 1px solid var(--grid);
		overflow: hidden;
	}
	.bar {
		display: block;
		height: 100%;
		background: var(--series-1);
		transition: width 0.3s;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
	.n {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.scroll {
		overflow: auto;
		max-height: 24rem;
	}
	table {
		border-collapse: collapse;
		font-size: 0.85rem;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		padding: 0.3rem 0.5rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
		vertical-align: top;
	}
	thead th {
		font-weight: 600;
		color: var(--ink-2);
		position: sticky;
		top: 0;
		background: var(--surface);
	}
	tbody th {
		font-weight: 600;
	}
	td.old {
		color: var(--ink-2);
		text-decoration: line-through;
	}
	tr.new td {
		font-style: italic;
	}
	.muted,
	.hint {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
</style>
