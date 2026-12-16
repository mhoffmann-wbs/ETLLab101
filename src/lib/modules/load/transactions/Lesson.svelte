<!--
	The real pipeline loads 2026-12-01 into tables that hold 2024-09-01, and the database connection drops
	after N of the 124 statements (a synthetic World event). A strip shows every statement (committed,
	rolled back, not run), a table shows the Patriots' three values and which day each one belongs to.
	"Retry" loads again over a connection that holds. The SQL panel shows an error inside a transaction,
	the Python panel the same story in sqlite3. Facts are pinned in transactions.test.ts.
-->
<script lang="ts">
	import { browserContext } from '#lib/etl/browser.ts';
	import type { TableName } from '#lib/etl/types.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { schemaScript } from '#lib/sql/dataset/index.ts';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import {
		DAY,
		NEW,
		OLD,
		STATEMENT_COUNT,
		STOPS,
		TEAM,
		dropEvent,
		loadDay,
		patriotsWritten,
		prepare,
		type LoadRecord,
		type Patriots
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			after: 'The connection drops after',
			statements: 'statements',
			holds: 'it holds',
			slider: 'Statements written before the connection drops (124: it does not drop)',
			tx: 'Load in a transaction (BEGIN … COMMIT)',
			run: `Run ${DAY}`,
			retry: 'Retry (connection holds)',
			running: 'Running … (the first run loads the SQL engine and 33 pages)',
			idle: 'Nothing has run yet. The tables hold 2024-09-01; the run loads 2026-12-01 over them.',
			failedToRun: 'The run could not finish: {error}',
			runLabel: { first: 'Run', retry: 'Retry' },
			strip: 'The 124 statements of the load, in the order they run',
			legend: {
				committed: 'committed',
				rolledBack: 'ran, then rolled back',
				notRun: 'never ran',
				failed: 'failed'
			},
			cellState: {
				committed: 'committed',
				rolledBack: 'rolled back',
				notRun: 'not run',
				failed: 'failed'
			},
			patriots: 'The Patriots’ three values',
			col: { value: 'Value', before: 'After 2024-09-01', now: 'Now' },
			stadium: 'teams.stadium',
			champs: 'championships.conference_championships',
			coach: 'personnel: latest head_coach',
			counts: 'Rows per table',
			day: { '2024': 'from 2024', '2026': 'from 2026' },
			mixedTitle: 'Half 2024, half 2026',
			mixed:
				'This state never existed on any day. Anyone who read the tables now saw a stadium from one year with a coach from another.',
			asBefore: 'Exactly as after 2024-09-01: nothing of the failed load is visible.',
			done: 'Everything from 2026-12-01 is in.',
			logs: {
				'db-dropped': 'The database connection dropped after {after} statements.',
				'partial-load': 'Stopped half-way: {done} statements stay written.',
				'rolled-back': 'Rolled back: the tables are as they were before this run.'
			} as Record<string, string>,
			log: 'What the load reported',
			nothing: 'no log entries',
			prepareSql:
				'Before the first run, the four tables are recreated empty in the scratch database and one row, the Patriots, is added to teams. Use Reset database to start over.'
		},
		de: {
			after: 'Die Verbindung bricht ab nach',
			statements: 'Statements',
			holds: 'sie hält',
			slider: 'Geschriebene Statements, bevor die Verbindung abbricht (124: sie bricht nicht ab)',
			tx: 'Load in einer Transaktion (BEGIN … COMMIT)',
			run: `${DAY} ausführen`,
			retry: 'Wiederholen (Verbindung hält)',
			running: 'Läuft … (der erste Lauf lädt die SQL-Engine und 33 Seiten)',
			idle: 'Noch nichts ist gelaufen. Die Tabellen enthalten den 2024-09-01; der Lauf lädt den 2026-12-01 darüber.',
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			runLabel: { first: 'Lauf', retry: 'Wiederholung' },
			strip: 'Die 124 Statements des Loads in der Reihenfolge, in der sie laufen',
			legend: {
				committed: 'festgeschrieben',
				rolledBack: 'gelaufen, dann zurückgerollt',
				notRun: 'nie gelaufen',
				failed: 'fehlgeschlagen'
			},
			cellState: {
				committed: 'festgeschrieben',
				rolledBack: 'zurückgerollt',
				notRun: 'nicht gelaufen',
				failed: 'fehlgeschlagen'
			},
			patriots: 'Die drei Werte der Patriots',
			col: { value: 'Wert', before: 'Nach 2024-09-01', now: 'Jetzt' },
			stadium: 'teams.stadium',
			champs: 'championships.conference_championships',
			coach: 'personnel: letzter head_coach',
			counts: 'Zeilen je Tabelle',
			day: { '2024': 'von 2024', '2026': 'von 2026' },
			mixedTitle: 'Halb 2024, halb 2026',
			mixed:
				'Diesen Zustand gab es an keinem Tag. Wer die Tabellen jetzt las, sah ein Stadion aus einem Jahr mit einem Trainer aus einem anderen.',
			asBefore: 'Genau wie nach 2024-09-01: vom gescheiterten Load ist nichts zu sehen.',
			done: 'Alles vom 2026-12-01 ist drin.',
			logs: {
				'db-dropped': 'Die Datenbankverbindung ist nach {after} Statements abgebrochen.',
				'partial-load': 'Mittendrin gestoppt: {done} Statements bleiben geschrieben.',
				'rolled-back': 'Zurückgerollt: Die Tabellen sind wie vor diesem Lauf.'
			} as Record<string, string>,
			log: 'Was der Load gemeldet hat',
			nothing: 'keine Log-Einträge',
			prepareSql:
				'Vor dem ersten Lauf werden die vier Tabellen in der Scratch-Datenbank leer neu angelegt und eine Zeile, die Patriots, in teams eingefügt. Mit „Datenbank zurücksetzen“ beginnst du von vorn.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	const tableNames: TableName[] = ['teams', 'conferences', 'personnel', 'championships'];

	let drop = $state(34);
	let transaction = $state(false);
	let busy = $state(false);
	let error = $state<string | null>(null);
	let result = $state<{ record: LoadRecord; kind: 'first' | 'retry' } | null>(null);

	const holds = $derived(drop >= STATEMENT_COUNT);

	// A new dialect means a different database: the old result no longer applies.
	$effect(() => {
		void dialect.current;
		result = null;
		error = null;
	});

	async function go(kind: 'first' | 'retry') {
		busy = true;
		error = null;
		try {
			const d = dialect.current;
			const events = kind === 'first' && !holds ? [dropEvent(drop)] : [];
			const ctx = await browserContext(d, events, 'lessons');
			if (kind === 'first') await prepare(ctx);
			const record = await loadDay(ctx, transaction);
			result = { record, kind };
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	type CellState = 'committed' | 'rolledBack' | 'notRun' | 'failed';
	const cellState = (s: LoadRecord['statements'][number], rolledBack: boolean): CellState =>
		!s.ran ? 'notRun' : !s.ok ? 'failed' : rolledBack ? 'rolledBack' : 'committed';

	const groups = $derived.by(() => {
		if (!result) return [];
		const { record } = result;
		const data = record.statements.filter((s) => s.table !== null);
		return tableNames.map((table) => ({
			table,
			cells: data
				.filter((s) => s.table === table)
				.map((s) => ({ s, state: cellState(s, record.rolledBack) }))
		}));
	});
	const tally = $derived.by(() => {
		const n: Record<CellState, number> = { committed: 0, rolledBack: 0, notRun: 0, failed: 0 };
		for (const g of groups) for (const c of g.cells) n[c.state]++;
		return n;
	});

	const dayOf = (key: keyof Patriots, v: Patriots) => (v[key] === NEW[key] ? '2026' : '2024');
	const rowsOf = (v: Patriots) =>
		(
			[
				['stadium', L.stadium],
				['conference_championships', L.champs],
				['head_coach', L.coach]
			] as const
		).map(([key, label]) => ({ key, label, value: v[key], day: dayOf(key, v) as '2024' | '2026' }));
	const patriotRows = $derived(
		result
			? rowsOf(result.record.patriots).map((r) => ({
					...r,
					before: OLD[r.key]
				}))
			: []
	);
	const verdict = $derived.by(() => {
		if (!result) return null;
		const days = new Set(patriotRows.map((r) => r.day));
		return days.size > 1 ? 'mixed' : days.has('2026') ? 'done' : 'before';
	});

	const logLines = $derived(
		result
			? result.record.codes.map((code) => {
					const ran = result!.record.statements.filter(
						(s) => s.table !== null && s.ran && s.ok
					).length;
					return fill(L.logs[code] ?? code, { after: ran, done: ran });
				})
			: []
	);

	const status = $derived(
		error
			? fill(L.failedToRun, { error })
			: busy
				? L.running
				: !result
					? L.idle
					: `${L.runLabel[result.kind]}: ${
							result.kind === 'first' && !holds ? `${L.after} ${drop} ${L.statements}` : L.holds
						}, ${transaction ? 'BEGIN … COMMIT' : 'autocommit'}`
	);

	const code = $derived(python({ transaction, stop: patriotsWritten(drop) }));

	// ---- SQL panel: an error inside a transaction -------------------------------------------------
	const SNIPPET = String.raw`BEGIN;
UPDATE teams SET stadium = 'Gillette Stadium' WHERE team_name = 'New England Patriots';
INSERT INTO personnel (team_id, head_coach) VALUES (99, 'Mike Vrabel');
COMMIT;`;

	// The panel keeps its connection: a transaction left open by one run must still be open at the next
	// (that is the point), so the tables are only set up once per database.
	const prepared: Partial<Record<Runnable, boolean>> = {};
	async function prepareSql(target: Runnable) {
		if (prepared[target]) return;
		const d = target === 'sqlite' ? 'sqlite' : 'postgres';
		const drops = ['championships', 'personnel', 'conferences', 'teams']
			.map((t) => `DROP TABLE IF EXISTS ${t};`)
			.join('\n');
		await runSql(
			target,
			`${drops}\n${schemaScript(d)}\nINSERT INTO teams (team_name) VALUES ('${TEAM}');`,
			'scratch'
		);
		prepared[target] = true;
	}
</script>

<div class="lesson panel">
	<div class="controls">
		<div class="field">
			<label for="tx-drop">
				{L.after}
				<strong class="val">{holds ? L.holds : `${drop} ${L.statements}`}</strong>
			</label>
			<input
				id="tx-drop"
				type="range"
				min="0"
				max={STATEMENT_COUNT}
				step="1"
				bind:value={drop}
				disabled={busy}
				aria-label={L.slider}
				aria-valuetext={holds ? L.holds : `${drop} ${L.statements}`}
			/>
			<div class="stops">
				{#each STOPS as s (s)}
					<Button onclick={() => (drop = s)} disabled={busy}>{s}</Button>
				{/each}
				<Button onclick={() => (drop = STATEMENT_COUNT)} disabled={busy}>{L.holds}</Button>
			</div>
		</div>
		<label class="check">
			<input type="checkbox" bind:checked={transaction} disabled={busy} />
			{L.tx}
		</label>
	</div>

	<div class="player">
		<Button variant="primary" onclick={() => go('first')} disabled={busy}>{L.run}</Button>
		<Button onclick={() => go('retry')} disabled={busy || !result}>{L.retry}</Button>
		<span class="status" aria-live="polite">{status}</span>
	</div>

	{#if result}
		<section class="strip" aria-label={L.strip}>
			<h3>{L.strip}</h3>
			<div class="groups">
				{#each groups as g (g.table)}
					<div class="group">
						<div class="gname"><code>{g.table}</code> <span>{g.cells.length}</span></div>
						<div class="cells" role="img" aria-label="{g.table}: {g.cells.length}">
							{#each g.cells as c, i (i)}
								<span class="cell {c.state}" title="{g.table} {i + 1}: {L.cellState[c.state]}"
								></span>
							{/each}
						</div>
					</div>
				{/each}
			</div>
			<ul class="legend">
				{#each ['committed', 'rolledBack', 'notRun', 'failed'] as const as k (k)}
					{#if tally[k] > 0 || k !== 'failed'}
						<li><span class="cell {k}"></span> {L.legend[k]}: <strong>{tally[k]}</strong></li>
					{/if}
				{/each}
			</ul>
		</section>

		<section class="patriots">
			<h3>{L.patriots}</h3>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label={L.patriots} tabindex="0">
				<table>
					<thead>
						<tr>
							<th scope="col">{L.col.value}</th>
							<th scope="col">{L.col.before}</th>
							<th scope="col">{L.col.now}</th>
						</tr>
					</thead>
					<tbody>
						{#each patriotRows as r (r.key)}
							<tr>
								<th scope="row"><code>{r.label}</code></th>
								<td>
									{#if r.before === null}<span class="nullv">NULL</span>{:else}{r.before}{/if}
									<span class="day d2024">{L.day['2024']}</span>
								</td>
								<td class:changed={r.value !== r.before}>
									{#if r.value === null}<span class="nullv">NULL</span>{:else}{r.value}{/if}
									<span class="day" class:d2024={r.day === '2024'} class:d2026={r.day === '2026'}>
										{L.day[r.day]}
									</span>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="verdict" class:bad={verdict === 'mixed'} aria-live="polite">
				{#if verdict === 'mixed'}
					✗ <strong>{L.mixedTitle}.</strong> {L.mixed}
				{:else if verdict === 'done'}
					✓ {L.done}
				{:else}
					✓ {L.asBefore}
				{/if}
			</p>
		</section>

		<div class="facts">
			<div>
				<h4>{L.counts}</h4>
				<dl class="counts">
					{#each tableNames as t (t)}
						<div>
							<dt><code>{t}</code></dt>
							<dd>{result.record.counts[t]}</dd>
						</div>
					{/each}
				</dl>
			</div>
			<div>
				<h4>{L.log}</h4>
				{#if logLines.length}
					<ul class="log">
						{#each logLines as line, i (i)}<li>{line}</li>{/each}
					</ul>
				{:else}
					<p class="muted">{L.nothing}</p>
				{/if}
			</div>
		</div>
	{/if}
</div>

<SqlPanel
	snippet={SNIPPET}
	db="scratch"
	prepare={prepareSql}
	lines={5}
	onreset={() => {
		delete prepared.sqlite;
		delete prepared.postgres;
	}}
/>
<p class="hint">{L.prepareSql}</p>

<PythonPanel {code} />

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
		grid-template-columns: minmax(0, 1fr);
		gap: 0.8rem;
	}
	.field {
		display: grid;
		gap: 0.4rem;
	}
	.field input[type='range'] {
		width: 100%;
		accent-color: var(--accent);
	}
	.val {
		font-variant-numeric: tabular-nums;
	}
	.stops {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		color: var(--ink);
	}
	.player {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1rem;
		align-items: center;
	}
	.status {
		color: var(--ink-2);
		font-size: 0.9rem;
	}
	h3,
	h4 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	h4 {
		font-size: 0.9rem;
	}
	.strip,
	.patriots,
	.facts > div {
		min-width: 0;
	}
	.groups {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}
	.gname {
		font-size: 0.8rem;
		color: var(--ink-2);
		margin-bottom: 0.2rem;
	}
	.cells {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
	}
	.cell {
		display: inline-block;
		width: 14px;
		height: 14px;
		border-radius: 3px;
		box-sizing: border-box;
		vertical-align: -2px;
	}
	/* three looks that differ in shape and fill, not only in colour */
	.cell.committed {
		background: var(--series-1);
		border: 2px solid var(--series-1);
	}
	.cell.rolledBack {
		border: 2px solid var(--critical);
		background: repeating-linear-gradient(45deg, var(--critical) 0 2px, var(--surface) 2px 5px);
	}
	.cell.notRun {
		border: 2px dashed var(--ink-2);
		background: transparent;
	}
	.cell.failed {
		border: 2px solid var(--critical);
		background: var(--critical);
	}
	.legend {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1.2rem;
		padding: 0;
		margin: 0.7rem 0 0;
		font-size: 0.85rem;
		color: var(--ink);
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
		padding: 0.3rem 0.5rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
		vertical-align: top;
	}
	thead th {
		font-weight: 600;
		color: var(--ink-2);
	}
	th code {
		overflow-wrap: anywhere;
	}
	td.changed {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
	}
	.day {
		display: table;
		margin-top: 0.15rem;
		padding: 0 0.4rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--ink);
		border: 1px solid var(--ink-2);
		white-space: nowrap;
	}
	.day.d2026 {
		border: 2px solid var(--accent);
	}
	.day.d2024 {
		border-style: dashed;
	}
	.nullv {
		font-family: var(--mono);
		color: var(--ink-2);
	}
	.verdict {
		margin: 0.75rem 0 0;
		color: var(--ink);
	}
	.verdict.bad {
		color: var(--critical);
	}
	.facts {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
	@media (min-width: 640px) {
		.facts {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
	.counts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.3rem 1rem;
		margin: 0;
		color: var(--ink);
	}
	.counts div {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.counts dt,
	.counts dd {
		margin: 0;
	}
	.counts dd {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.log {
		margin: 0;
		padding-left: 1.1rem;
		color: var(--ink);
		font-size: 0.88rem;
	}
	.muted,
	.hint {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
</style>
