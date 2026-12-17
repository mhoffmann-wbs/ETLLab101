<!--
	Pick a scenario and run the pipeline over the five days from empty tables. Each run adds a row to the
	run log (status, time, requests, warnings, failed statements, rows per table, the league titles), and
	the alerts that are switched on mark the runs they fire on. The SQL panel loads the log into a `runs`
	table and queries it. Facts are pinned in run-log.test.ts.
-->
<script lang="ts">
	import { browserContext } from '#lib/etl/browser.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		DAYS,
		QUERY,
		alertIds,
		alerts,
		runWeek,
		runsSql,
		scenario,
		scenarioIds,
		type AlertId,
		type RunRow,
		type ScenarioId
	} from './example.ts';

	const text = {
		en: {
			scenario: 'The week',
			scenarios: {
				quiet: 'a normal week',
				slow: 'a slow day',
				partial: 'a partial load',
				silentZero: 'the silent zero'
			} satisfies Record<ScenarioId, string>,
			about: {
				quiet: 'The reference pipeline, nothing goes wrong.',
				slow: 'On 2022-09-01 the server answers 503 to the first attempt of every request; the retry gets the page.',
				partial:
					'On 2026-12-01 the database connection drops after 82 statements, and the load has no transaction.',
				silentZero:
					'The extractor reads only “League championships: 6”, so “(6)” counts as 0 until 2024.'
			} satisfies Record<ScenarioId, string>,
			run: 'Run the five days',
			running: 'Running {day} ({n} of 5) …',
			idle: 'Nothing has run yet. The run starts from empty tables.',
			done: 'The week has run: {n} alert(s) fired.',
			failedToRun: 'The run could not finish: {error}',
			log: 'The run log',
			col: {
				day: 'Day',
				status: 'Status',
				seconds: 'Seconds',
				requests: 'Requests',
				warnings: 'Warnings',
				failed: 'Failed statements',
				teams: 'teams',
				personnel: 'personnel',
				championships: 'championships',
				titles: 'League titles',
				alerts: 'Alerts'
			},
			alertsOn: 'Alerts that are switched on',
			alert: {
				failed: 'failed',
				slow: 'slow',
				shrank: 'shrank',
				titlesDropped: 'titles dropped',
				zeroTitles: 'no titles'
			} satisfies Record<AlertId, string>,
			alertAbout: {
				failed: 'the run has an error or a statement that failed',
				slow: 'it took more than 1.5 times the average of the runs before',
				shrank: 'a table has fewer rows than after the run before',
				titlesDropped: 'the league titles add up to less than after the run before',
				zeroTitles: 'the league titles add up to 0'
			} satisfies Record<AlertId, string>,
			none: '–',
			sqlHint:
				'The SQL panel loads the log of the last week you ran into a table runs (in the same database as the pipeline’s tables).'
		},
		de: {
			scenario: 'Die Woche',
			scenarios: {
				quiet: 'eine normale Woche',
				slow: 'ein langsamer Tag',
				partial: 'ein halber Load',
				silentZero: 'die stille Null'
			} satisfies Record<ScenarioId, string>,
			about: {
				quiet: 'Die Referenz-Pipeline, nichts geht schief.',
				slow: 'Am 2022-09-01 antwortet der Server auf den ersten Versuch jeder Anfrage mit 503; die Wiederholung bekommt die Seite.',
				partial:
					'Am 2026-12-01 bricht die Datenbankverbindung nach 82 Statements ab, und der Load hat keine Transaktion.',
				silentZero:
					'Der Extraktor liest nur „League championships: 6“, also zählt „(6)“ bis 2024 als 0.'
			} satisfies Record<ScenarioId, string>,
			run: 'Die fünf Tage ausführen',
			running: '{day} läuft ({n} von 5) …',
			idle: 'Noch nichts ist gelaufen. Der Lauf beginnt mit leeren Tabellen.',
			done: 'Die Woche ist gelaufen: {n} Alarm(e) ausgelöst.',
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			log: 'Das Lauf-Log',
			col: {
				day: 'Tag',
				status: 'Status',
				seconds: 'Sekunden',
				requests: 'Anfragen',
				warnings: 'Warnungen',
				failed: 'Fehlgeschl. Statements',
				teams: 'teams',
				personnel: 'personnel',
				championships: 'championships',
				titles: 'Meistertitel',
				alerts: 'Alarme'
			},
			alertsOn: 'Eingeschaltete Alarme',
			alert: {
				failed: 'fehlgeschlagen',
				slow: 'langsam',
				shrank: 'geschrumpft',
				titlesDropped: 'Titel gesunken',
				zeroTitles: 'keine Titel'
			} satisfies Record<AlertId, string>,
			alertAbout: {
				failed: 'der Lauf hat einen Fehler oder ein fehlgeschlagenes Statement',
				slow: 'er dauerte mehr als das 1,5-Fache des Mittels der Läufe davor',
				shrank: 'eine Tabelle hat weniger Zeilen als nach dem Lauf davor',
				titlesDropped: 'die Meistertitel ergeben zusammen weniger als nach dem Lauf davor',
				zeroTitles: 'die Meistertitel ergeben zusammen 0'
			} satisfies Record<AlertId, string>,
			none: '–',
			sqlHint:
				'Das SQL-Panel lädt das Log der zuletzt ausgeführten Woche in eine Tabelle runs (in derselben Datenbank wie die Tabellen der Pipeline).'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let id = $state<ScenarioId>('quiet');
	let enabled = $state<AlertId[]>([...alertIds]);
	let busy = $state(false);
	let error = $state<string | null>(null);
	let rows = $state<RunRow[]>([]);
	let ranWith = $state<ScenarioId | null>(null);

	$effect(() => {
		void dialect.current;
		rows = [];
		ranWith = null;
		error = null;
	});

	async function go() {
		busy = true;
		error = null;
		rows = [];
		ranWith = null;
		const run = id;
		try {
			const ctx = await browserContext(dialect.current, scenario(run).events, 'lessons');
			await runWeek(run, ctx, (r) => (rows = [...rows, r]));
			ranWith = run;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	const fired = $derived(rows.map((_, i) => alerts(rows, i).filter((a) => enabled.includes(a))));
	const status = $derived(
		error
			? fill(L.failedToRun, { error })
			: busy
				? fill(L.running, { day: DAYS[rows.length] ?? '', n: rows.length + 1 })
				: ranWith
					? fill(L.done, { n: fired.flat().length })
					: L.idle
	);

	async function prepareSql(target: Runnable) {
		if (!ranWith) return;
		const d = target === 'sqlite' ? 'sqlite' : dialect.current;
		await runSql(target, runsSql(rows, d), 'lessons');
	}
</script>

<div class="lesson panel">
	<SegmentedControl
		label={L.scenario}
		options={scenarioIds.map((s) => ({ value: s, label: L.scenarios[s] }))}
		bind:value={id}
		disabled={busy}
	/>
	<p class="about">{L.about[id]}</p>
	<div class="player">
		<Button variant="primary" onclick={go} disabled={busy}>{L.run}</Button>
		<span class="status" aria-live="polite">{status}</span>
	</div>

	<fieldset class="alerts">
		<legend>{L.alertsOn}</legend>
		{#each alertIds as a (a)}
			<label class="check">
				<input type="checkbox" value={a} bind:group={enabled} />
				<span><strong>{L.alert[a]}</strong>: {L.alertAbout[a]}</span>
			</label>
		{/each}
	</fieldset>

	{#if rows.length}
		<section>
			<h3>{L.log}</h3>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label={L.log} tabindex="0">
				<table>
					<thead>
						<tr>
							<th scope="col">{L.col.day}</th>
							<th scope="col">{L.col.status}</th>
							<th scope="col">{L.col.alerts}</th>
							<th scope="col" class="num">{L.col.seconds}</th>
							<th scope="col" class="num">{L.col.requests}</th>
							<th scope="col" class="num">{L.col.warnings}</th>
							<th scope="col" class="num">{L.col.failed}</th>
							<th scope="col" class="num"><code>{L.col.teams}</code></th>
							<th scope="col" class="num"><code>{L.col.personnel}</code></th>
							<th scope="col" class="num"><code>{L.col.championships}</code></th>
							<th scope="col" class="num">{L.col.titles}</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as r, i (r.day)}
							<tr class:alerted={fired[i]?.length}>
								<th scope="row">{r.day}</th>
								<td><span class="st {r.status}">{r.status}</span></td>
								<td>
									{#if fired[i]?.length}
										<ul class="badges">
											{#each fired[i] as a (a)}<li>{L.alert[a]}</li>{/each}
										</ul>
									{:else}
										<span class="muted">{L.none}</span>
									{/if}
								</td>
								<td class="num">{r.seconds.toFixed(1)}</td>
								<td class="num">{r.requests}</td>
								<td class="num">{r.warnings}</td>
								<td class="num">{r.statements_failed}</td>
								<td class="num">{r.teams}</td>
								<td class="num">{r.personnel}</td>
								<td class="num">{r.championships}</td>
								<td class="num">{r.league_titles ?? 'NULL'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</div>

<SqlPanel snippet={QUERY} db="lessons" prepare={prepareSql} lines={12} />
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
	.alerts {
		border: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.3rem;
	}
	.alerts legend {
		font-weight: 600;
		color: var(--ink);
		padding: 0;
		margin-bottom: 0.3rem;
	}
	.check {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
		color: var(--ink);
		font-size: 0.9rem;
	}
	.check input {
		accent-color: var(--accent);
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	section {
		min-width: 0;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		font-size: 0.83rem;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		padding: 0.3rem 0.45rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
		vertical-align: top;
	}
	thead th {
		font-weight: 600;
		color: var(--ink-2);
		vertical-align: bottom;
	}
	tbody th {
		font-weight: 400;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	tr.alerted {
		background: color-mix(in srgb, var(--critical) 8%, var(--surface));
	}
	.st {
		display: inline-block;
		padding: 0 0.4rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
		border: 1px solid var(--ink-2);
	}
	.st.warn {
		border-style: dashed;
	}
	.st.error {
		border: 2px solid var(--critical);
		color: var(--critical);
	}
	.badges {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}
	.badges li {
		padding: 0 0.4rem;
		border-radius: 4px;
		border: 2px solid var(--critical);
		font-size: 0.75rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.muted {
		color: var(--ink-2);
	}
	.hint {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
</style>
