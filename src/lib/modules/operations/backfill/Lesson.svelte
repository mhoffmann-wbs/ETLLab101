<!--
	The run of 2022-09-01 failed. Pick a plan for dealing with it, run it from empty tables, and compare
	what it leaves in the tables with the runs on time: values in the current tables, the history in
	personnel, the Patriots' coach by insertion order and by date. The Python panel shows the guard that
	keeps an older logical date from overwriting a newer one. Facts are pinned in backfill.test.ts.
-->
<script lang="ts">
	import { browserContext } from '#lib/etl/browser.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import type { Cell, Dialect } from '#lib/sql/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		MISSED,
		PLANS,
		QUERY,
		against,
		planIds,
		runPlan,
		runsOf,
		type Outcome,
		type PlanId,
		type StepKind
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			plan: 'What happens to the failed run',
			plans: {
				onTime: 'it never failed',
				skip: 'skip it',
				late: 'backfill it',
				lateRerun: 'backfill, then rerun the last day',
				rebuild: 'rebuild from scratch'
			} satisfies Record<PlanId, string>,
			about: {
				onTime:
					'All five runs happen on their day. This is what the other plans are compared with.',
				skip: 'The run of {missed} failed and nobody runs it again.',
				late: 'The run of {missed} failed. After the last scheduled run, it is run again for its logical date.',
				lateRerun:
					'As before, then the run of the last day is repeated, so that the newest data is written last.',
				rebuild:
					'The tables are emptied and all five days run again, in the order of their logical dates.'
			} satisfies Record<PlanId, string>,
			steps: 'The runs, in the order they happen',
			kind: {
				scheduled: 'on schedule',
				missed: 'failed',
				backfill: 'backfill',
				rerun: 'rerun',
				reset: 'empty the tables',
				rebuild: 'rebuild'
			} satisfies Record<StepKind, string>,
			run: 'Run this plan',
			running: 'Running step {n} of {of} …',
			truth: 'Running the five days on time, to compare with …',
			idle: 'Nothing has run yet. Every plan starts from empty tables.',
			done: 'Done: {runs} runs.',
			failedToRun: 'The run could not finish: {error}',
			result: 'What the tables hold afterwards',
			col: { what: '', onTime: 'On time', plan: 'This plan' },
			row: {
				runs: 'Runs',
				wrong: 'Values in teams, conferences and championships that differ',
				missing: 'Sets of people missing from the history in personnel',
				rows: 'Rows in personnel',
				repeats: '… of them with the same people as the row before',
				seahawks: 'Seattle Seahawks: league titles',
				city: 'New England Patriots: city',
				coachInserted: 'Patriots’ head coach, row inserted last',
				coachDate: 'Patriots’ head coach, row with the latest date'
			},
			byColumn: 'Differing values per column',
			guard: 'Guard: an older logical date never overwrites a newer one',
			sqlHint:
				'The SQL panel works on the tables the plan you ran left behind. Before a run, they are empty.'
		},
		de: {
			plan: 'Was mit dem fehlgeschlagenen Lauf passiert',
			plans: {
				onTime: 'er schlug nie fehl',
				skip: 'auslassen',
				late: 'nachholen',
				lateRerun: 'nachholen, dann den letzten Tag wiederholen',
				rebuild: 'von vorn neu aufbauen'
			} satisfies Record<PlanId, string>,
			about: {
				onTime:
					'Alle fünf Läufe finden an ihrem Tag statt. Damit werden die anderen Pläne verglichen.',
				skip: 'Der Lauf vom {missed} schlug fehl, und niemand führt ihn erneut aus.',
				late: 'Der Lauf vom {missed} schlug fehl. Nach dem letzten geplanten Lauf wird er für sein logisches Datum nachgeholt.',
				lateRerun:
					'Wie davor, dann wird der Lauf des letzten Tages wiederholt, damit die neuesten Daten zuletzt geschrieben werden.',
				rebuild:
					'Die Tabellen werden geleert, und alle fünf Tage laufen erneut, in der Reihenfolge ihrer logischen Daten.'
			} satisfies Record<PlanId, string>,
			steps: 'Die Läufe, in der Reihenfolge, in der sie stattfinden',
			kind: {
				scheduled: 'nach Plan',
				missed: 'fehlgeschlagen',
				backfill: 'nachgeholt',
				rerun: 'wiederholt',
				reset: 'Tabellen leeren',
				rebuild: 'Neuaufbau'
			} satisfies Record<StepKind, string>,
			run: 'Diesen Plan ausführen',
			running: 'Schritt {n} von {of} läuft …',
			truth: 'Die fünf Tage laufen pünktlich, zum Vergleich …',
			idle: 'Noch nichts ist gelaufen. Jeder Plan beginnt mit leeren Tabellen.',
			done: 'Fertig: {runs} Läufe.',
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			result: 'Was danach in den Tabellen steht',
			col: { what: '', onTime: 'Pünktlich', plan: 'Dieser Plan' },
			row: {
				runs: 'Läufe',
				wrong: 'Werte in teams, conferences und championships, die abweichen',
				missing: 'Personensets, die in der Geschichte in personnel fehlen',
				rows: 'Zeilen in personnel',
				repeats: '… davon mit denselben Personen wie die Zeile davor',
				seahawks: 'Seattle Seahawks: Meistertitel',
				city: 'New England Patriots: Stadt',
				coachInserted: 'Head Coach der Patriots, zuletzt eingefügte Zeile',
				coachDate: 'Head Coach der Patriots, Zeile mit dem neuesten Datum'
			},
			byColumn: 'Abweichende Werte pro Spalte',
			guard: 'Schutz: Ein älteres logisches Datum überschreibt nie ein neueres',
			sqlHint:
				'Das SQL-Panel arbeitet auf den Tabellen, die der zuletzt ausgeführte Plan hinterlassen hat. Vor einem Lauf sind sie leer.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let id = $state<PlanId>('late');
	let busy = $state(false);
	let step = $state(-1);
	let comparing = $state(false);
	let error = $state<string | null>(null);
	let truth = $state<{ dialect: Dialect; outcome: Outcome } | null>(null);
	let result = $state<Outcome | null>(null);
	let guard = $state(false);

	$effect(() => {
		void dialect.current;
		result = null;
		error = null;
		step = -1;
	});

	async function go() {
		busy = true;
		error = null;
		result = null;
		step = -1;
		const plan = id;
		try {
			const ctx = await browserContext(dialect.current, [], 'lessons');
			if (truth?.dialect !== dialect.current) {
				comparing = true;
				truth = { dialect: dialect.current, outcome: await runPlan('onTime', ctx) };
				comparing = false;
			}
			result = await runPlan(plan, ctx, (i) => (step = i));
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
			comparing = false;
		}
	}

	const shown = $derived(result && result.plan === id ? result : null);
	const vs = $derived(shown && truth ? against(truth.outcome, shown) : null);
	const columns = $derived.by(() => {
		if (!vs) return [];
		const by: Record<string, number> = {};
		for (const c of vs.diff.cells) {
			const k = `${c.table}.${c.column}`;
			by[k] = (by[k] ?? 0) + 1;
		}
		return Object.entries(by);
	});

	const status = $derived(
		error
			? fill(L.failedToRun, { error })
			: busy
				? comparing
					? L.truth
					: fill(L.running, { n: step + 1, of: PLANS[id].length })
				: shown
					? fill(L.done, { runs: shown.runs })
					: L.idle
	);

	const show = (v: Cell) => (v === null ? 'NULL' : String(v));
	const rowsFor = (o: Outcome, t: Outcome) => {
		const a = against(t, o);
		return [
			['runs', o.runs],
			['wrong', a.wrong],
			['missing', a.missing],
			['rows', o.personnelRows],
			['repeats', o.repeats],
			['seahawks', show(o.seahawksTitles)],
			['city', show(o.patriotsCity)],
			['coachInserted', show(o.coachLastInserted)],
			['coachDate', show(o.coachLatestDate)]
		] as const;
	};
	const table = $derived(
		shown && truth
			? rowsFor(truth.outcome, truth.outcome).map(([k, v], i) => ({
					key: k,
					onTime: v,
					plan: rowsFor(shown, truth!.outcome)[i][1]
				}))
			: []
	);

	const order = $derived(runsOf(id).map((s) => s.day!));
	const code = $derived(python({ order, guard }));
</script>

<div class="lesson panel">
	<SegmentedControl
		label={L.plan}
		options={planIds.map((p) => ({ value: p, label: L.plans[p] }))}
		bind:value={id}
		disabled={busy}
	/>
	<p class="about">{fill(L.about[id], { missed: MISSED })}</p>

	<section>
		<h3>{L.steps}</h3>
		<ol class="steps">
			{#each PLANS[id] as s, i (i)}
				<li
					class="step {s.kind}"
					class:now={busy && !comparing && step === i}
					aria-current={busy && !comparing && step === i ? 'step' : undefined}
				>
					{#if s.day}<span class="day">{s.day}</span>{/if}
					<span class="kind">
						{#if s.kind === 'missed'}<span class="x" aria-hidden="true">✗</span>{/if}{L.kind[
							s.kind
						]}
					</span>
				</li>
			{/each}
		</ol>
	</section>

	<div class="player">
		<Button variant="primary" onclick={go} disabled={busy}>{L.run}</Button>
		<span class="status" aria-live="polite">{status}</span>
	</div>

	{#if shown && truth}
		<section>
			<h3>{L.result}</h3>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label={L.result} tabindex="0">
				<table>
					<thead>
						<tr>
							<td></td>
							<th scope="col" class="num">{L.col.onTime}</th>
							<th scope="col" class="num">{L.col.plan}</th>
						</tr>
					</thead>
					<tbody>
						{#each table as r (r.key)}
							<tr class:off={String(r.onTime) !== String(r.plan) && r.key !== 'runs'}>
								<th scope="row">{L.row[r.key]}</th>
								<td class="num">{r.onTime}</td>
								<td class="num">{r.plan}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if columns.length}
				<p class="cols">
					<strong>{L.byColumn}:</strong>
					{#each columns as [c, n], i (c)}<code>{c}</code>
						{n}{i < columns.length - 1 ? ', ' : ''}{/each}
				</p>
			{/if}
		</section>
	{/if}
</div>

<label class="check">
	<input type="checkbox" bind:checked={guard} />
	<span>{L.guard}</span>
</label>
<PythonPanel {code} />

<SqlPanel snippet={QUERY} db="lessons" lines={8} />
<p class="hint">{L.sqlHint}</p>

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
	}
	.about {
		margin: 0;
		color: var(--ink);
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	section {
		min-width: 0;
	}
	.steps {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.step {
		display: grid;
		gap: 0.1rem;
		padding: 0.3rem 0.55rem;
		border: 1px solid var(--grid);
		border-radius: 6px;
		background: var(--surface);
		font-size: 0.82rem;
		color: var(--ink);
	}
	.step .day {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.step .kind {
		color: var(--ink-2);
	}
	.step .x {
		margin-right: 0.25em;
	}
	.step.missed {
		border: 2px dashed var(--critical);
	}
	.step.missed .day {
		text-decoration: line-through;
	}
	.step.backfill,
	.step.rerun,
	.step.rebuild {
		border: 2px solid var(--accent);
	}
	.step.reset {
		border-style: dashed;
		align-content: center;
	}
	.step.now {
		background: color-mix(in srgb, var(--accent) 15%, var(--surface));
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
		padding: 0.3rem 0.45rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
	}
	thead th {
		font-weight: 600;
		color: var(--ink-2);
	}
	tbody th {
		font-weight: 400;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	tr.off {
		background: color-mix(in srgb, var(--critical) 8%, var(--surface));
	}
	tr.off td:last-child {
		font-weight: 600;
	}
	.cols {
		margin: 0.5rem 0 0;
		font-size: 0.85rem;
		color: var(--ink);
	}
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		color: var(--ink);
		font-size: 0.9rem;
		margin-top: 1rem;
	}
	.check input {
		accent-color: var(--accent);
	}
	.hint {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
</style>
