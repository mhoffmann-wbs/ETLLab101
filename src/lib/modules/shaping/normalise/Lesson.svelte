<!--
	The normalise lab: two teams across the five daily runs. Top: the wide table, one row per team and run,
	with the cells that only repeat the run before marked (hatched, not faded). Below: the same facts in the
	pipeline's tables. A strip counts rows and repeated cells for all 32 teams.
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
		PEOPLE,
		QUERY,
		SHOWN,
		WIDE_COLUMNS,
		personnelChanges,
		repeatedCells,
		repeats,
		setupSql,
		totals,
		wideRows
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			runs: 'Runs so far, up to',
			wide: 'One wide table: a row per team and run',
			normal: 'Four tables: each fact once',
			legend: 'Hatched cells only repeat what the same team’s row of the run before said.',
			teams: 'teams',
			conferences: 'conferences',
			personnel: 'personnel (a row only when a person changed)',
			totals: 'All 32 teams after {n} run(s)',
			sentence:
				'Wide: {wide} rows. Normalised: {teams} in teams, {conferences} in conferences, {personnel} in personnel. {repeated} of {cells} wide cells only repeat the run before.',
			prepare: 'Before each run, the three tables are created again on the scratch database.'
		},
		de: {
			runs: 'Läufe bisher, bis zum',
			wide: 'Eine breite Tabelle: eine Zeile pro Team und Lauf',
			normal: 'Vier Tabellen: jede Tatsache einmal',
			legend:
				'Schraffierte Zellen wiederholen nur, was die Zeile desselben Teams im Lauf davor schon sagte.',
			teams: 'teams',
			conferences: 'conferences',
			personnel: 'personnel (eine Zeile nur, wenn sich eine Person geändert hat)',
			totals: 'Alle 32 Teams nach {n} Lauf/Läufen',
			sentence:
				'Breit: {wide} Zeilen. Normalisiert: {teams} in teams, {conferences} in conferences, {personnel} in personnel. {repeated} von {cells} breiten Zellen wiederholen nur den Lauf davor.',
			prepare: 'Vor jedem Lauf werden die drei Tabellen auf der Scratch-Datenbank neu angelegt.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let runs = $state(1);
	const names = Object.keys(SHOWN);
	const rows = $derived(wideRows(runs));
	const people = $derived(personnelChanges(runs).filter((r) => r[0] in SHOWN));
	const id = (team: string) => names.indexOf(team) + 1;
	const tot = $derived(totals(runs));
	const rep = $derived(repeatedCells(runs));

	const code = $derived(python({ runs }));
	async function prepare(target: Runnable) {
		await runSql(target, setupSql(), 'scratch');
	}
</script>

<div class="lesson panel">
	<SegmentedControl
		label={L.runs}
		bind:value={runs}
		options={DAYS.map((d, i) => ({ value: i + 1, label: d }))}
	/>

	<section>
		<h3>{L.wide}</h3>
		<div class="scroll">
			<table class="wide">
				<thead>
					<tr>
						{#each WIDE_COLUMNS as c (c)}<th scope="col">{c}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each rows as r, i (i)}
						<tr>
							{#each WIDE_COLUMNS as c (c)}
								<td class:same={repeats(rows, i, c)}>{r[c] ?? ''}</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="hint"><span class="swatch" aria-hidden="true"></span>{L.legend}</p>
	</section>

	<section>
		<h3>{L.normal}</h3>
		<div class="scroll">
			<div class="tables">
				<div>
					<h4><code>{L.teams}</code></h4>
					<table>
						<thead><tr><th scope="col">team_id</th><th scope="col">team_name</th></tr></thead>
						<tbody>
							{#each names as n (n)}<tr><td>{id(n)}</td><td>{n}</td></tr>{/each}
						</tbody>
					</table>
				</div>
				<div>
					<h4><code>{L.conferences}</code></h4>
					<table>
						<thead>
							<tr>
								<th scope="col">team_id</th><th scope="col">conference</th><th scope="col">
									division
								</th>
							</tr>
						</thead>
						<tbody>
							{#each names as n (n)}
								<tr><td>{id(n)}</td><td>{SHOWN[n].conference}</td><td>{SHOWN[n].division}</td></tr>
							{/each}
						</tbody>
					</table>
				</div>
				<div>
					<h4><code>{L.personnel}</code></h4>
					<table>
						<thead>
							<tr>
								<th scope="col">team_id</th>
								{#each PEOPLE as p (p)}<th scope="col">{p}</th>{/each}
								<th scope="col">extraction_date</th>
							</tr>
						</thead>
						<tbody>
							{#each people as [team, day, ...vals] (team + day)}
								<tr>
									<td>{id(team)}</td>
									{#each vals as v, k (k)}<td>{v ?? ''}</td>{/each}
									<td>{day}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	</section>

	<div class="strip">
		<strong>{fill(L.totals, { n: runs })}</strong>
		<p class="count" aria-live="polite">
			{fill(L.sentence, {
				wide: tot.wide,
				teams: tot.teams,
				conferences: tot.conferences,
				personnel: tot.personnel,
				repeated: rep.repeated,
				cells: rep.cells
			})}
		</p>
	</div>
</div>

<SqlPanel snippet={QUERY} db="scratch" {prepare} lines={7} />
<p class="hint">{L.prepare}</p>
<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(
			0,
			1fr
		); /* lets the scroll regions scroll instead of widening the panel */
		gap: 1rem;
	}
	h3,
	h4 {
		margin: 0 0 0.4rem;
		font-size: 0.9rem;
	}
	h4 {
		font-weight: 500;
	}
	.scroll {
		overflow-x: auto;
	}
	.tables {
		display: grid;
		gap: 1rem;
		min-width: 40rem;
	}
	table {
		border-collapse: collapse;
		font-size: 0.8rem;
		width: 100%;
	}
	table.wide {
		min-width: 52rem;
	}
	th,
	td {
		border: 1px solid var(--border);
		padding: 0.25rem 0.5rem;
		text-align: left;
		vertical-align: top;
	}
	thead th {
		background: var(--surface-2);
	}
	/* Repeated cells: hatching and secondary text, no opacity (keeps the contrast). */
	td.same,
	.swatch {
		color: var(--ink-2);
		background: repeating-linear-gradient(135deg, var(--surface-2) 0 4px, var(--surface) 4px 8px);
	}
	.swatch {
		display: inline-block;
		width: 1.1rem;
		height: 0.8rem;
		border: 1px solid var(--border);
		vertical-align: middle;
		margin-right: 0.4rem;
	}
	.strip {
		border-top: 1px solid var(--border);
		padding-top: 0.7rem;
	}
	.count {
		margin: 0.2rem 0 0;
		color: var(--ink);
		min-height: 4.5em;
	}
	.hint {
		margin: 0.4rem 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
</style>
