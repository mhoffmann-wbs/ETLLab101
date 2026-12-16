<!--
	One team through three steps. Three stage cards (a stepper with buttons, the cards are clickable too).
	Each stage shows what the function takes in on the left and what it returns on the right: extract reads
	two real pages into records, transform shapes them into one row per table, load writes SQL in the
	dialect chosen in the header. The pages come from the snapshots of 2026-12-01.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { snapshotPage } from '#lib/etl/browser.ts';
	import { NFL_URL } from '#lib/etl/pipeline.ts';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import { dialectNames } from '#lib/sql/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		DAY,
		TEAM_URL,
		extractPatriots,
		loadPatriots,
		recordSections,
		tableSections,
		transformPatriots,
		type Cell,
		type Extracted
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			loading: 'Loading the two pages …',
			missing: 'A page is not in the snapshot.',
			stages: 'The three steps',
			stage: 'Step {n} of 3',
			back: 'Back',
			next: 'Next step',
			input: 'Goes in',
			output: 'Comes out',
			names: ['Extract', 'Transform', 'Load'],
			signatures: [
				'extract(day) → records',
				'transform(records) → rows',
				'load(rows) → SQL statements'
			],
			summaries: [
				'extract takes a day and returns records: it reads the two pages and picks the values out of them, already turned into a year, a city, a number.',
				'transform takes the records and returns rows: one row for each of the four tables, in the form the target expects.',
				'load takes the rows and returns SQL statements ({n} of them, in {dialect}) that write them into the target.'
			],
			infobox: 'The team page: a few infobox rows',
			teamsRow: 'The NFL page: the teams-table row',
			records: 'Records (key → value)',
			recordsIn: 'Records from extract',
			rowsOut: 'One row per target table',
			rowsIn: 'Rows from transform',
			sql: 'SQL for {dialect}',
			sqlHint: '{n} statements, one per table. Switch the dialect in the header.',
			label: 'label',
			value: 'value',
			field: 'feeds',
			none: 'None'
		},
		de: {
			loading: 'Lade die beiden Seiten …',
			missing: 'Eine Seite ist nicht im Snapshot.',
			stages: 'Die drei Schritte',
			stage: 'Schritt {n} von 3',
			back: 'Zurück',
			next: 'Nächster Schritt',
			input: 'Geht hinein',
			output: 'Kommt heraus',
			names: ['Extract', 'Transform', 'Load'],
			signatures: [
				'extract(day) → records',
				'transform(records) → rows',
				'load(rows) → SQL statements'
			],
			summaries: [
				'extract bekommt einen Tag und gibt Records zurück: Es liest die beiden Seiten und holt die Werte heraus, schon umgewandelt in ein Jahr, eine Stadt, eine Zahl.',
				'transform bekommt die Records und gibt Zeilen zurück: eine Zeile für jede der vier Tabellen, in der Form, die das Ziel erwartet.',
				'load bekommt die Zeilen und gibt SQL-Anweisungen zurück ({n} Stück, in {dialect}), die sie ins Ziel schreiben.'
			],
			infobox: 'Die Team-Seite: ein paar Infobox-Zeilen',
			teamsRow: 'Die NFL-Seite: die Zeile der Teams-Tabelle',
			records: 'Records (Schlüssel → Wert)',
			recordsIn: 'Records aus extract',
			rowsOut: 'Eine Zeile je Zieltabelle',
			rowsIn: 'Zeilen aus transform',
			sql: 'SQL für {dialect}',
			sqlHint: '{n} Anweisungen, eine je Tabelle. Wechsle den Dialekt in der Kopfzeile.',
			label: 'Label',
			value: 'Wert',
			field: 'füllt',
			none: 'None'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let stage = $state(0);
	let pages = $state<{ nfl: Document; team: Document } | null | undefined>(undefined);

	$effect(() => {
		let live = true;
		Promise.all([snapshotPage(DAY, NFL_URL), snapshotPage(DAY, TEAM_URL)]).then(([nfl, team]) => {
			if (live) pages = nfl && team ? { nfl, team } : null;
		});
		return () => (live = false);
	});

	const extracted = $derived<Extracted | null>(
		pages ? extractPatriots(pages.nfl, pages.team, DAY) : null
	);
	const records = $derived(extracted ? recordSections(extracted) : []);
	const tables = $derived(extracted ? transformPatriots(extracted) : null);
	const sections = $derived(tables ? tableSections(tables) : []);
	const statements = $derived(tables ? loadPatriots(tables, dialect.current, DAY) : []);
	const sqlText = $derived(statements.map((s) => s.sql).join('\n\n'));

	const show = (v: Cell) => (v === null ? L.none : String(v));
	const short = (v: Cell, max = 26) => {
		const s = show(v);
		return s.length <= max ? s : s.slice(0, max - 1).trimEnd() + '…';
	};
</script>

{#snippet kv(name: string, entries: [string, Cell][])}
	<div class="kv">
		<h4><code>{name}</code></h4>
		<dl>
			{#each entries as [k, v] (k)}
				<dt>{k}</dt>
				<dd class:none={v === null}>{show(v)}</dd>
			{/each}
		</dl>
	</div>
{/snippet}

{#snippet grid(secs: typeof sections)}
	<div class="tables">
		{#each secs as sec (sec.name)}
			<div class="tbl">
				<h4><code>{sec.name}</code></h4>
				<div class="scroll">
					<table>
						<thead>
							<tr>
								{#each sec.columns as c (c)}<th scope="col">{c}</th>{/each}
							</tr>
						</thead>
						<tbody>
							{#each sec.rows as row, i (i)}
								<tr>
									{#each row as v, j (j)}
										<td title={show(v)}>{short(v)}</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		{/each}
	</div>
{/snippet}

<div class="lesson panel">
	<ol class="cards" aria-label={L.stages}>
		{#each L.names as name, i (i)}
			<li>
				<button
					type="button"
					class="card"
					class:current={stage === i}
					class:done={i < stage}
					aria-current={stage === i ? 'step' : undefined}
					onclick={() => (stage = i)}
				>
					<span class="num" aria-hidden="true">{i < stage ? '✓' : i + 1}</span>
					<span class="name">{name}</span>
					<code class="sig">{L.signatures[i]}</code>
					<span class="here" aria-hidden="true">{stage === i ? '●' : ''}</span>
				</button>
			</li>
		{/each}
	</ol>

	<div class="player">
		<Button onclick={() => (stage = Math.max(0, stage - 1))} disabled={stage === 0}>
			← {L.back}
		</Button>
		<Button
			variant="primary"
			onclick={() => (stage = Math.min(2, stage + 1))}
			disabled={stage === 2}
		>
			{L.next} →
		</Button>
		<span class="progress">
			{fill(L.stage, { n: stage + 1 })}: <strong>{L.names[stage]}</strong>
		</span>
	</div>

	<p class="explain" aria-live="polite">
		<code>{L.signatures[stage]}</code>
		{fill(L.summaries[stage], { n: statements.length, dialect: dialectNames[dialect.current] })}
	</p>

	{#if pages === undefined}
		<p class="note">{L.loading}</p>
	{:else if pages === null || !extracted}
		<p class="note">{L.missing}</p>
	{:else}
		<div class="views">
			<section>
				<h3>{L.input}</h3>
				{#if stage === 0}
					<h4>{L.infobox}</h4>
					<div class="scroll">
						<table>
							<thead>
								<tr>
									<th scope="col">{L.label}</th>
									<th scope="col">{L.value}</th>
									<th scope="col">{L.field}</th>
								</tr>
							</thead>
							<tbody>
								{#each extracted.infobox as row (row.label)}
									<tr>
										<td>{row.label}</td>
										<td>{short(row.value, 40)}</td>
										<td><code>{row.field}</code></td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<h4>{L.teamsRow}</h4>
					<div class="scroll">
						<table>
							<thead>
								<tr>
									<th scope="col">conference</th>
									<th scope="col">division</th>
									<th scope="col">team_name</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<td>{extracted.teamsRow.conference}</td>
									<td>{extracted.teamsRow.division}</td>
									<td>{extracted.teamsRow.team_name}</td>
								</tr>
							</tbody>
						</table>
					</div>
				{:else if stage === 1}
					<h4>{L.recordsIn}</h4>
					<div class="kvs">
						{#each records as r (r.name)}{@render kv(r.name, r.entries)}{/each}
					</div>
				{:else}
					<h4>{L.rowsIn}</h4>
					{@render grid(sections)}
				{/if}
			</section>

			<section>
				<h3>{L.output}</h3>
				{#if stage === 0}
					<h4>{L.records}</h4>
					<div class="kvs">
						{#each records as r (r.name)}{@render kv(r.name, r.entries)}{/each}
					</div>
				{:else if stage === 1}
					<h4>{L.rowsOut}</h4>
					{@render grid(sections)}
				{:else}
					<h4>{fill(L.sql, { dialect: dialectNames[dialect.current] })}</h4>
					<p class="hint">{fill(L.sqlHint, { n: statements.length })}</p>
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
					<pre
						class="sql"
						role="region"
						tabindex="0"
						aria-label={fill(L.sql, { dialect: dialectNames[dialect.current] })}>{sqlText}</pre>
				{/if}
			</section>
		</div>
	{/if}
</div>

<PythonPanel code={python()} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 1rem;
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
	}
	@media (max-width: 600px) {
		.cards {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.card {
		width: 100%;
		height: 100%;
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.2rem 0.6rem;
		text-align: left;
		font: inherit;
		padding: 0.6rem 0.75rem;
		border-radius: 10px;
		border: 1px dashed var(--axis);
		background: var(--surface);
		color: var(--ink-2);
		cursor: pointer;
	}
	.card:hover {
		border-color: var(--accent);
	}
	.card.done {
		border-style: solid;
		border-color: var(--border);
		background: var(--surface-2);
		color: var(--ink);
	}
	.card.current {
		border: 2px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
		color: var(--ink);
		padding: calc(0.6rem - 1px) calc(0.75rem - 1px);
	}
	.num {
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-weight: 700;
		font-size: 0.85rem;
		border: 1.5px solid currentColor;
	}
	.card.current .num {
		background: var(--accent-fill);
		border-color: var(--accent-fill);
		color: var(--accent-ink);
	}
	.name {
		font-weight: 700;
		font-size: 1.05rem;
	}
	.sig {
		grid-column: 2 / 4;
		font-size: 0.78rem;
		color: var(--ink-2);
	}
	.here {
		color: var(--accent);
	}
	.player {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1rem;
		align-items: center;
	}
	.progress {
		color: var(--ink-2);
		font-size: 0.9rem;
	}
	.explain {
		margin: 0;
		min-height: 3.2em;
		color: var(--ink);
	}
	.explain code {
		font-weight: 700;
	}
	.views {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1rem;
	}
	@media (max-width: 760px) {
		.views {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	section {
		min-width: 0;
	}
	h3 {
		margin: 0 0 0.4rem;
		font-size: 1rem;
		padding-bottom: 0.25rem;
		border-bottom: 1px solid var(--grid);
	}
	h4 {
		margin: 0.6rem 0 0.3rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	h4 code {
		color: var(--ink);
	}
	.hint,
	.note {
		margin: 0.2rem 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		font-size: 0.8rem;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		padding: 0.2rem 0.45rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
		vertical-align: top;
	}
	/* Values wrap so the last column stays visible; headers and field chips stay on one line. */
	th,
	td:last-child {
		white-space: nowrap;
	}
	th {
		font-family: var(--mono);
		font-weight: 600;
		color: var(--ink-2);
	}
	.kvs {
		display: grid;
		gap: 0.5rem;
	}
	.kv dl {
		margin: 0;
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		gap: 0.1rem 0.7rem;
		font-size: 0.8rem;
		padding: 0.35rem 0.5rem;
		border-radius: 6px;
		background: var(--surface-2);
	}
	dt {
		font-family: var(--mono);
		color: var(--ink-2);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	dd.none {
		font-style: italic;
	}
	.sql {
		margin: 0;
		max-height: 24rem;
		overflow: auto;
		padding: 0.6rem 0.75rem;
		border-radius: 8px;
		background: var(--surface-2);
		color: var(--ink);
		font-family: var(--mono);
		font-size: 0.75rem;
		line-height: 1.45;
		white-space: pre;
	}
</style>
