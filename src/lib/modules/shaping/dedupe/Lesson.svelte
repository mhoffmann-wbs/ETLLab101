<!--
	The dedupe lab: the personnel rows an appending pipeline leaves (five daily runs, or the last run twice),
	the columns that decide what a duplicate is, and what drop_duplicates(keep='first') keeps. The table
	shows three teams row by row; the SQL panel and the Python panel run on the same rows.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import {
		CALLS,
		QUERY,
		SHOWN,
		dedupe,
		setupSql,
		tableRows,
		type Key,
		type Scenario
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			scenario: 'Rows in the table',
			history: 'five days, one run each',
			rerun: 'the same day, run twice',
			key: 'Two rows are the same if they match in',
			all: 'all columns',
			noId: 'all but personnel_id',
			content: 'team + the four people',
			call: 'The pandas call',
			rowsIn: 'rows in',
			keptN: 'kept',
			dropped: 'dropped',
			tableLabel: 'The rows of three teams and what the call does with each',
			id: 'personnel_id',
			team: 'team_name',
			date: 'extraction_date',
			owner: 'owner',
			president: 'president',
			coach: 'head_coach',
			gm: 'general_manager',
			result: 'result',
			keep: 'kept',
			dupOf: (id: number) => `duplicate of #${id}`,
			sentence: (s: Scenario, k: Key, n: number, kept: number) => {
				if (s === 'history' && k === 'all')
					return `Nothing is dropped, all ${n} rows stay. personnel_id is different in every row, so no two rows are equal. The call runs without error and does nothing.`;
				if (s === 'history' && k === 'noId')
					return `Still all ${n} rows. extraction_date differs from run to run, so a row from one run never equals the same row from the next run. Look at the Chiefs: the same people on all five days, and every row is kept.`;
				if (s === 'history')
					return `${kept} of ${n} rows stay, ${n - kept} are dropped. Now a row only counts as new when the team or one of its people changed: the Chiefs shrink to 1 row, the Patriots to 3, the Raiders keep all 5.`;
				if (k === 'all')
					return `Nothing is dropped, all ${n} rows stay. The second run gave every row a new personnel_id, so no copy equals its original.`;
				if (k === 'noId')
					return `${kept} of ${n} rows stay. The id was the only difference between a row and its copy. Leave it out and the second run disappears.`;
				return `${kept} of ${n} rows stay. The copies match in everything, so adding the date to the key or leaving it out changes nothing here.`;
			},
			prepare:
				'Before each run, the table personnel_rows is created again on the scratch database with the rows above. DISTINCT compares team and people, like the third key.'
		},
		de: {
			scenario: 'Zeilen in der Tabelle',
			history: 'fünf Tage, je ein Lauf',
			rerun: 'derselbe Tag, zweimal gelaufen',
			key: 'Zwei Zeilen sind gleich, wenn sie übereinstimmen in',
			all: 'allen Spalten',
			noId: 'allen außer personnel_id',
			content: 'Team + den vier Personen',
			call: 'Der pandas-Aufruf',
			rowsIn: 'Zeilen rein',
			keptN: 'behalten',
			dropped: 'entfernt',
			tableLabel: 'Die Zeilen von drei Teams und was der Aufruf mit jeder macht',
			id: 'personnel_id',
			team: 'team_name',
			date: 'extraction_date',
			owner: 'owner',
			president: 'president',
			coach: 'head_coach',
			gm: 'general_manager',
			result: 'Ergebnis',
			keep: 'behalten',
			dupOf: (id: number) => `Duplikat von #${id}`,
			sentence: (s: Scenario, k: Key, n: number, kept: number) => {
				if (s === 'history' && k === 'all')
					return `Nichts wird entfernt, alle ${n} Zeilen bleiben. personnel_id ist in jeder Zeile anders, also sind nie zwei Zeilen gleich. Der Aufruf läuft ohne Fehler und tut nichts.`;
				if (s === 'history' && k === 'noId')
					return `Immer noch alle ${n} Zeilen. extraction_date ist von Lauf zu Lauf anders, also ist eine Zeile aus einem Lauf nie gleich der gleichen Zeile aus dem nächsten Lauf. Sieh dir die Chiefs an: an allen fünf Tagen dieselben Personen, und jede Zeile bleibt.`;
				if (s === 'history')
					return `${kept} von ${n} Zeilen bleiben, ${n - kept} werden entfernt. Jetzt zählt eine Zeile nur dann als neu, wenn sich das Team oder eine seiner Personen geändert hat: Die Chiefs schrumpfen auf 1 Zeile, die Patriots auf 3, die Raiders behalten alle 5.`;
				if (k === 'all')
					return `Nichts wird entfernt, alle ${n} Zeilen bleiben. Der zweite Lauf hat jeder Zeile eine neue personnel_id gegeben, also gleicht keine Kopie ihrem Original.`;
				if (k === 'noId')
					return `${kept} von ${n} Zeilen bleiben. Die ID war der einzige Unterschied zwischen einer Zeile und ihrer Kopie. Lässt du sie weg, verschwindet der zweite Lauf.`;
				return `${kept} von ${n} Zeilen bleiben. Die Kopien stimmen in allem überein, ob das Datum im Schlüssel steht oder nicht, ändert hier nichts.`;
			},
			prepare:
				'Vor jedem Lauf wird die Tabelle personnel_rows in der Scratch-Datenbank mit den Zeilen oben neu angelegt. DISTINCT vergleicht Team und Personen, wie der dritte Schlüssel.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);

	let scenario = $state<Scenario>('history');
	let key = $state<Key>('all');

	const marked = $derived(dedupe(tableRows(scenario), key));
	const keptN = $derived(marked.filter((k) => k.kept).length);
	const shown = $derived(marked.filter((k) => (SHOWN as readonly string[]).includes(k.db.row[0])));
	const sentence = $derived(L.sentence(scenario, key, marked.length, keptN));

	async function prepare(target: Runnable) {
		await runSql(target, setupSql(scenario), 'scratch');
	}

	const code = $derived(python({ scenario, key }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.scenario}
			bind:value={scenario}
			options={[
				{ value: 'history', label: L.history },
				{ value: 'rerun', label: L.rerun }
			]}
		/>
		<SegmentedControl
			label={L.key}
			bind:value={key}
			options={[
				{ value: 'all', label: L.all },
				{ value: 'noId', label: L.noId },
				{ value: 'content', label: L.content }
			]}
		/>
	</div>

	<p class="call"><span class="calllabel">{L.call}</span> <code>{CALLS[key]}</code></p>

	<dl class="counts">
		<div class="count">
			<dt>{L.rowsIn}</dt>
			<dd>{marked.length}</dd>
		</div>
		<div class="count">
			<dt>{L.keptN}</dt>
			<dd>{keptN}</dd>
		</div>
		<div class="count">
			<dt>{L.dropped}</dt>
			<dd>{marked.length - keptN}</dd>
		</div>
	</dl>
	<p class="explain" aria-live="polite">{sentence}</p>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="scroll" role="region" aria-label={L.tableLabel} tabindex="0">
		<table>
			<thead>
				<tr>
					<th class="num">{L.id}</th>
					<th>{L.team}</th>
					<th>{L.date}</th>
					<th>{L.owner}</th>
					<th>{L.president}</th>
					<th>{L.coach}</th>
					<th>{L.gm}</th>
					<th>{L.result}</th>
				</tr>
			</thead>
			<tbody>
				{#each shown as m (m.db.personnel_id)}
					{@const [team, day, ...people] = m.db.row}
					<tr class:gone={!m.kept}>
						<td class="num">{m.db.personnel_id}</td>
						<td>{team}</td>
						<td>{day}</td>
						{#each people as p, i (i)}
							<td>
								{#if p === null}<span class="nullv">NULL</span>{:else}{p}{/if}
							</td>
						{/each}
						<td class="res">
							{#if m.kept}{L.keep}{:else}{L.dupOf(m.duplicateOf!)}{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<SqlPanel snippet={QUERY} db="scratch" {prepare} lines={7} />
<p class="hint">{L.prepare}</p>

<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 0.9rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1.2rem;
	}
	.call {
		margin: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 0.6rem;
		align-items: baseline;
	}
	.calllabel {
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.call code {
		font-family: var(--mono);
		font-size: 0.82rem;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.counts {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
	}
	.count {
		border: 1px solid var(--border);
		background: var(--surface-2);
		border-radius: 6px;
		padding: 0.4rem 0.6rem;
	}
	.count dt {
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.count dd {
		margin: 0;
		font-size: 1.2rem;
		font-weight: 600;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	.explain {
		margin: 0;
		min-height: 5.5em;
		color: var(--ink);
	}
	.scroll {
		max-height: 26rem;
		overflow: auto;
		border: 1px solid var(--border);
		border-radius: 6px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.85rem;
	}
	th,
	td {
		text-align: left;
		padding: 0.25rem 0.5rem;
		border-bottom: 1px solid var(--border);
		white-space: nowrap;
		color: var(--ink);
	}
	thead th {
		position: sticky;
		top: 0;
		background: var(--surface-2);
		z-index: 1;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.nullv {
		color: var(--ink-2);
		font-style: italic;
	}
	.res {
		font-weight: 600;
	}
	tr.gone td {
		background: var(--surface-2);
		text-decoration: line-through;
		text-decoration-color: var(--ink-2);
	}
	tr.gone td.res {
		text-decoration: none;
		font-style: italic;
		font-weight: 500;
	}
	.hint {
		margin: 0.2rem 0 1rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
</style>
