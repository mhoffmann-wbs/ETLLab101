<!--
	Pick a pipeline (the reference, keyed by name, names not cleaned) and run it over the five days from
	empty tables. After each day three counts are reconciled with the number of teams in the source: the
	team pages that arrived, the teams in the target and the championships rows. Pick a day to see which
	keys are only in the target or only in the source. The SQL panel runs the same reconciliation on the
	tables the last day left; the Python panel does it with an outer merge. Facts are pinned in
	reconciliation.test.ts.
-->
<script lang="ts">
	import { browserContext } from '#lib/etl/browser.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		DAYS,
		QUERY,
		checks,
		pipelineIds,
		runDays,
		sourceSql,
		type DayRecon,
		type PipelineId
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			pipeline: 'The pipeline',
			pipelines: {
				reference: 'reference',
				byName: 'keyed by team name',
				noClean: 'names not cleaned'
			} satisfies Record<PipelineId, string>,
			run: 'Run the five days',
			running: 'Running {day} ({n} of 5) … (the first run loads the SQL engine and 33 pages a day)',
			idle: 'Nothing has run yet. The run starts from empty tables.',
			done: 'Ran {pipeline} over the five days.',
			failedToRun: 'The run could not finish: {error}',
			table: 'After each day: three counts against the source',
			col: {
				day: 'Day',
				source: 'Teams in the source',
				pages: 'Team pages that arrived',
				teams: 'Teams in the target',
				championships: 'Rows in championships',
				ok: 'Balanced'
			},
			mismatch: 'does not match the source',
			yes: 'yes',
			no: 'no',
			pickDay: 'Compare the keys on',
			keys: 'Team names on {day}',
			onlyTarget: 'Only in the target',
			onlySource: 'Only in the source',
			none: 'none',
			sqlHint:
				'The SQL panel works on the tables as the last day ({day}) left them; source_teams holds the {n} teams of that day’s source. Run the five days first.',
			pyHint: 'The same comparison of keys in pandas, for the day you picked.'
		},
		de: {
			pipeline: 'Die Pipeline',
			pipelines: {
				reference: 'Referenz',
				byName: 'Schlüssel: Teamname',
				noClean: 'Namen nicht bereinigt'
			} satisfies Record<PipelineId, string>,
			run: 'Die fünf Tage ausführen',
			running:
				'{day} läuft ({n} von 5) … (der erste Lauf lädt die SQL-Engine und 33 Seiten pro Tag)',
			idle: 'Noch nichts ist gelaufen. Der Lauf beginnt mit leeren Tabellen.',
			done: '{pipeline} über die fünf Tage ausgeführt.',
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			table: 'Nach jedem Tag: drei Zählungen gegen die Quelle',
			col: {
				day: 'Tag',
				source: 'Teams in der Quelle',
				pages: 'Angekommene Teamseiten',
				teams: 'Teams im Ziel',
				championships: 'Zeilen in championships',
				ok: 'Stimmig'
			},
			mismatch: 'passt nicht zur Quelle',
			yes: 'ja',
			no: 'nein',
			pickDay: 'Schlüssel vergleichen am',
			keys: 'Teamnamen am {day}',
			onlyTarget: 'Nur im Ziel',
			onlySource: 'Nur in der Quelle',
			none: 'keine',
			sqlHint:
				'Das SQL-Panel arbeitet auf den Tabellen, wie der letzte Tag ({day}) sie hinterlassen hat; source_teams enthält die {n} Teams der Quelle dieses Tages. Führe zuerst die fünf Tage aus.',
			pyHint: 'Derselbe Vergleich der Schlüssel in pandas, für den gewählten Tag.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let pipeline = $state<PipelineId>('byName');
	let busy = $state(false);
	let error = $state<string | null>(null);
	let days = $state<DayRecon[]>([]);
	let ranWith = $state<PipelineId | null>(null);
	let picked = $state<string>(DAYS[1]);

	// A new dialect means a different database: the old result no longer applies.
	$effect(() => {
		void dialect.current;
		days = [];
		ranWith = null;
		error = null;
	});

	async function go() {
		busy = true;
		error = null;
		days = [];
		ranWith = null;
		try {
			const ctx = await browserContext(dialect.current, [], 'lessons');
			await runDays(pipeline, ctx, (r) => (days = [...days, r]));
			ranWith = pipeline;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			busy = false;
		}
	}

	const rows = $derived(days.map((d) => ({ d, c: checks(d) })));
	const current = $derived(days.find((d) => d.day === picked) ?? null);
	const last = $derived(ranWith ? days.at(-1) : undefined);

	const status = $derived(
		error
			? fill(L.failedToRun, { error })
			: busy
				? fill(L.running, { day: DAYS[days.length] ?? '', n: days.length + 1 })
				: ranWith
					? fill(L.done, { pipeline: L.pipelines[ranWith] })
					: L.idle
	);

	async function prepareSql(target: Runnable) {
		if (!last) return;
		const d = target === 'sqlite' ? 'sqlite' : dialect.current;
		await runSql(target, sourceSql(last.source, d), 'lessons');
	}

	const code = $derived(
		current
			? python({ day: current.day, source: current.source, target: current.targetNames })
			: null
	);
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.pipeline}
			options={pipelineIds.map((p) => ({ value: p, label: L.pipelines[p] }))}
			bind:value={pipeline}
			disabled={busy}
		/>
	</div>
	<div class="player">
		<Button variant="primary" onclick={go} disabled={busy}>{L.run}</Button>
		<span class="status" aria-live="polite">{status}</span>
	</div>

	{#if days.length}
		<section>
			<h3>{L.table}</h3>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label={L.table} tabindex="0">
				<table>
					<thead>
						<tr>
							<th scope="col">{L.col.day}</th>
							<th scope="col" class="num">{L.col.source}</th>
							<th scope="col" class="num">{L.col.pages}</th>
							<th scope="col" class="num">{L.col.teams}</th>
							<th scope="col" class="num">{L.col.championships}</th>
							<th scope="col">{L.col.ok}</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as { d, c } (d.day)}
							{@const ok = c.pages && c.teams && c.championships}
							<tr class:current={d.day === picked}>
								<th scope="row">{d.day}</th>
								<td class="num">{d.source.length}</td>
								{#each [['pages', d.fetched], ['teams', d.target.teams], ['championships', d.target.championships]] as const as [k, v] (k)}
									<td class="num" class:off={!c[k]}>
										{v}
										{#if !c[k]}<span class="visually-hidden">({L.mismatch})</span>{/if}
									</td>
								{/each}
								<td class="ok" class:bad={!ok}>
									<span aria-hidden="true">{ok ? '✓' : '✗'}</span>
									{ok ? L.yes : L.no}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section>
			<SegmentedControl
				label={L.pickDay}
				options={days.map((d) => ({ value: d.day, label: d.day }))}
				bind:value={picked}
			/>
			{#if current}
				<h3 class="keys">{fill(L.keys, { day: current.day })}</h3>
				<div class="diff">
					<div>
						<h4>{L.onlyTarget} ({current.extra.length})</h4>
						{#if current.extra.length}
							<ul class="chips">
								{#each current.extra as n (n)}<li class="extra">{n}</li>{/each}
							</ul>
						{:else}
							<p class="muted">{L.none}</p>
						{/if}
					</div>
					<div>
						<h4>{L.onlySource} ({current.missing.length})</h4>
						{#if current.missing.length}
							<ul class="chips">
								{#each current.missing as n (n)}<li class="missing">{n}</li>{/each}
							</ul>
						{:else}
							<p class="muted">{L.none}</p>
						{/if}
					</div>
				</div>
			{/if}
		</section>
	{/if}
</div>

<SqlPanel snippet={QUERY} db="lessons" prepare={prepareSql} lines={12} />
<p class="hint">{fill(L.sqlHint, { day: DAYS[4], n: last?.source.length ?? 32 })}</p>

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
	h3.keys {
		margin-top: 0.8rem;
	}
	section {
		min-width: 0;
	}
	.scroll {
		overflow-x: auto;
		position: relative;
	}
	table {
		border-collapse: collapse;
		font-size: 0.85rem;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		padding: 0.35rem 0.5rem;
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
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	tr.current th {
		box-shadow: inset 3px 0 0 var(--accent);
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	td.off {
		color: var(--critical);
		font-weight: 600;
		background: color-mix(in srgb, var(--critical) 10%, var(--surface));
	}
	td.ok {
		white-space: nowrap;
	}
	td.ok.bad {
		color: var(--critical);
		font-weight: 600;
	}
	.diff {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.8rem;
	}
	@media (min-width: 640px) {
		.diff {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
	.chips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.chips li {
		padding: 0.05rem 0.45rem;
		border-radius: 4px;
		font-size: 0.85rem;
		color: var(--ink);
	}
	.chips .extra {
		border: 2px solid var(--critical);
	}
	.chips .missing {
		border: 2px dashed var(--critical);
	}
	.muted,
	.hint {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
</style>
