<!--
	The missing-value lab: the league row of all 32 teams on one day, what the pattern reads from it, and
	what each default (0, NULL, "no row → 0") makes of the rest. The aggregates show what SQL's COUNT,
	SUM and AVG do with it. The SQL panel runs on exactly these values.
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
		LEAGUE_ROWS,
		QUERY,
		aggregate,
		apply,
		setupSql,
		type Day,
		type Policy,
		type Reason
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			day: 'Day',
			policy: 'Default for a count you cannot read',
			zero: '0 (the usual default)',
			null: 'NULL',
			explicit: 'no row → 0, unreadable → NULL',
			team: 'Team',
			row: 'League row on the page',
			why: 'Why',
			value: 'league_championships',
			noRow: 'no row',
			read: 'read',
			'no-row': 'no row',
			unreadable: 'unreadable',
			teams: 'teams (COUNT(*))',
			known: 'known (COUNT)',
			zeros: 'zeros',
			total: 'total (SUM)',
			average: 'average (AVG)',
			tableLabel: 'The 32 teams, their league row and the value that gets stored',
			'2022-zero':
				'A silent zero. The pattern reads none of the 32 rows, so every team gets 0, even the Patriots with six titles. Total and average are 0, and nothing fails.',
			'2022-null':
				'Visible. All 32 values are NULL. COUNT(league_championships) is 0, and SUM and AVG are NULL. You see at once that the extraction read nothing.',
			'2022-explicit':
				'Visible. The rows exist but the pattern cannot read them, so all 32 values are NULL: COUNT is 0, SUM and AVG are NULL. The extraction needs a fix, and the result says so.',
			'2026-zero':
				'Right here: 5 teams have no row and 1 reads 0†, so 6 zeros, total 111, average 3.47. But the default also hid the failure on the other day.',
			'2026-null':
				'The 5 teams with no row became NULL, though they truly won none. The total is still 111, but AVG skips NULLs and divides by the 27 known teams, so the average jumps to 4.11.',
			'2026-explicit':
				'Right: a missing row means 0 here (an assumption about how the page is written), so 6 zeros, total 111, average 3.47. A row it cannot read would still be NULL. This is the only policy that is right on both days.',
			prepare:
				'Before each run, the table league_counts is created again on the scratch database with the values above.'
		},
		de: {
			day: 'Tag',
			policy: 'Standardwert für eine Zahl, die du nicht lesen kannst',
			zero: '0 (der übliche Standard)',
			null: 'NULL',
			explicit: 'keine Zeile → 0, unlesbar → NULL',
			team: 'Team',
			row: 'Liga-Zeile auf der Seite',
			why: 'Warum',
			value: 'league_championships',
			noRow: 'keine Zeile',
			read: 'gelesen',
			'no-row': 'keine Zeile',
			unreadable: 'unlesbar',
			teams: 'Teams (COUNT(*))',
			known: 'bekannt (COUNT)',
			zeros: 'Nullen',
			total: 'Summe (SUM)',
			average: 'Durchschnitt (AVG)',
			tableLabel: 'Die 32 Teams, ihre Liga-Zeile und der Wert, der gespeichert wird',
			'2022-zero':
				'Eine stille Null. Das Muster liest keine der 32 Zeilen, also bekommt jedes Team 0, auch die Patriots mit sechs Titeln. Summe und Durchschnitt sind 0, und nichts schlägt fehl.',
			'2022-null':
				'Sichtbar. Alle 32 Werte sind NULL. COUNT(league_championships) ist 0, SUM und AVG sind NULL. Du siehst sofort, dass die Extraktion nichts gelesen hat.',
			'2022-explicit':
				'Sichtbar. Die Zeilen sind da, aber das Muster kann sie nicht lesen, also sind alle 32 Werte NULL: COUNT ist 0, SUM und AVG sind NULL. Die Extraktion muss repariert werden, und das Ergebnis sagt es.',
			'2026-zero':
				'Hier stimmt es: 5 Teams haben keine Zeile und 1 liest 0†, also 6 Nullen, Summe 111, Durchschnitt 3,47. Aber derselbe Standardwert hat am anderen Tag den Fehler versteckt.',
			'2026-null':
				'Die 5 Teams ohne Zeile wurden NULL, obwohl sie wirklich keinen Titel haben. Die Summe ist weiter 111, aber AVG überspringt NULL und teilt durch die 27 bekannten Teams, der Durchschnitt springt auf 4,11.',
			'2026-explicit':
				'Richtig: Eine fehlende Zeile heißt hier 0 (eine Annahme darüber, wie die Seite geschrieben ist), also 6 Nullen, Summe 111, Durchschnitt 3,47. Eine Zeile, die er nicht lesen kann, bliebe NULL. Nur diese Regel stimmt an beiden Tagen.',
			prepare:
				'Vor jedem Lauf wird die Tabelle league_counts in der Scratch-Datenbank mit den Werten oben neu angelegt.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);

	let day = $state<Day>('2022-09-01');
	let policy = $state<Policy>('zero');

	const values = $derived.by(() => {
		const all = apply(LEAGUE_ROWS[day], policy);
		// The Patriots first, so the silent zero is the first thing you see.
		const i = all.findIndex((v) => v.team === 'New England Patriots');
		return i > 0 ? [all[i], ...all.slice(0, i), ...all.slice(i + 1)] : all;
	});
	const agg = $derived(aggregate(values));
	const sentence = $derived(L[`${day.slice(0, 4)}-${policy}` as keyof typeof L] as string);
	const num = (n: number | null, digits = 0) =>
		n === null
			? null
			: n.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });
	const reasonLabel = (r: Reason) => L[r];

	async function prepare(target: Runnable) {
		await runSql(target, setupSql(apply(LEAGUE_ROWS[day], policy)), 'scratch');
	}

	const code = $derived(python({ policy }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.day}
			bind:value={day}
			options={DAYS.map((d) => ({ value: d, label: d }))}
		/>
		<SegmentedControl
			label={L.policy}
			bind:value={policy}
			options={[
				{ value: 'zero', label: L.zero },
				{ value: 'null', label: L.null },
				{ value: 'explicit', label: L.explicit }
			]}
		/>
	</div>

	<dl class="aggs">
		{#each [['teams', agg.teams], ['known', agg.known], ['zeros', agg.zeros], ['total', agg.total], ['average', agg.average]] as const as [k, v] (k)}
			<div class="agg">
				<dt>{L[k]}</dt>
				<dd>
					{#if v === null}<span class="nullv">NULL</span>{:else}{num(
							v,
							k === 'average' ? 2 : 0
						)}{/if}
				</dd>
			</div>
		{/each}
	</dl>
	<p class="explain" aria-live="polite">{sentence}</p>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="scroll" role="region" aria-label={L.tableLabel} tabindex="0">
		<table>
			<thead>
				<tr>
					<th>{L.team}</th>
					<th>{L.row}</th>
					<th>{L.why}</th>
					<th class="num">{L.value}</th>
				</tr>
			</thead>
			<tbody>
				{#each values as v (v.team)}
					<tr class:hero={v.team === 'New England Patriots'}>
						<td class="team">{v.team}</td>
						<td class="row" title={v.row ?? ''}>
							{#if v.row === null}<span class="muted">{L.noRow}</span>{:else}<span class="clip">
									{v.row}
								</span>{/if}
						</td>
						<td class="reason {v.reason}">{reasonLabel(v.reason)}</td>
						<td class="num">
							{#if v.value === null}<span class="nullv">NULL</span>{:else}{v.value}{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<SqlPanel snippet={QUERY} db="scratch" {prepare} lines={5} />
<p class="hint">{L.prepare}</p>

<PythonPanel {code} {day} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 0.9rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1.2rem;
	}
	.aggs {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr));
		gap: 0.5rem;
	}
	.agg {
		border: 1px solid var(--border);
		background: var(--surface-2);
		border-radius: 6px;
		padding: 0.4rem 0.6rem;
	}
	.agg dt {
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.agg dd {
		margin: 0;
		font-size: 1.2rem;
		font-weight: 600;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	.explain {
		margin: 0;
		min-height: 4.5em;
		color: var(--ink);
	}
	.scroll {
		max-height: 24rem;
		overflow: auto;
		border: 1px solid var(--border);
		border-radius: 6px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.85rem;
	}
	th,
	td {
		text-align: left;
		padding: 0.25rem 0.5rem;
		border-bottom: 1px solid var(--border);
		white-space: nowrap;
	}
	thead th {
		position: sticky;
		top: 0;
		background: var(--surface-2);
		color: var(--ink);
		z-index: 1;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.row {
		max-width: 16rem;
	}
	.clip {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--mono);
		font-size: 0.78rem;
		color: var(--ink);
	}
	.muted {
		color: var(--ink-2);
		font-style: italic;
	}
	.nullv {
		color: var(--ink-2);
		font-style: italic;
		font-weight: 500;
	}
	.reason {
		color: var(--ink-2);
	}
	.reason.unreadable {
		color: var(--ink);
		font-weight: 600;
	}
	.hero td {
		background: color-mix(in srgb, var(--accent) 14%, var(--surface));
		font-weight: 600;
	}
	.hint {
		margin: 0.2rem 0 1rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
</style>
