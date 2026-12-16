<!--
	The keys lab: one team over the five snapshot days. Columns are the candidate keys, natural ones from
	the source and surrogate ones the database gave under three load settings. Cells that differ from the
	day before are tinted; the footer counts distinct values and gives a verdict per column. The day
	control drives the Python panel (the pageids under that day's names).
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		DAYS,
		KEYS,
		changedOn,
		columns,
		distinct,
		teams,
		value,
		type Column,
		type Day,
		type Team
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			tableLabel: 'Candidate keys per day',
			team: 'Team',
			teams: { washington: 'Washington', raiders: 'Raiders', patriots: 'Patriots' },
			day: 'Day for the Python panel',
			natural: 'from the source (natural)',
			surrogate: 'from the database (surrogate) `team_id` under …',
			cols: {
				team_name: 'team_name',
				url: 'page URL',
				pageid: 'pageid',
				replace: 'replace',
				upsertName: 'upsert by name',
				upsertFranchise: 'upsert by franchise'
			},
			dayCol: 'day',
			distinct: 'distinct values',
			verdict: 'verdict',
			stable: 'stable',
			renames: 'changes with renames',
			everyRun: 'changes every run',
			summary:
				'{team}: of the six candidate keys, {n} stay the same on all five days, {m} change when the team is renamed, {r} change with every run.'
		},
		de: {
			tableLabel: 'Schlüsselkandidaten pro Tag',
			team: 'Team',
			teams: { washington: 'Washington', raiders: 'Raiders', patriots: 'Patriots' },
			day: 'Tag für das Python-Panel',
			natural: 'aus der Quelle (natürlich)',
			surrogate: 'aus der Datenbank (Ersatzschlüssel) `team_id` bei …',
			cols: {
				team_name: 'team_name',
				url: 'Seiten-URL',
				pageid: 'pageid',
				replace: 'Replace',
				upsertName: 'Upsert nach Name',
				upsertFranchise: 'Upsert nach Franchise'
			},
			dayCol: 'Tag',
			distinct: 'verschiedene Werte',
			verdict: 'Urteil',
			stable: 'stabil',
			renames: 'ändert sich mit Umbenennungen',
			everyRun: 'ändert sich bei jedem Lauf',
			summary:
				'{team}: Von den sechs Kandidaten bleiben {n} an allen fünf Tagen gleich, {m} ändern sich bei einer Umbenennung, {r} bei jedem Lauf.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));
	const parts = (s: string) => s.split('`');

	let team = $state<Team>('washington');
	let day = $state<Day>(DAYS[0]);

	const rows = $derived(KEYS[team]);
	const changed = (c: Column, d: Day) => changedOn(team, c).includes(d);
	const verdict = (c: Column): 'stable' | 'renames' | 'everyRun' => {
		const n = distinct(team, c);
		return n === 1 ? 'stable' : n === DAYS.length ? 'everyRun' : 'renames';
	};
	const verdicts = $derived(columns.map(verdict));
	const count = (v: string) => verdicts.filter((x) => x === v).length;
	const code = $derived(python({ day }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.team}
			bind:value={team}
			options={teams.map((t) => ({ value: t, label: L.teams[t] }))}
		/>
		<SegmentedControl
			label={L.day}
			bind:value={day}
			options={DAYS.map((d) => ({ value: d, label: d }))}
		/>
	</div>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="scroll" role="region" aria-label={L.tableLabel} tabindex="0">
		<table>
			<thead>
				<tr>
					<td rowspan="2" class="corner"></td>
					<th scope="colgroup" colspan="3" class="grp nat">{L.natural}</th>
					<th scope="colgroup" colspan="3" class="grp sur">
						{#each parts(L.surrogate) as p, i (i)}{#if i % 2}<code>{p}</code>{:else}{p}{/if}{/each}
					</th>
				</tr>
				<tr>
					{#each columns as c (c)}
						<th scope="col">{L.cols[c]}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as r (r.day)}
					<tr class:sel={r.day === day}>
						<th scope="row">{r.day}</th>
						{#each columns as c (c)}
							<td class:changed={changed(c, r.day)} class:wide={c === 'team_name' || c === 'url'}>
								{value(r, c)}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
			<tfoot>
				<tr>
					<th scope="row">{L.distinct}</th>
					{#each columns as c (c)}
						<td>{distinct(team, c)}</td>
					{/each}
				</tr>
				<tr>
					<th scope="row">{L.verdict}</th>
					{#each columns as c, i (c)}
						<td class="v {verdicts[i]}">{L[verdicts[i]]}</td>
					{/each}
				</tr>
			</tfoot>
		</table>
	</div>

	<p class="count" aria-live="polite">
		{fill(L.summary, {
			team: L.teams[team],
			n: count('stable'),
			m: count('renames'),
			r: count('everyRun')
		})}
	</p>
</div>

<PythonPanel {code} {day} />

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
		min-width: 52rem;
		width: 100%;
	}
	th,
	td {
		border: 1px solid var(--border);
		padding: 0.3rem 0.5rem;
		text-align: left;
		vertical-align: top;
	}
	thead th,
	tfoot th {
		background: var(--surface-2);
		font-weight: 600;
	}
	tbody th {
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	td {
		font-variant-numeric: tabular-nums;
	}
	.corner {
		border: none;
	}
	.grp {
		text-align: center;
	}
	.nat {
		border-bottom: 3px solid var(--series-1);
	}
	.sur {
		border-bottom: 3px solid var(--series-2);
	}
	tr.sel th,
	tr.sel td {
		border-top: 2px solid var(--ink-2);
		border-bottom: 2px solid var(--ink-2);
	}
	td.changed {
		background: color-mix(in srgb, var(--accent) 16%, var(--surface));
		color: var(--ink);
		font-weight: 600;
	}
	tfoot td {
		color: var(--ink);
	}
	.v {
		font-weight: 600;
	}
	.v.stable {
		background: color-mix(in srgb, var(--good) 16%, var(--surface));
	}
	.v.renames {
		background: color-mix(in srgb, var(--accent) 16%, var(--surface));
	}
	.v.everyRun {
		background: color-mix(in srgb, var(--critical) 16%, var(--surface));
	}
	.count {
		margin: 0;
		color: var(--ink);
	}
</style>
