<!--
	The glued-text run of 2026-12-01 loads into empty tables or into the run of 2024-09-01, and the range
	check warns, quarantines or stops. A table shows the ten teams whose count the run read wrong: what
	the batch said, what the target holds now and the correct count. Quarantined rows wait in a
	dead-letter list until "Fix and replay" runs the day again with the fixed extractor. The Python panel
	does the same split in pandas. Facts are pinned in quarantine.test.ts.
-->
<script lang="ts">
	import { browserContext } from '#lib/etl/browser.ts';
	import type { TableName } from '#lib/etl/types.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		BEFORE_DAY,
		DAY,
		TEAM,
		actions,
		prepare,
		runDay,
		type Action,
		type Outcome,
		type Start,
		type TeamRow
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			action: 'When the range check fails',
			actions: {
				warn: 'warn',
				quarantine: 'quarantine',
				stop: 'stop'
			} satisfies Record<Action, string>,
			start: 'The tables before the run',
			starts: { empty: 'empty', before: `after ${BEFORE_DAY}` } satisfies Record<Start, string>,
			run: `Run ${DAY}`,
			replay: 'Fix the extractor and replay',
			running: 'Running … (the first run loads the SQL engine and 33 pages)',
			idle: 'Nothing has run yet.',
			failedToRun: 'The run could not finish: {error}',
			ran: '{action}, tables {start}',
			replayed: 'Replayed with the fixed extractor',
			teams: 'The ten teams whose league count the run read wrong',
			col: { team: 'Team', batch: 'Extracted', target: 'In the target', truth: 'Correct' },
			state: {
				wrong: 'wrong',
				missing: 'no row',
				right: 'right',
				stale: 'out of date'
			},
			verdict: {
				wrong: '{n} impossible values are in the target, the Patriots with {v} league titles.',
				missing:
					'{n} teams have no championships row. The target is incomplete, but nothing in it is wrong.',
				stale:
					'{n} teams keep their values from {before}: {right} are still right, {stale} out of date.',
				nothing: 'Nothing was loaded: the tables stay empty.',
				day: 'Nothing of {day} was loaded. Every table still holds {before}.',
				healed: 'All ten counts are right now.'
			},
			held: 'Dead-letter list (quarantine)',
			heldCol: { team: 'Team', column: 'Column', value: 'Value', rule: 'Rule', day: 'Day' },
			heldNone: 'Empty: the run held nothing back.',
			heldDone: 'The replay loaded all ten rows with the fixed extractor, so the list is cleared.',
			counts: 'Rows per table',
			coach: 'The Patriots’ latest head coach',
			pyHint: 'The same split in pandas: change ACTION and run it again.'
		},
		de: {
			action: 'Wenn die Bereichsprüfung fehlschlägt',
			actions: {
				warn: 'warnen',
				quarantine: 'Quarantäne',
				stop: 'stoppen'
			} satisfies Record<Action, string>,
			start: 'Die Tabellen vor dem Lauf',
			starts: { empty: 'leer', before: `nach ${BEFORE_DAY}` } satisfies Record<Start, string>,
			run: `${DAY} ausführen`,
			replay: 'Extraktor reparieren und neu laden',
			running: 'Läuft … (der erste Lauf lädt die SQL-Engine und 33 Seiten)',
			idle: 'Noch nichts ist gelaufen.',
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			ran: '{action}, Tabellen {start}',
			replayed: 'Mit dem reparierten Extraktor neu geladen',
			teams: 'Die zehn Teams, deren League-Zahl der Lauf falsch gelesen hat',
			col: { team: 'Team', batch: 'Extrahiert', target: 'Im Ziel', truth: 'Richtig' },
			state: {
				wrong: 'falsch',
				missing: 'keine Zeile',
				right: 'richtig',
				stale: 'veraltet'
			},
			verdict: {
				wrong: '{n} unmögliche Werte stehen im Ziel, die Patriots mit {v} Meistertiteln.',
				missing:
					'{n} Teams haben keine Zeile in championships. Das Ziel ist unvollständig, aber nichts darin ist falsch.',
				stale:
					'{n} Teams behalten ihre Werte vom {before}: {right} stimmen noch, {stale} ist veraltet.',
				nothing: 'Nichts wurde geladen: Die Tabellen bleiben leer.',
				day: 'Nichts vom {day} wurde geladen. Jede Tabelle enthält noch den {before}.',
				healed: 'Alle zehn Zahlen stimmen jetzt.'
			},
			held: 'Dead-Letter-Liste (Quarantäne)',
			heldCol: { team: 'Team', column: 'Spalte', value: 'Wert', rule: 'Regel', day: 'Tag' },
			heldNone: 'Leer: Der Lauf hat nichts zurückgehalten.',
			heldDone:
				'Die Wiederholung hat alle zehn Zeilen mit dem reparierten Extraktor geladen, die Liste ist geleert.',
			counts: 'Zeilen je Tabelle',
			coach: 'Der letzte Head Coach der Patriots',
			pyHint: 'Dieselbe Aufteilung in pandas: Ändere ACTION und führe es noch einmal aus.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	const tableNames: TableName[] = ['teams', 'conferences', 'personnel', 'championships'];

	let action = $state<Action>('quarantine');
	let start = $state<Start>('before');
	let busy = $state(false);
	let error = $state<string | null>(null);
	let result = $state<{ outcome: Outcome; action: Action; start: Start } | null>(null);
	let replay = $state<Outcome | null>(null);

	// A new dialect means a different database: the old result no longer applies.
	$effect(() => {
		void dialect.current;
		result = null;
		replay = null;
		error = null;
	});

	async function go(kind: 'run' | 'replay') {
		busy = true;
		error = null;
		try {
			const ctx = await browserContext(dialect.current, [], 'lessons');
			if (kind === 'run') {
				await prepare(ctx, start);
				const outcome = await runDay(ctx, action);
				result = { outcome, action, start };
				replay = null;
			} else {
				replay = await runDay(ctx, 'fixed');
			}
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	type State = 'wrong' | 'missing' | 'right' | 'stale';
	const stateOf = (r: TeamRow): State =>
		r.target === null
			? 'missing'
			: r.target === r.batch
				? 'wrong'
				: r.target === r.truth
					? 'right'
					: 'stale';

	/** The ten teams with what the target holds now (after a replay: the replay's values). */
	const rows = $derived.by(() => {
		if (!result) return [];
		const now = replay ? new Map(replay.batch.map((b) => [b.team, b.league])) : null;
		return result.outcome.rows.map((r) => {
			const row = now ? { ...r, target: now.get(r.team) ?? null } : r;
			return { ...row, state: stateOf(row) };
		});
	});
	const shown = $derived(replay ?? result?.outcome ?? null);

	const verdict = $derived.by(() => {
		if (!result) return null;
		if (replay) return { bad: false, text: L.verdict.healed };
		const o = result.outcome;
		const n = (s: State) => rows.filter((r) => r.state === s).length;
		if (!o.loaded)
			return {
				bad: true,
				text:
					result.start === 'empty'
						? L.verdict.nothing
						: fill(L.verdict.day, { day: DAY, before: BEFORE_DAY })
			};
		if (n('wrong') > 0) {
			const v = rows.find((r) => r.team === TEAM)?.target ?? '';
			return { bad: true, text: fill(L.verdict.wrong, { n: n('wrong'), v }) };
		}
		if (n('missing') > 0) return { bad: false, text: fill(L.verdict.missing, { n: n('missing') }) };
		return {
			bad: n('stale') > 0,
			text: fill(L.verdict.stale, {
				n: rows.length,
				before: BEFORE_DAY,
				right: n('right'),
				stale: n('stale')
			})
		};
	});

	const status = $derived(
		error
			? fill(L.failedToRun, { error })
			: busy
				? L.running
				: !result
					? L.idle
					: replay
						? L.replayed
						: fill(L.ran, { action: L.actions[result.action], start: L.starts[result.start] })
	);

	const code = $derived(result ? python({ action, batch: result.outcome.batch }) : null);
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.action}
			options={actions.map((a) => ({ value: a, label: L.actions[a] }))}
			bind:value={action}
			disabled={busy}
		/>
		<SegmentedControl
			label={L.start}
			options={(['empty', 'before'] as const).map((s) => ({ value: s, label: L.starts[s] }))}
			bind:value={start}
			disabled={busy}
		/>
	</div>

	<div class="player">
		<Button variant="primary" onclick={() => go('run')} disabled={busy}>{L.run}</Button>
		<Button onclick={() => go('replay')} disabled={busy || !result || !!replay}>{L.replay}</Button>
		<span class="status" aria-live="polite">{status}</span>
	</div>

	{#if result && shown}
		<section>
			<h3>{L.teams}</h3>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label={L.teams} tabindex="0">
				<table>
					<thead>
						<tr>
							<th scope="col">{L.col.team}</th>
							<th scope="col" class="num">{L.col.batch}</th>
							<th scope="col" class="num">{L.col.target}</th>
							<th scope="col" class="num">{L.col.truth}</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as r (r.team)}
							<tr>
								<th scope="row">{r.team}</th>
								<td class="num glued">{r.batch}</td>
								<td class="num target {r.state}">
									{#if r.target === null}<span class="nullv">–</span>{:else}{r.target}{/if}
									<span class="tag">{L.state[r.state]}</span>
								</td>
								<td class="num">{r.truth}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if verdict}
				<p class="verdict" class:bad={verdict.bad} aria-live="polite">
					<span aria-hidden="true">{verdict.bad ? '✗' : '✓'}</span>
					{verdict.text}
				</p>
			{/if}
		</section>

		<section>
			<h3>{L.held}</h3>
			{#if replay && result.outcome.held.length}
				<p class="muted">{L.heldDone}</p>
			{:else if result.outcome.held.length}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div class="scroll" role="region" aria-label={L.held} tabindex="0">
					<table class="held">
						<thead>
							<tr>
								{#each Object.values(L.heldCol) as c (c)}<th scope="col">{c}</th>{/each}
							</tr>
						</thead>
						<tbody>
							{#each result.outcome.held as h (h.team)}
								<tr>
									<td>{h.team}</td>
									<td><code>{h.column}</code></td>
									<td class="num">{h.value}</td>
									<td><code>{h.rule}</code></td>
									<td>{h.day}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="muted">{L.heldNone}</p>
			{/if}
		</section>

		<div class="facts">
			<div>
				<h4>{L.counts}</h4>
				<dl class="counts">
					{#each tableNames as t (t)}
						<div>
							<dt><code>{t}</code></dt>
							<dd>{shown.counts[t]}</dd>
						</div>
					{/each}
				</dl>
			</div>
			<div>
				<h4>{L.coach}</h4>
				<p class="coach">{shown.coach ?? '–'}</p>
			</div>
		</div>
	{/if}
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
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.8rem 1.5rem;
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
	section,
	.facts > div {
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
		font-weight: 600;
		color: var(--ink-2);
	}
	tbody th {
		font-weight: 400;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.glued {
		color: var(--ink-2);
	}
	.tag {
		display: block;
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--ink-2);
	}
	td.target.wrong {
		background: color-mix(in srgb, var(--critical) 12%, var(--surface));
		box-shadow: inset 3px 0 0 var(--critical);
	}
	td.target.wrong .tag,
	td.target.stale .tag {
		color: var(--critical);
	}
	td.target.stale {
		box-shadow: inset 3px 0 0 var(--critical);
	}
	td.target.missing {
		outline: 1px dashed var(--ink-2);
		outline-offset: -3px;
	}
	td.target.right .tag {
		color: var(--good);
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
	.coach {
		margin: 0;
		color: var(--ink);
		font-weight: 600;
	}
	.muted,
	.hint {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
</style>
