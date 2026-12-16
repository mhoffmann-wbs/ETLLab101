<!--
	The upsert lab: one existing row (the Patriots as the run of 2024-09-01 left it), the values of
	2026-12-01, and four ways to write the statement. Shows the statement in the chosen dialect and the row
	before and after (what example.ts says; upsert.test.ts runs every variant on both engines). The SQL
	panel and the Python panel run the same statement.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import {
		BEFORE,
		QUERY,
		outcome,
		setupSql,
		statement,
		variants,
		type TeamRow,
		type Variant
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			variant: 'How to write the statement',
			names: { insert: 'insert', ignore: 'ignore', update: 'update (upsert)', replace: 'replace' },
			children: 'Rows in conferences point at the teams',
			statement: 'The statement',
			before: 'Before',
			after: 'After',
			ok: 'No error',
			unique: 'Error: unique constraint on team_name. Nothing was written.',
			foreignKey:
				'Error: the foreign key from conferences stops the delete of team 3. Nothing was written.',
			sentence: (v: Variant, children: boolean) => {
				if (v === 'insert')
					return 'The row exists, so the insert fails. The old row stays as it was.';
				if (v === 'ignore')
					return '0 rows changed and no error. The stale NULL stadium stays: the new values were thrown away.';
				if (v === 'update')
					return 'The named columns get the new values. team_id stays 3, and mascot, which the statement leaves out, stays too.';
				return children
					? 'The old row cannot be deleted while conferences points at it, so the statement fails.'
					: 'The old row was deleted and a new one inserted: it has the new id 4, and mascot is NULL because the statement did not name it.';
			},
			tableLabel: 'The Patriots row before and after the statement',
			prepare:
				'Before each run, the tables are created again on the scratch database with the three teams of 2024-09-01 (and the conferences rows if ticked). After an error the SELECT does not run, because a run stops at the first failing statement: the row is as it was.'
		},
		de: {
			variant: 'Wie die Anweisung geschrieben wird',
			names: { insert: 'insert', ignore: 'ignore', update: 'update (Upsert)', replace: 'replace' },
			children: 'Zeilen in conferences zeigen auf die Teams',
			statement: 'Die Anweisung',
			before: 'Davor',
			after: 'Danach',
			ok: 'Kein Fehler',
			unique: 'Fehler: Unique-Constraint auf team_name. Es wurde nichts geschrieben.',
			foreignKey:
				'Fehler: der Fremdschlüssel aus conferences stoppt das Löschen von Team 3. Es wurde nichts geschrieben.',
			sentence: (v: Variant, children: boolean) => {
				if (v === 'insert')
					return 'Die Zeile gibt es schon, also scheitert das Insert. Die alte Zeile bleibt, wie sie war.';
				if (v === 'ignore')
					return '0 Zeilen geändert und kein Fehler. Das veraltete NULL beim Stadion bleibt: Die neuen Werte wurden verworfen.';
				if (v === 'update')
					return 'Die genannten Spalten bekommen die neuen Werte. team_id bleibt 3, und mascot, das die Anweisung auslässt, bleibt auch.';
				return children
					? 'Die alte Zeile lässt sich nicht löschen, solange conferences auf sie zeigt, also scheitert die Anweisung.'
					: 'Die alte Zeile wurde gelöscht und eine neue eingefügt: Sie hat die neue ID 4, und mascot ist NULL, weil die Anweisung es nicht nennt.';
			},
			tableLabel: 'Die Zeile der Patriots vor und nach der Anweisung',
			prepare:
				'Vor jedem Lauf werden die Tabellen in der Scratch-Datenbank mit den drei Teams vom 2024-09-01 neu angelegt (und mit den conferences-Zeilen, wenn angehakt). Nach einem Fehler läuft das SELECT nicht, weil ein Lauf bei der ersten fehlgeschlagenen Anweisung stoppt: Die Zeile ist wie vorher.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);

	let variant = $state<Variant>('update');
	let children = $state(true);

	const result = $derived(outcome(variant, children));
	const old = BEFORE[2];
	const cols = ['team_id', 'stadium', 'mascot', 'website'] as const;
	const changed = (c: (typeof cols)[number]) => result.row[c] !== old[c];
	const cell = (r: TeamRow, c: (typeof cols)[number]) => r[c];

	const snippet = $derived({
		sql: `${statement(variant, 'postgres')}\n${QUERY}`,
		postgres: `${statement(variant, 'postgres')}\n${QUERY}`,
		sqlite: `${statement(variant, 'sqlite')}\n${QUERY}`,
		mysql: `${statement(variant, 'mysql')}\n${QUERY}`,
		mysqlEquivalent: `${statement(variant, 'postgres')}\n${QUERY}`
	});

	async function prepare(target: Runnable) {
		await runSql(target, setupSql(children, target), 'scratch');
	}

	const code = $derived(python({ variant }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.variant}
			bind:value={variant}
			options={variants.map((v) => ({ value: v, label: L.names[v] }))}
		/>
		<label class="check">
			<input type="checkbox" bind:checked={children} />
			<span>{L.children}</span>
		</label>
	</div>

	<div>
		<h3 class="label">{L.statement}</h3>
		<pre class="stmt"><code>{statement(variant, dialect.current)}</code></pre>
	</div>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="scroll" role="region" aria-label={L.tableLabel} tabindex="0">
		<table>
			<thead>
				<tr>
					<td></td>
					{#each cols as c (c)}<th>{c}</th>{/each}
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">{L.before}</th>
					{#each cols as c (c)}
						<td class:num={c === 'team_id'}>
							{#if cell(old, c) === null}<span class="nullv">NULL</span>{:else}{cell(old, c)}{/if}
						</td>
					{/each}
				</tr>
				<tr>
					<th scope="row">{L.after}</th>
					{#each cols as c (c)}
						<td class:num={c === 'team_id'} class:changed={changed(c)}>
							{#if cell(result.row, c) === null}<span class="nullv">NULL</span>{:else}{cell(
									result.row,
									c
								)}{/if}
						</td>
					{/each}
				</tr>
			</tbody>
		</table>
	</div>

	<p class="status" class:fail={!result.ok} aria-live="polite">
		<strong>
			{#if result.failure === 'unique'}{L.unique}
			{:else if result.failure === 'foreign-key'}{L.foreignKey}
			{:else}{L.ok}{/if}
		</strong>
	</p>
	<p class="explain">{L.sentence(variant, children)}</p>
</div>

<SqlPanel {snippet} db="scratch" {prepare} lines={7} />
<p class="hint">{L.prepare}</p>

<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1.2rem;
		align-items: center;
	}
	.check {
		display: flex;
		gap: 0.4rem;
		align-items: center;
		color: var(--ink);
	}
	.label {
		margin: 0 0 0.3rem;
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--ink-2);
	}
	.stmt {
		margin: 0;
		padding: 0.6rem 0.8rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface-2);
		overflow-x: auto;
		font-family: var(--mono);
		font-size: 0.82rem;
		color: var(--ink);
	}
	.scroll {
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
		padding: 0.3rem 0.5rem;
		border-bottom: 1px solid var(--border);
		white-space: nowrap;
		color: var(--ink);
	}
	thead th {
		background: var(--surface-2);
		font-family: var(--mono);
		font-weight: 500;
	}
	tbody th {
		font-weight: 600;
	}
	.num {
		font-variant-numeric: tabular-nums;
	}
	.nullv {
		color: var(--ink-2);
		font-style: italic;
	}
	td.changed {
		font-weight: 600;
		background: var(--surface-2);
		box-shadow: inset 0 -3px 0 var(--accent);
	}
	.status {
		margin: 0;
		color: var(--ink);
	}
	.status.fail strong {
		color: var(--critical);
	}
	.explain {
		margin: 0;
		min-height: 3em;
		color: var(--ink);
	}
	.hint {
		margin: 0.2rem 0 1rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
</style>
