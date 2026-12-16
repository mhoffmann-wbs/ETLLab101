<!--
	Run the real pipeline again and again on one day (2026-12-01) into one database and watch what the
	target tables do. One row per run: load status, row counts, team ids. Cells that changed from the run
	before are outlined and carry a "+32" or an arrow. The verdict comes from example.ts.
-->
<script lang="ts">
	import { browserContext } from '#lib/etl/browser.ts';
	import type { RunContext } from '#lib/etl/pipeline.ts';
	import type { TableName } from '#lib/etl/types.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { diff, isDuplicate, runOnce, verdict, type RunRecord, type Strategy } from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			strategy: 'Load strategy',
			options: {
				append: 'append',
				replace: 'replace',
				'upsert-append': 'upsert (personnel appended)',
				'upsert-changes': 'upsert (personnel only when it changed)'
			},
			run: 'Run the pipeline',
			reset: 'Start over',
			running: 'Run {n} …',
			runningFirst: 'Run {n} … (the first run loads the SQL engine and 33 pages)',
			idle: 'Nothing has run yet. Every run starts from the same day: 2026-12-01.',
			idleMore: 'Press “Run the pipeline” again to run it once more on the same day.',
			failedToRun: 'The run could not finish: {error}',
			history: 'The runs so far',
			run_: 'Run',
			load: 'Load',
			ids: 'team ids',
			ok: '✓ ok',
			error: '✗ error',
			duplicate: 'duplicate team_name',
			statementFailed: 'a statement failed',
			partial: 'load stopped half-way',
			newIds: 'new ids',
			noVerdict: 'Run it at least twice to see a verdict.',
			idempotent: 'Idempotent so far: run {run} changed nothing.',
			failed: 'Not idempotent: run {run} failed ({reason}).',
			grew: 'Not idempotent: {table} grew by {by}.',
			newIdsVerdict: 'Counts unchanged, but every team got a new id.',
			changed: 'changed since the run before'
		},
		de: {
			strategy: 'Ladestrategie',
			options: {
				append: 'append',
				replace: 'replace',
				'upsert-append': 'upsert (personnel angehängt)',
				'upsert-changes': 'upsert (personnel nur bei Änderung)'
			},
			run: 'Pipeline ausführen',
			reset: 'Neu starten',
			running: 'Lauf {n} …',
			runningFirst: 'Lauf {n} … (der erste Lauf lädt die SQL-Engine und 33 Seiten)',
			idle: 'Noch nichts ist gelaufen. Jeder Lauf startet vom selben Tag: 2026-12-01.',
			idleMore:
				'Klicke noch einmal auf „Pipeline ausführen“, um sie am selben Tag ein weiteres Mal laufen zu lassen.',
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			history: 'Die bisherigen Läufe',
			run_: 'Lauf',
			load: 'Laden',
			ids: 'team_id-Bereich',
			ok: '✓ ok',
			error: '✗ Fehler',
			duplicate: 'doppelter team_name',
			statementFailed: 'ein Statement ist fehlgeschlagen',
			partial: 'Laden mittendrin gestoppt',
			newIds: 'neue IDs',
			noVerdict: 'Führe die Pipeline mindestens zweimal aus, um ein Urteil zu sehen.',
			idempotent: 'Bisher idempotent: Lauf {run} hat nichts verändert.',
			failed: 'Nicht idempotent: Lauf {run} ist fehlgeschlagen ({reason}).',
			grew: 'Nicht idempotent: {table} ist um {by} gewachsen.',
			newIdsVerdict: 'Die Anzahlen sind gleich, aber jedes Team hat eine neue ID bekommen.',
			changed: 'seit dem Lauf davor verändert'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	const tables: TableName[] = ['teams', 'conferences', 'personnel', 'championships'];

	let strategy = $state<Strategy>('append');
	let history = $state<RunRecord[]>([]);
	let busy = $state(false);
	let error = $state<string | null>(null);

	// All database work goes through one queue, so a reset never overlaps a run.
	let queue: Promise<unknown> = Promise.resolve();
	let generation = 0;
	let context: { dialect: string; ctx: Promise<RunContext> } | null = null;

	function getContext(): Promise<RunContext> {
		const d = dialect.current;
		if (context?.dialect !== d) context = { dialect: d, ctx: browserContext(d, [], 'lessons') };
		return context.ctx;
	}

	function startOver() {
		generation++;
		history = [];
		busy = false;
		error = null;
		queue = queue.then(async () => (await getContext()).db.reset()).catch(() => {});
	}

	// A new strategy or dialect starts over (and so does the first render).
	$effect(() => {
		void strategy;
		void dialect.current;
		startOver();
	});

	function runNext() {
		const gen = generation;
		const n = history.length + 1;
		const current = strategy;
		busy = true;
		error = null;
		queue = queue
			.then(async () => {
				if (gen !== generation) return;
				const record = await runOnce(await getContext(), current, n);
				if (gen === generation) history.push(record);
			})
			.catch((e) => {
				if (gen === generation) error = e instanceof Error ? e.message : String(e);
			})
			.finally(() => {
				if (gen === generation) busy = false;
			});
	}

	const rows = $derived(history.map((rec, i) => ({ rec, d: diff(history[i - 1], rec) })));
	const result = $derived(verdict(history));
	const code = $derived(python({ strategy }));

	const verdictText = $derived.by(() => {
		if (!result) return L.noVerdict;
		switch (result.kind) {
			case 'idempotent':
				return fill(L.idempotent, { run: result.run });
			case 'failed':
				return fill(L.failed, {
					run: result.run,
					reason: result.duplicate ? L.duplicate : L.statementFailed
				});
			case 'grew':
				return fill(L.grew, { table: result.table, by: result.by });
			case 'ids':
				return L.newIdsVerdict;
		}
	});
	const verdictBad = $derived(!!result && result.kind !== 'idempotent');

	const status = $derived(
		error
			? fill(L.failedToRun, { error })
			: busy
				? fill(history.length === 0 ? L.runningFirst : L.running, { n: history.length + 1 })
				: history.length === 0
					? L.idle
					: L.idleMore
	);
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.strategy}
			bind:value={strategy}
			options={(Object.keys(L.options) as Strategy[]).map((value) => ({
				value,
				label: L.options[value]
			}))}
		/>
	</div>

	<div class="player">
		<Button variant="primary" onclick={runNext} disabled={busy}>{L.run}</Button>
		<Button onclick={startOver} disabled={history.length === 0 && !busy && !error}>
			{L.reset}
		</Button>
		<span class="status" aria-live="polite">{status}</span>
	</div>

	<section class="history">
		<h3>{L.history}</h3>
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">{L.run_}</th>
						<th scope="col">{L.load}</th>
						{#each tables as t (t)}
							<th scope="col" class="num">{t}</th>
						{/each}
						<th scope="col" class="num">{L.ids}</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as { rec, d } (rec.run)}
						<tr>
							<th scope="row" class="num">{rec.run}</th>
							<td class:changed={d.status}>
								{#if rec.status === 'ok'}{L.ok}{:else}<strong>{L.error}</strong>
									<span class="why">
										{isDuplicate(rec.error) ? L.duplicate : L.statementFailed}
										{#if rec.codes.includes('partial-load')}· {L.partial}{/if}
									</span>
								{/if}
							</td>
							{#each tables as t (t)}
								<td class="num" class:changed={d.counts[t] !== 0}>
									{rec.counts[t]}
									{#if d.counts[t] !== 0}
										<span class="delta">
											<span class="visually-hidden">{L.changed}:</span>
											{d.counts[t] > 0 ? '+' : ''}{d.counts[t]}
										</span>
									{/if}
								</td>
							{/each}
							<td class="num" class:changed={d.ids}>
								{#if rec.minId === null}–{:else}{rec.minId}–{rec.maxId}{/if}
								{#if d.ids}
									<span class="delta">
										<span class="visually-hidden">{L.changed}:</span>
										↻ {L.newIds}
									</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="verdict" class:bad={verdictBad} aria-live="polite">
			{#if verdictBad}✗{:else if result}✓{/if}
			{verdictText}
		</p>
	</section>
</div>

<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 1rem;
	}
	.controls,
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
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	/* A grid item would grow to the table's width; min-width: 0 lets the wrapper scroll instead. */
	.history {
		min-width: 0;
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
		font-family: var(--mono);
		font-weight: 600;
		color: var(--ink-2);
	}
	.num {
		font-variant-numeric: tabular-nums;
	}
	td.changed {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
	}
	.delta {
		display: inline-block;
		margin-left: 0.3rem;
		font-weight: 600;
		color: var(--ink);
	}
	.why {
		display: block;
		font-size: 0.78rem;
		color: var(--ink-2);
	}
	.verdict {
		margin: 0.75rem 0 0;
		font-weight: 600;
		min-height: 1.5em;
		color: var(--ink);
	}
	.verdict.bad {
		color: var(--critical);
	}
</style>
