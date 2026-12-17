<!--
	Six runs of the real pipeline (the Explorer's reference with one setting changed), stopped before
	the load. Pick one: five checks run on the rows it would load, each card says what failed and how
	many rows it looked at, and a matrix collects the results of every run tried so far. The Python
	panel runs the same checks in pandas on the same rows. Facts are pinned in rules.test.ts.
-->
<script lang="ts">
	import { browserContext } from '#lib/etl/browser.ts';
	import type { RunContext } from '#lib/etl/pipeline.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		RULE_KIND,
		SCENARIOS,
		checkAll,
		ruleIds,
		rowsFor,
		scenarioIds,
		type RuleId,
		type RuleResult,
		type ScenarioId
	} from './example.ts';
	import { python, rowsOf, type Row } from './python.ts';

	const text = {
		en: {
			pick: 'The run to check',
			scenario: {
				clean: 'No bug',
				caption: 'Teams table found by its caption',
				markup: 'Infobox found by its CSS class',
				names: 'Conference names left long',
				glued: 'Championship text glued together',
				silentZero: '“League championships (6)” read as 0'
			} satisfies Record<ScenarioId, string>,
			running: 'Running the pipeline on {day} … (the first run loads the SQL engine and 33 pages)',
			ready: '{day}: {rows} rows reach the checks.',
			failedToRun: 'The run could not finish: {error}',
			checks: 'Five checks on the rows before the load',
			rule: {
				count: 'Row count',
				notNull: 'Not null',
				allowed: 'Allowed values',
				range: 'Range',
				aggregate: 'Aggregate'
			} satisfies Record<RuleId, string>,
			kind: { row: 'row check', table: 'table check' },
			pass: 'pass',
			fail: 'FAIL',
			rowsFail: '{n} of {of} rows fail',
			noRows: '0 rows checked: it passes because there is nothing to check',
			measure: { count: '{n} rows', aggregate: 'sum {n}' } as Record<string, string>,
			more: '… and {n} more',
			matrix: 'What each run has shown so far',
			bug: 'Run',
			notYet: 'not run yet',
			pyHint: 'The same five checks in pandas, on the rows of the run you picked.'
		},
		de: {
			pick: 'Der Lauf, der geprüft wird',
			scenario: {
				clean: 'Kein Fehler',
				caption: 'Teamtabelle über ihre Beschriftung gefunden',
				markup: 'Infobox über ihre CSS-Klasse gefunden',
				names: 'Conference-Namen bleiben lang',
				glued: 'Meisterschaftstext zusammengeklebt',
				silentZero: '„League championships (6)“ als 0 gelesen'
			} satisfies Record<ScenarioId, string>,
			running:
				'Die Pipeline läuft für den {day} … (der erste Lauf lädt die SQL-Engine und 33 Seiten)',
			ready: '{day}: {rows} Zeilen kommen bei den Prüfungen an.',
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			checks: 'Fünf Prüfungen auf den Zeilen vor dem Load',
			rule: {
				count: 'Zeilenzahl',
				notNull: 'Nicht NULL',
				allowed: 'Erlaubte Werte',
				range: 'Wertebereich',
				aggregate: 'Aggregat'
			} satisfies Record<RuleId, string>,
			kind: { row: 'Zeilenprüfung', table: 'Tabellenprüfung' },
			pass: 'ok',
			fail: 'FEHLER',
			rowsFail: '{n} von {of} Zeilen scheitern',
			noRows: '0 Zeilen geprüft: Sie besteht, weil es nichts zu prüfen gibt',
			measure: { count: '{n} Zeilen', aggregate: 'Summe {n}' } as Record<string, string>,
			more: '… und {n} weitere',
			matrix: 'Was jeder Lauf bisher gezeigt hat',
			bug: 'Lauf',
			notYet: 'noch nicht gelaufen',
			pyHint: 'Dieselben fünf Prüfungen in pandas, auf den Zeilen des gewählten Laufs.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	/** What each check tests, as the condition a good row (or batch) meets. */
	const CONDITION: Record<RuleId, string> = {
		count: 'COUNT(*) = 32',
		notNull: 'head_coach IS NOT NULL',
		allowed: "conference IN ('AFC', 'NFC')",
		range: 'league_championships BETWEEN 0 AND 50',
		aggregate: 'SUM(league_championships) > 0'
	};

	let scenario = $state<ScenarioId>('clean');
	let busy = $state(false);
	let error = $state<string | null>(null);
	let results = $state<Partial<Record<ScenarioId, { checks: RuleResult[]; rows: Row[] }>>>({});

	let ctx: Promise<RunContext> | null = null;
	function context() {
		// The rows do not depend on the dialect; SQLite is the lighter engine. Reset once, so the
		// schema the run counts its rows in is there whatever another lesson left behind.
		ctx ??= browserContext('sqlite', [], 'lessons').then(async (c) => {
			await c.db.reset();
			return c;
		});
		return ctx;
	}

	async function run(id: ScenarioId) {
		if (results[id]) return;
		busy = true;
		error = null;
		try {
			const tables = await rowsFor(id, await context());
			results[id] = { checks: checkAll(tables), rows: rowsOf(tables) };
		} catch (e) {
			ctx = null;
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		void run(scenario);
	});

	const current = $derived(results[scenario]);
	const day = $derived(SCENARIOS[scenario].day);

	const status = $derived(
		error
			? fill(L.failedToRun, { error })
			: busy || !current
				? fill(L.running, { day })
				: fill(L.ready, { day, rows: current.rows.length })
	);

	function detail(r: RuleResult): string {
		if (RULE_KIND[r.rule] === 'table') return fill(L.measure[r.rule], { n: r.measure ?? 0 });
		if (r.checked === 0) return L.noRows;
		return fill(L.rowsFail, { n: r.failures.length, of: r.checked });
	}

	const code = $derived(current ? python({ rows: current.rows, day }) : null);
</script>

<div class="lesson panel">
	<fieldset class="pick">
		<legend>{L.pick}</legend>
		{#each scenarioIds as id (id)}
			<label class="opt">
				<input type="radio" name="rules-scenario" value={id} bind:group={scenario} />
				<span>{L.scenario[id]}</span>
				<span class="day">{SCENARIOS[id].day}</span>
			</label>
		{/each}
	</fieldset>

	<p class="status" aria-live="polite">{status}</p>

	{#if current}
		<section aria-label={L.checks}>
			<h3>{L.checks}</h3>
			<ul class="cards">
				{#each current.checks as r (r.rule)}
					{@const failed = r.failures.length > 0}
					{@const vacuous = RULE_KIND[r.rule] === 'row' && r.checked === 0}
					<li class="card" class:failed class:vacuous>
						<div class="head">
							<strong>{L.rule[r.rule]}</strong>
							<span class="kind">{L.kind[RULE_KIND[r.rule]]}</span>
						</div>
						<code class="cond">{CONDITION[r.rule]}</code>
						<p class="verdict">
							<span class="mark" aria-hidden="true">{failed ? '✗' : '✓'}</span>
							<strong>{failed ? L.fail : L.pass}</strong>
							<span class="detail">{detail(r)}</span>
						</p>
						{#if failed && RULE_KIND[r.rule] === 'row'}
							<ul class="fails">
								{#each r.failures.slice(0, 3) as f, i (i)}
									<li>
										{f.team}: {#if f.value === null}<span class="nullv">NULL</span>{:else}<code>
												{f.value}
											</code>{/if}
									</li>
								{/each}
								{#if r.failures.length > 3}
									<li class="muted">{fill(L.more, { n: r.failures.length - 3 })}</li>
								{/if}
							</ul>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<section aria-label={L.matrix}>
		<h3>{L.matrix}</h3>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="scroll" role="region" aria-label={L.matrix} tabindex="0">
			<table>
				<thead>
					<tr>
						<th scope="col">{L.bug}</th>
						{#each ruleIds as r (r)}<th scope="col">{L.rule[r]}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each scenarioIds as id (id)}
						{@const res = results[id]}
						<tr class:current={id === scenario}>
							<th scope="row">{L.scenario[id]} <span class="day">{SCENARIOS[id].day}</span></th>
							{#each ruleIds as r, i (r)}
								{#if res}
									{@const failed = res.checks[i].failures.length > 0}
									<td class:failed>
										<span aria-hidden="true">{failed ? '✗' : '✓'}</span>
										<span class="visually-hidden">{failed ? L.fail : L.pass}</span>
									</td>
								{:else}
									<td class="untried">
										<span aria-hidden="true">·</span><span class="visually-hidden">{L.notYet}</span>
									</td>
								{/if}
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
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
	.pick {
		border: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.35rem;
	}
	.pick legend {
		font-weight: 600;
		color: var(--ink);
		margin-bottom: 0.4rem;
		padding: 0;
	}
	.opt {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.5rem;
		color: var(--ink);
		cursor: pointer;
	}
	.opt input {
		accent-color: var(--accent);
	}
	.day {
		color: var(--ink-2);
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.status {
		margin: 0;
		color: var(--ink-2);
		font-size: 0.9rem;
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	section {
		min-width: 0;
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
		gap: 0.6rem;
	}
	.card {
		border: 1px solid var(--grid);
		border-left: 4px solid var(--good);
		border-radius: 6px;
		padding: 0.6rem 0.7rem;
		display: grid;
		gap: 0.35rem;
		align-content: start;
		color: var(--ink);
		min-width: 0;
	}
	.card.failed {
		border-left-color: var(--critical);
		background: color-mix(in srgb, var(--critical) 7%, var(--surface));
	}
	.card.vacuous {
		border-left-style: dashed;
		border-left-color: var(--ink-2);
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.kind {
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.cond {
		font-size: 0.8rem;
		overflow-wrap: anywhere;
	}
	.verdict {
		margin: 0;
		font-size: 0.88rem;
	}
	.card.failed .verdict strong,
	.card.failed .mark {
		color: var(--critical);
	}
	.detail {
		display: block;
		color: var(--ink-2);
	}
	.fails {
		margin: 0;
		padding-left: 1rem;
		font-size: 0.82rem;
	}
	.nullv {
		font-family: var(--mono);
		color: var(--ink-2);
	}
	.muted {
		color: var(--ink-2);
	}
	.scroll {
		overflow-x: auto;
		/* the visually hidden labels in the cells are absolute: keep them inside the scroll box */
		position: relative;
	}
	table {
		border-collapse: collapse;
		font-size: 0.85rem;
		width: 100%;
	}
	th,
	td {
		padding: 0.3rem 0.5rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
		text-align: left;
	}
	thead th {
		color: var(--ink-2);
		font-weight: 600;
	}
	td {
		text-align: center;
		font-weight: 600;
	}
	td.failed {
		color: var(--critical);
		background: color-mix(in srgb, var(--critical) 10%, var(--surface));
	}
	td.untried {
		color: var(--ink-2);
	}
	tr.current th {
		box-shadow: inset 3px 0 0 var(--accent);
	}
	tbody th {
		font-weight: 400;
	}
	.hint {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
</style>
