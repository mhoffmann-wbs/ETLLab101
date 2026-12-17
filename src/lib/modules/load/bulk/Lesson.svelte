<!--
	The 2026-12-01 run of the real pipeline, loaded into the empty tables with 1, 4, 8 or 32 rows per INSERT.
	A table compares statements and round-trip time for every batch size at the chosen latency; "Run" loads
	the rows on the SQL engine and shows each statement as a cell (as wide as its rows), the rows per table
	and the measured time. With the glued text, a CHECK on championships refuses 10 rows and each takes its
	statement down. The SQL panel shows one such statement, the Python panel pandas' to_sql. Facts are pinned
	in bulk.test.ts.
-->
<script lang="ts">
	import { browserContext } from '#lib/etl/browser.ts';
	import type { RunContext } from '#lib/etl/pipeline.ts';
	import type { TableName, Tables } from '#lib/etl/types.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { schemaScript } from '#lib/sql/dataset/index.ts';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { FeatureId } from '#lib/sql/dialects/features.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		BATCHES,
		DAY,
		LATENCIES,
		TABLES,
		championshipsDdl,
		loadBulk,
		prepare,
		roundTripMs,
		runTables,
		statementCount,
		type Batch,
		type BulkRecord,
		type LatencyId
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			batch: 'Rows per INSERT',
			batchLabel: (b: number) =>
				b === 1 ? '1 (row by row)' : b === 32 ? '32 (whole table)' : String(b),
			latency: 'One round trip to the database',
			latencies: {
				local: 'same machine, 0.1 ms',
				datacenter: 'same data centre, 1 ms',
				region: 'another region, 30 ms'
			} as Record<LatencyId, string>,
			glued: 'Read the championships as glued text (the 62001 bug)',
			compare: 'The load of 128 rows, by rows per INSERT',
			col: { batch: 'Rows per INSERT', statements: 'Statements', time: 'Time on round trips' },
			run: (b: number) => `Load ${DAY} with ${b} row${b === 1 ? '' : 's'} per INSERT`,
			running: 'Running … (the first run loads the SQL engine and 33 pages)',
			done: (n: number, b: number, glued: boolean) =>
				`Loaded: ${n} statements with ${b} row${b === 1 ? '' : 's'} each${glued ? ', glued text' : ''}.`,
			idle: 'Nothing has run yet. The tables are empty; the run writes the 128 rows of 2026-12-01.',
			failedToRun: 'The run could not finish: {error}',
			strip: 'The statements of the load, each as wide as the rows it carries',
			cell: (table: string, i: number, rows: number, ok: boolean) =>
				`${table}, statement ${i + 1}: ${rows} row${rows === 1 ? '' : 's'}, ${ok ? 'written' : 'refused'}`,
			legend: { ok: 'written', failed: 'refused, with all its rows' },
			counts: 'Rows per table',
			measured: (n: number, ms: string) =>
				`${n} statements took ${ms} ms here. The SQL engine runs in your browser, so a round trip is only a message to its worker; over a network, every statement adds the round trip above.`,
			refused: (n: number, rows: number) =>
				`${n} statement${n === 1 ? '' : 's'} refused: ${rows} championships rows are missing.`,
			error: 'The database said',
			lost: 'Lost with it',
			sqlOf: (i: number, n: number) => `Statement ${i + 1} of ${n}`,
			prepareSql:
				'Before each run, the four tables are created again on the scratch database, championships with the CHECK.'
		},
		de: {
			batch: 'Zeilen je INSERT',
			batchLabel: (b: number) =>
				b === 1 ? '1 (Zeile für Zeile)' : b === 32 ? '32 (ganze Tabelle)' : String(b),
			latency: 'Ein Round Trip zur Datenbank',
			latencies: {
				local: 'gleiche Maschine, 0,1 ms',
				datacenter: 'gleiches Rechenzentrum, 1 ms',
				region: 'andere Region, 30 ms'
			} as Record<LatencyId, string>,
			glued: 'Die Titel als zusammengeklebten Text lesen (der 62001-Bug)',
			compare: 'Der Load von 128 Zeilen, nach Zeilen je INSERT',
			col: { batch: 'Zeilen je INSERT', statements: 'Statements', time: 'Zeit für Round Trips' },
			run: (b: number) => `${DAY} mit ${b} ${b === 1 ? 'Zeile' : 'Zeilen'} je INSERT laden`,
			running: 'Läuft … (der erste Lauf lädt die SQL-Engine und 33 Seiten)',
			done: (n: number, b: number, glued: boolean) =>
				`Geladen: ${n} Statements mit je ${b} ${b === 1 ? 'Zeile' : 'Zeilen'}${glued ? ', zusammengeklebter Text' : ''}.`,
			idle: 'Noch nichts ist gelaufen. Die Tabellen sind leer; der Lauf schreibt die 128 Zeilen vom 2026-12-01.',
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			strip: 'Die Statements des Loads, jedes so breit wie die Zeilen, die es trägt',
			cell: (table: string, i: number, rows: number, ok: boolean) =>
				`${table}, Statement ${i + 1}: ${rows} ${rows === 1 ? 'Zeile' : 'Zeilen'}, ${ok ? 'geschrieben' : 'abgelehnt'}`,
			legend: { ok: 'geschrieben', failed: 'abgelehnt, mit allen seinen Zeilen' },
			counts: 'Zeilen je Tabelle',
			measured: (n: number, ms: string) =>
				`${n} Statements haben hier ${ms} ms gebraucht. Die SQL-Engine läuft in deinem Browser, ein Round Trip ist also nur eine Nachricht an ihren Worker; über ein Netzwerk kommt bei jedem Statement der Round Trip von oben dazu.`,
			refused: (n: number, rows: number) =>
				`${n} ${n === 1 ? 'Statement' : 'Statements'} abgelehnt: ${rows} Zeilen in championships fehlen.`,
			error: 'Die Datenbank meldete',
			lost: 'Mit verloren',
			sqlOf: (i: number, n: number) => `Statement ${i + 1} von ${n}`,
			prepareSql:
				'Vor jedem Lauf werden die vier Tabellen in der Scratch-Datenbank neu angelegt, championships mit dem CHECK.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);

	let batch = $state<Batch>(1);
	let latency = $state<LatencyId>('region');
	let glued = $state(false);
	let busy = $state(false);
	let error = $state<string | null>(null);
	let result = $state<{ record: BulkRecord; batch: number; glued: boolean } | null>(null);

	// A new dialect means a different database: the old result no longer applies.
	$effect(() => {
		void dialect.current;
		result = null;
		error = null;
	});

	// The transformed tables per text mode: not state, only so a second run skips the pipeline.
	const tablesCache: Partial<Record<'clean' | 'glued', Tables>> = {};
	async function tablesFor(ctx: RunContext, glue: boolean) {
		const key = glue ? 'glued' : 'clean';
		return (tablesCache[key] ??= await runTables(ctx, glue));
	}

	async function go() {
		busy = true;
		error = null;
		try {
			const ctx = await browserContext(dialect.current, [], 'lessons');
			await prepare(ctx);
			const tables = await tablesFor(ctx, glued);
			result = { record: await loadBulk(ctx, tables, batch), batch, glued };
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	const latencyMs = $derived(LATENCIES.find((l) => l.id === latency)!.ms);
	const fmtMs = (ms: number) =>
		ms >= 1000
			? `${(ms / 1000).toLocaleString(lang, { maximumFractionDigits: 2 })} s`
			: `${ms.toLocaleString(lang, { maximumFractionDigits: 1 })} ms`;
	const compareRows = $derived(
		BATCHES.map((b) => ({
			b,
			statements: statementCount(b),
			ms: roundTripMs(b, latencyMs),
			share: roundTripMs(b, latencyMs) / roundTripMs(1, latencyMs)
		}))
	);

	const groups = $derived.by(() => {
		if (!result) return [];
		const { statements } = result.record;
		return TABLES.map((table: TableName) => ({
			table,
			cells: statements.map((s, i) => ({ ...s, i })).filter((s) => s.table === table)
		}));
	});
	const failed = $derived(result ? result.record.statements.filter((s) => !s.ok) : []);
	const shownIndex = $derived(
		result
			? Math.max(
					0,
					result.record.statements.findIndex((s) => !s.ok)
				)
			: 0
	);

	const status = $derived(
		error
			? L.failedToRun.replace('{error}', error)
			: busy
				? L.running
				: !result
					? L.idle
					: L.done(result.record.statements.length, result.batch, result.glued)
	);

	const code = $derived(python({ batch, glued }));

	// ---- SQL panel: one INSERT with three rows, one of them refused --------------------------------
	const ROWS = [
		['Buffalo Bills', 2],
		['Miami Dolphins', 21972],
		['New England Patriots', 6]
	] as const;
	const teamsSql = `INSERT INTO teams (team_name) VALUES\n  ${ROWS.map(([t]) => `('${t}')`).join(',\n  ')};`;
	const query =
		'SELECT t.team_name, c.league_championships\nFROM teams t LEFT JOIN championships c USING (team_id)\nORDER BY t.team_id;';
	const champs = (mysql: boolean) => {
		const row = mysql ? 'ROW' : '';
		const col = (i: number) => (mysql ? `v.column_${i}` : `v.column${i + 1}`);
		return `INSERT INTO championships (team_id, league_championships)
SELECT t.team_id, CAST(${col(1)} AS ${mysql ? 'SIGNED' : 'INT'})
FROM (VALUES
  ${ROWS.map(([t, n]) => `${row}('${t}', ${n})`).join(',\n  ')}
) AS v
JOIN teams t ON t.team_name = ${col(0)};`;
	};
	const snippet = {
		sql: `${teamsSql}\n${champs(false)}\n${query}`,
		mysql: `${teamsSql}\n${champs(true)}\n${query}`,
		features: ['multiRowInsert', 'valuesTable', 'checkConstraint'] satisfies FeatureId[]
	};

	async function prepareSql(target: Runnable) {
		const d = target === 'sqlite' ? 'sqlite' : 'postgres';
		const drops = ['championships', 'personnel', 'conferences', 'teams']
			.map((t) => `DROP TABLE IF EXISTS ${t};`)
			.join('\n');
		await runSql(
			target,
			`${drops}\n${schemaScript(d)}\nDROP TABLE championships;\n${championshipsDdl}`,
			'scratch'
		);
	}
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.batch}
			options={BATCHES.map((b) => ({ value: b, label: L.batchLabel(b) }))}
			bind:value={batch}
			disabled={busy}
		/>
		<SegmentedControl
			label={L.latency}
			options={LATENCIES.map((l) => ({ value: l.id, label: L.latencies[l.id] }))}
			bind:value={latency}
			disabled={busy}
		/>
		<label class="check">
			<input type="checkbox" bind:checked={glued} disabled={busy} />
			{L.glued}
		</label>
	</div>

	<section>
		<h3 id="bulk-compare">{L.compare}</h3>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="scroll" role="region" aria-labelledby="bulk-compare" tabindex="0">
			<table class="compare">
				<thead>
					<tr>
						<th scope="col">{L.col.batch}</th>
						<th scope="col" class="num">{L.col.statements}</th>
						<th scope="col">{L.col.time}</th>
					</tr>
				</thead>
				<tbody>
					{#each compareRows as r (r.b)}
						<tr class:current={r.b === batch}>
							<th scope="row">{L.batchLabel(r.b)}</th>
							<td class="num">{r.statements}</td>
							<td class="barcell">
								<span class="bar" style:width="{Math.max(r.share * 100, 0.8)}%"></span>
								<span class="ms">{fmtMs(r.ms)}</span>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<div class="player">
		<Button variant="primary" onclick={go} disabled={busy}>{L.run(batch)}</Button>
		<span class="status" aria-live="polite">{status}</span>
	</div>

	{#if result}
		<section aria-label={L.strip}>
			<h3>{L.strip}</h3>
			<div class="groups">
				{#each groups as g (g.table)}
					<div class="group">
						<div class="gname"><code>{g.table}</code> <span>{g.cells.length}</span></div>
						<div
							class="cells"
							role="img"
							aria-label="{g.table}: {g.cells.length} {L.col.statements}"
						>
							{#each g.cells as c (c.i)}
								<span
									class="cell"
									class:failed={!c.ok}
									style:flex-grow={c.teams.length}
									title={L.cell(g.table, c.i, c.teams.length, c.ok)}
								></span>
							{/each}
						</div>
					</div>
				{/each}
			</div>
			<ul class="legend">
				<li><span class="cell sample"></span> {L.legend.ok}</li>
				{#if failed.length}
					<li><span class="cell sample failed"></span> {L.legend.failed}</li>
				{/if}
			</ul>
		</section>

		<div class="facts">
			<div>
				<h4>{L.counts}</h4>
				<dl class="counts">
					{#each TABLES as t (t)}
						<div class:short={result.record.counts[t] < 32}>
							<dt><code>{t}</code></dt>
							<dd>{result.record.counts[t]}</dd>
						</div>
					{/each}
				</dl>
				<p class="muted">
					{L.measured(result.record.statements.length, result.record.measuredMs.toFixed(0))}
				</p>
			</div>
			{#if failed.length}
				<div class="bad">
					<p>
						<strong>✗ {L.refused(failed.length, 32 - result.record.counts.championships)}</strong>
					</p>
					<p>{L.error}: <code>{failed[0].error}</code></p>
					<p>{L.lost}: {failed[0].teams.join(', ')}</p>
				</div>
			{/if}
		</div>

		<section>
			<h4>{L.sqlOf(shownIndex, result.record.statements.length)}</h4>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<pre class="sql" tabindex="0">{result.record.shown[shownIndex]}</pre>
		</section>
	{/if}
</div>

<SqlPanel {snippet} db="scratch" prepare={prepareSql} continueOnError lines={14} />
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
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		color: var(--ink);
	}
	section,
	.facts > div {
		min-width: 0;
	}
	h3,
	h4 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	h4 {
		font-size: 0.9rem;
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
		white-space: nowrap;
	}
	thead th {
		font-weight: 600;
		color: var(--ink-2);
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	tr.current th,
	tr.current td {
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
		font-weight: 600;
	}
	.barcell {
		width: 55%;
		min-width: 9rem;
	}
	.bar {
		display: inline-block;
		height: 0.8rem;
		max-width: calc(100% - 5rem);
		background: var(--series-1);
		border-radius: 2px;
		vertical-align: -1px;
	}
	.ms {
		margin-left: 0.4rem;
		font-variant-numeric: tabular-nums;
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
		gap: 2px;
	}
	.cell {
		display: inline-block;
		flex-basis: 0;
		min-width: 3px;
		height: 16px;
		border-radius: 3px;
		box-sizing: border-box;
		background: var(--series-1);
		border: 2px solid var(--series-1);
	}
	/* refused: a different fill (hatched), not only a different colour */
	.cell.failed {
		border-color: var(--critical);
		background: repeating-linear-gradient(45deg, var(--critical) 0 2px, var(--surface) 2px 5px);
	}
	.cell.sample {
		width: 14px;
		height: 14px;
		vertical-align: -2px;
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
	.counts .short dd {
		color: var(--critical);
	}
	.counts dt,
	.counts dd {
		margin: 0;
	}
	.counts dd {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.bad p {
		margin: 0 0 0.4rem;
		color: var(--ink);
		font-size: 0.88rem;
	}
	.bad strong {
		color: var(--critical);
	}
	.bad code {
		overflow-wrap: anywhere;
	}
	.sql {
		margin: 0;
		padding: 0.6rem 0.8rem;
		max-height: 16rem;
		overflow: auto;
		font-family: var(--mono);
		font-size: 0.8rem;
		background: var(--surface-2, var(--surface));
		border: 1px solid var(--grid);
		border-radius: 6px;
		color: var(--ink);
	}
	.facts .muted,
	.hint {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.5rem 0 0;
	}
</style>
