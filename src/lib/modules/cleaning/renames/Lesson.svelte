<!--
	The renames lab: the two renamed franchises across the five snapshot days. A mode switch (name as it is /
	mapped to today's name) and a day control decide which rows the teams table has, who coached in each
	run, and which rows no run writes to any more.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import {
		DAYS,
		ROWS,
		UNCHANGED,
		franchises,
		querySql,
		setupSql,
		staleRows,
		teamCount,
		teamRows,
		type Day,
		type Mode
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			mode: 'Key of a team',
			name: 'name as it is',
			mapped: 'mapped to today’s name',
			upTo: 'Runs so far, up to',
			onPage: 'Name on the page',
			rows: 'Rows of the teams table',
			notYet: 'not run yet',
			stale: 'stale: no run has written to it since {day}',
			count: '`teams` has {n} rows: {u} unchanged teams + {k} for these two franchises.',
			afc: 'Keyed by name, the AFC West now has 5 teams, one of them the Oakland Raiders.',
			ok: 'Each franchise has one row with its whole history.',
			staleCount: '{n} rows are stale.',
			prepare:
				'Before each run, daily_rows and team_renames are created again on the scratch database.',
			franchise: { raiders: 'Raiders', washington: 'Washington' },
			coach: 'head coach'
		},
		de: {
			mode: 'Schlüssel eines Teams',
			name: 'Name, wie er ist',
			mapped: 'auf heutigen Namen abgebildet',
			upTo: 'Läufe bisher, bis zum',
			onPage: 'Name auf der Seite',
			rows: 'Zeilen der Tabelle teams',
			notYet: 'noch nicht gelaufen',
			stale: 'veraltet: seit {day} hat kein Lauf mehr hineingeschrieben',
			count: '`teams` hat {n} Zeilen: {u} unveränderte Teams + {k} für diese zwei Franchises.',
			afc: 'Mit dem Namen als Schlüssel hat die AFC West jetzt 5 Teams, darunter die Oakland Raiders.',
			ok: 'Jedes Franchise hat eine Zeile mit seiner ganzen Geschichte.',
			staleCount: '{n} Zeilen sind veraltet.',
			prepare:
				'Vor jedem Lauf werden daily_rows und team_renames auf der Scratch-Datenbank neu angelegt.',
			franchise: { raiders: 'Raiders', washington: 'Washington' },
			coach: 'Head Coach'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let mode = $state<Mode>('name');
	let upTo = $state<Day>(DAYS[0]);

	const rows = $derived(teamRows(mode, upTo));
	const count = $derived(teamCount(mode, upTo));
	const stale = $derived(staleRows(mode, upTo));
	const staleOf = (name: string) => stale.find((t) => t.team_name === name);
	const pageName = (day: Day, f: (typeof franchises)[number]) =>
		ROWS.find((r) => r.day === day && r.franchise === f)?.team_name ?? '';
	const last = DAYS[DAYS.length - 1];

	const code = $derived(python({ mode }));
	const snippet = $derived(querySql(mode));
	async function prepare(target: Runnable) {
		await runSql(target, setupSql(), 'scratch');
	}
	const parts = (s: string) => s.split('`');
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.mode}
			bind:value={mode}
			options={[
				{ value: 'name', label: L.name },
				{ value: 'mapped', label: L.mapped }
			]}
		/>
		<SegmentedControl
			label={L.upTo}
			bind:value={upTo}
			options={DAYS.map((d) => ({ value: d, label: d }))}
		/>
	</div>

	<div class="scroll">
		<table>
			<thead>
				<tr>
					<th scope="col">{L.rows}</th>
					{#each DAYS as d (d)}
						<th scope="col" class:future={d > upTo}>{d}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each franchises as f (f)}
					<tr class="page">
						<th scope="row">{L.onPage}: {L.franchise[f]}</th>
						{#each DAYS as d (d)}
							<td class:future={d > upTo}>{pageName(d, f)}</td>
						{/each}
					</tr>
				{/each}
				{#each rows as t (t.team_name)}
					{@const s = staleOf(t.team_name)}
					<tr class:stale={!!s}>
						<th scope="row">
							<code>{t.team_name}</code>
							{#if s}<span class="why">{fill(L.stale, { day: s.lastSeen })}</span>{/if}
						</th>
						{#each DAYS as d (d)}
							<td class:future={d > upTo} class:hit={!!t.coaches[d]}>
								{#if d > upTo}<span class="visually-hidden">{L.notYet}</span>{:else}{t.coaches[d] ??
										''}{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<p class="count" aria-live="polite">
		{#each parts(fill( L.count, { n: count, u: UNCHANGED, k: rows.length } )) as p, i (i)}{#if i % 2}<code>
					{p}
				</code>{:else}{p}{/if}{/each}
		{#if stale.length}{fill(L.staleCount, { n: stale.length })}{/if}
		{#if mode === 'name' && upTo === last}{L.afc}{:else if mode === 'mapped'}{L.ok}{/if}
	</p>
</div>

<SqlPanel {snippet} db="scratch" {prepare} lines={9} />
<p class="hint">{L.prepare}</p>
<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 1rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1.2rem;
		align-items: center;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		font-size: 0.82rem;
		min-width: 46rem;
		width: 100%;
	}
	th,
	td {
		border: 1px solid var(--border);
		padding: 0.3rem 0.5rem;
		text-align: left;
		vertical-align: top;
	}
	thead th {
		background: var(--surface-2);
		font-variant-numeric: tabular-nums;
	}
	tbody th {
		font-weight: 500;
	}
	.page th,
	.page td {
		color: var(--ink-2);
		background: var(--surface-2);
	}
	/* Days not run yet: secondary text and a dashed edge, no opacity (contrast stays readable). */
	.future {
		color: var(--ink-2);
		font-weight: 400;
		border-bottom-style: dashed;
	}
	td.hit {
		background: color-mix(in srgb, var(--accent) 16%, var(--surface));
		color: var(--ink);
	}
	tr.stale th {
		border-left: 3px solid var(--critical);
	}
	.why {
		display: block;
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.count {
		margin: 0;
		color: var(--ink);
		min-height: 3em;
	}
	.hint {
		margin: 0.2rem 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
</style>
