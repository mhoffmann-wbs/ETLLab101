<!--
	The load-order lab: arrange the four tables, pick how child rows find their team_id, then load or
	empty in that order. `apply` (example.ts) is the model of what both engines do; the SQL panel and
	the Python panel run the same inserts for real.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { runSql } from '#lib/sql/engines/client.ts';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import { schemaScript } from '#lib/sql/dataset/index.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import {
		COUNT_QUERY,
		SAFE_LOAD,
		TABLES,
		apply,
		deleteSql,
		initial,
		insertSql,
		type Failure,
		type Outcome,
		type Style,
		type Table
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			style: 'A child row gets its team_id by',
			ids: 'ids (1 and 2)',
			lookup: 'lookup (INSERT … SELECT)',
			order: 'Order of the tables',
			up: (t: string) => `Move ${t} up`,
			down: (t: string) => `Move ${t} down`,
			load: 'Load in this order',
			empty: 'Empty in this order',
			reset: 'Start over',
			state: 'Rows in the database',
			teamIds: 'team_ids in teams',
			none: 'none',
			nextId: 'next team id',
			log: 'Statements so far',
			logEmpty: 'Nothing has run yet.',
			sql: 'SQL of the selected statement',
			ok: (kind: string, n: number) =>
				kind === 'insert' ? `ok, ${n} rows inserted` : `ok, ${n} rows deleted`,
			failure: { 'foreign-key': 'failed: foreign key', unique: 'failed: unique' } as Record<
				Failure,
				string
			>,
			silent: 'no error, but nothing inserted',
			pick: 'show SQL',
			prepare:
				'Before each run the four tables are dropped and created again on the scratch database, so the ids start at 1. The snippet follows the order and style chosen above. It stops at the first statement that fails.'
		},
		de: {
			style: 'Eine Kindzeile bekommt ihre team_id durch',
			ids: 'ids (1 und 2)',
			lookup: 'lookup (INSERT … SELECT)',
			order: 'Reihenfolge der Tabellen',
			up: (t: string) => `${t} nach oben`,
			down: (t: string) => `${t} nach unten`,
			load: 'In dieser Reihenfolge laden',
			empty: 'In dieser Reihenfolge leeren',
			reset: 'Neu beginnen',
			state: 'Zeilen in der Datenbank',
			teamIds: 'team_ids in teams',
			none: 'keine',
			nextId: 'nächste Team-ID',
			log: 'Bisherige Befehle',
			logEmpty: 'Noch nichts ausgeführt.',
			sql: 'SQL des gewählten Befehls',
			ok: (kind: string, n: number) =>
				kind === 'insert' ? `ok, ${n} Zeilen eingefügt` : `ok, ${n} Zeilen gelöscht`,
			failure: {
				'foreign-key': 'fehlgeschlagen: Fremdschlüssel',
				unique: 'fehlgeschlagen: unique'
			} as Record<Failure, string>,
			silent: 'kein Fehler, aber nichts eingefügt',
			pick: 'SQL zeigen',
			prepare:
				'Vor jedem Lauf werden die vier Tabellen in der Scratch-Datenbank gelöscht und neu angelegt, damit die IDs bei 1 beginnen. Das Snippet folgt der oben gewählten Reihenfolge und dem Stil. Es stoppt beim ersten fehlgeschlagenen Befehl.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);

	let order = $state<Table[]>([...SAFE_LOAD]);
	let style = $state<Style>('ids');
	let db = $state(initial());
	let log = $state<Outcome[]>([]);
	let selected = $state<number | null>(null);
	// The statement text uses the style it ran with.
	let styles = $state<Style[]>([]);

	function move(i: number, by: number) {
		const j = i + by;
		if (j < 0 || j >= order.length) return;
		const next = [...order];
		[next[i], next[j]] = [next[j], next[i]];
		order = next;
	}

	function run(kind: 'insert' | 'delete') {
		let state = db;
		const outcomes: Outcome[] = [];
		for (const table of order) {
			const r = apply(state, kind, table, style);
			state = r.state;
			outcomes.push(r.outcome);
		}
		db = state;
		const start = log.length;
		log = [...log, ...outcomes];
		styles = [...styles, ...outcomes.map(() => style)];
		selected = start;
	}

	function reset() {
		db = initial();
		log = [];
		styles = [];
		selected = null;
	}

	function describe(o: Outcome): string {
		if (!o.ok) return L.failure[o.failure!];
		if (o.kind === 'insert' && o.rows === 0) return L.silent;
		return L.ok(o.kind, o.rows);
	}

	const shownSql = $derived.by(() => {
		if (selected === null || !log[selected]) return '';
		const o = log[selected];
		return o.kind === 'insert'
			? insertSql(o.table, styles[selected], dialect.current)
			: deleteSql(o.table);
	});

	const snippet = $derived(
		order.map((t) => insertSql(t, style, dialect.current)).join('\n\n') + '\n\n' + COUNT_QUERY
	);

	async function prepare(target: Runnable) {
		const drops = [...TABLES].reverse().map((t) => `DROP TABLE IF EXISTS ${t};`);
		await runSql(target, drops.join('\n') + '\n' + schemaScript(target), 'scratch');
	}

	const code = $derived(python({ order }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.style}
			bind:value={style}
			options={[
				{ value: 'ids', label: L.ids },
				{ value: 'lookup', label: L.lookup }
			]}
		/>
	</div>

	<div class="order">
		<h3>{L.order}</h3>
		<ol>
			{#each order as t, i (t)}
				<li>
					<code>{t}</code>
					<span class="btns">
						<button
							type="button"
							class="mv"
							disabled={i === 0}
							aria-label={L.up(t)}
							onclick={() => move(i, -1)}
						>
							↑
						</button>
						<button
							type="button"
							class="mv"
							disabled={i === order.length - 1}
							aria-label={L.down(t)}
							onclick={() => move(i, 1)}
						>
							↓
						</button>
					</span>
				</li>
			{/each}
		</ol>
		<div class="actions">
			<button type="button" class="btn primary" onclick={() => run('insert')}>{L.load}</button>
			<button type="button" class="btn" onclick={() => run('delete')}>{L.empty}</button>
			<button type="button" class="btn" onclick={reset}>{L.reset}</button>
		</div>
	</div>

	<div>
		<h3>{L.state}</h3>
		<dl class="counts">
			{#each TABLES as t (t)}
				<div class="count">
					<dt>{t}</dt>
					<dd>{db.rows[t].length}</dd>
				</div>
			{/each}
		</dl>
		<p class="ids">
			{L.teamIds}: <code>{db.rows.teams.length ? db.rows.teams.join(', ') : L.none}</code>
			· {L.nextId}: <code>{db.nextId}</code>
		</p>
	</div>

	<div>
		<h3>{L.log}</h3>
		{#if log.length === 0}
			<p class="empty">{L.logEmpty}</p>
		{:else}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label={L.log} tabindex="0">
				<ul class="log" aria-live="polite">
					{#each log as o, i (i)}
						<li class:bad={!o.ok} class:sel={selected === i}>
							<button type="button" aria-pressed={selected === i} onclick={() => (selected = i)}>
								<span class="n">{i + 1}.</span>
								<code>{o.kind === 'insert' ? 'INSERT' : 'DELETE'} {o.table}</code>
								<span class="res" class:warn={o.ok && o.kind === 'insert' && o.rows === 0}>
									{describe(o)}
								</span>
							</button>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
		{#if shownSql}
			<p class="calllabel">{L.sql}</p>
			<pre class="sql"><code>{shownSql}</code></pre>
		{/if}
	</div>
</div>

<SqlPanel {snippet} db="scratch" {prepare} lines={10} />
<p class="hint">{L.prepare}</p>

<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
	h3 {
		margin: 0 0 0.4rem;
		font-size: 0.95rem;
		color: var(--ink);
	}
	ol {
		margin: 0 0 0.6rem;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.3rem;
		max-width: 22rem;
	}
	li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		border: 1px solid var(--border);
		background: var(--surface-2);
		border-radius: 6px;
		padding: 0.25rem 0.5rem;
		color: var(--ink);
	}
	.btns {
		display: flex;
		gap: 0.3rem;
	}
	.mv {
		min-width: 2rem;
		min-height: 1.8rem;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--ink);
		border-radius: 4px;
		cursor: pointer;
	}
	.mv:disabled {
		cursor: default;
		color: var(--ink-2);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.btn {
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--ink);
		border-radius: 6px;
		padding: 0.35rem 0.8rem;
		cursor: pointer;
		font: inherit;
	}
	.btn.primary {
		background: var(--accent-fill);
		color: var(--accent-ink);
		border-color: var(--accent-fill);
	}
	.counts {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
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
	.ids,
	.empty {
		margin: 0.5rem 0 0;
		color: var(--ink);
		font-size: 0.9rem;
	}
	.scroll {
		max-height: 16rem;
		overflow: auto;
		border: 1px solid var(--border);
		border-radius: 6px;
	}
	.log {
		margin: 0;
		padding: 0;
		list-style: none;
		display: block;
	}
	.log li {
		display: block;
		border: 0;
		border-bottom: 1px solid var(--border);
		border-radius: 0;
		background: none;
		padding: 0;
	}
	.log button {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 0.6rem;
		width: 100%;
		text-align: left;
		background: none;
		border: 0;
		padding: 0.3rem 0.5rem;
		color: var(--ink);
		font: inherit;
		font-size: 0.85rem;
		cursor: pointer;
	}
	.log li.sel button {
		background: var(--surface-2);
	}
	.n {
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}
	.res {
		font-weight: 600;
	}
	.log li.bad .res {
		color: var(--critical);
	}
	.res.warn {
		text-decoration: underline;
		text-decoration-style: dotted;
	}
	.calllabel {
		margin: 0.6rem 0 0.2rem;
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.sql {
		margin: 0;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface-2);
		overflow-x: auto;
		font-size: 0.8rem;
		color: var(--ink);
	}
	.hint {
		margin: 0.2rem 0 1rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
</style>
