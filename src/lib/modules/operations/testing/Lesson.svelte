<!--
	Seven changes to the pipeline (a refactoring and six real bugs) against three kinds of test: unit
	tests on small pieces of HTML, golden tests on the saved pages of the days you pick, data tests on the
	run in production (2026-12-01). The matrix shows which kind catches which bug; the details show what
	failed. Everything is measured on mount; nothing is loaded. Facts are pinned in testing.test.ts.
-->
<script lang="ts">
	import { browserContext, parseHtml } from '#lib/etl/browser.ts';
	import type { RuleId } from '#lib/etl/types.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import {
		DAYS,
		PRODUCTION,
		UNITS,
		changeIds,
		measure,
		runUnit,
		unitIds,
		verdict,
		type ChangeId,
		type Measured,
		type UnitId
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			change: {
				none: 'a refactoring that changes nothing',
				caption: 'teams table found by its caption',
				markup: 'infobox found by its CSS class',
				names: 'conference names not shortened',
				silentZero: 'only “League championships: 6”',
				noClean: 'team names not cleaned',
				glued: 'championship rows read as glued text'
			} satisfies Record<ChangeId, string>,
			unit: {
				noCaption: 'a teams table without a caption',
				footnote: 'a team name with * and a footnote',
				conferenceRow: 'the conference as a full-width row',
				noHeaderClass: 'an infobox without the header class',
				parens: '“League championships (6)”',
				colonThenYears: '“Super Bowl championships: 6”, then the years'
			} satisfies Record<UnitId, string>,
			units: 'Unit tests that were written',
			saved: 'Pages saved for golden tests',
			production: '{day} is the run in production',
			measuring: 'Running every change on every day …',
			failedToRun: 'The measurement could not finish: {error}',
			matrix: 'Which tests fail',
			col: {
				change: 'Change to the code',
				unit: 'Unit tests',
				golden: 'Golden tests',
				data: 'Data tests in production'
			},
			fail: '{n} fail',
			fails: 'fails',
			pass: 'pass',
			none: 'none written',
			noDays: 'no pages saved',
			details: 'Details: {change}',
			select: 'Show details',
			expected: 'expected',
			got: 'got',
			fixture: 'The HTML it runs on',
			goldenDay: '{day}: {n} rows differ, first {where}',
			goldenSame: '{day}: every row as saved',
			missingRow: 'a missing row',
			rules: 'Rules that fail on {day}',
			noRules: 'No rule fails on {day}.',
			rule: {
				team_count: 'team count',
				conference_values: 'conference values',
				division_values: 'division values',
				year_range: 'year in range',
				championship_range: 'championships in range',
				has_established_year: 'has a founding year',
				has_stadium: 'has a stadium',
				has_head_coach: 'has a head coach'
			} satisfies Record<RuleId, string>
		},
		de: {
			change: {
				none: 'ein Refactoring, das nichts ändert',
				caption: 'Teamtabelle über ihre Beschriftung gefunden',
				markup: 'Infobox über ihre CSS-Klasse gefunden',
				names: 'Conference-Namen nicht gekürzt',
				silentZero: 'nur „League championships: 6“',
				noClean: 'Teamnamen nicht bereinigt',
				glued: 'Titelzeilen als zusammengeklebter Text gelesen'
			} satisfies Record<ChangeId, string>,
			unit: {
				noCaption: 'eine Teamtabelle ohne Beschriftung',
				footnote: 'ein Teamname mit * und Fußnote',
				conferenceRow: 'die Conference als Zeile über die ganze Breite',
				noHeaderClass: 'eine Infobox ohne die Header-Klasse',
				parens: '„League championships (6)“',
				colonThenYears: '„Super Bowl championships: 6“, dann die Jahre'
			} satisfies Record<UnitId, string>,
			units: 'Geschriebene Unit-Tests',
			saved: 'Für Golden-Tests gespeicherte Seiten',
			production: '{day} ist der Lauf in Produktion',
			measuring: 'Jede Änderung läuft auf jedem Tag …',
			failedToRun: 'Die Messung konnte nicht beendet werden: {error}',
			matrix: 'Welche Tests fehlschlagen',
			col: {
				change: 'Änderung am Code',
				unit: 'Unit-Tests',
				golden: 'Golden-Tests',
				data: 'Datentests in Produktion'
			},
			fail: '{n} schlagen fehl',
			fails: 'schlägt fehl',
			pass: 'bestanden',
			none: 'keine geschrieben',
			noDays: 'keine Seiten gespeichert',
			details: 'Details: {change}',
			select: 'Details zeigen',
			expected: 'erwartet',
			got: 'erhalten',
			fixture: 'Das HTML, auf dem er läuft',
			goldenDay: '{day}: {n} Zeilen weichen ab, zuerst {where}',
			goldenSame: '{day}: jede Zeile wie gespeichert',
			missingRow: 'eine fehlende Zeile',
			rules: 'Regeln, die am {day} fehlschlagen',
			noRules: 'Am {day} schlägt keine Regel fehl.',
			rule: {
				team_count: 'Anzahl Teams',
				conference_values: 'Conference-Werte',
				division_values: 'Division-Werte',
				year_range: 'Jahr im Bereich',
				championship_range: 'Titel im Bereich',
				has_established_year: 'hat ein Gründungsjahr',
				has_stadium: 'hat ein Stadion',
				has_head_coach: 'hat einen Head Coach'
			} satisfies Record<RuleId, string>
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let units = $state<UnitId[]>([...unitIds]);
	let saved = $state<string[]>(DAYS.filter((d) => d !== PRODUCTION));
	let selected = $state<ChangeId>('glued');
	let m = $state<Measured | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		let live = true;
		void (async () => {
			try {
				const ctx = await browserContext(dialect.current, [], 'lessons');
				const out = await measure(ctx);
				if (live) m = out;
			} catch (e) {
				if (live) error = e instanceof Error ? e.message : String(e);
			}
		})();
		return () => (live = false);
	});

	const ordered = $derived(DAYS.filter((d) => saved.includes(d)));
	const verdicts = $derived(
		m ? changeIds.map((c) => ({ c, v: verdict(c, m!, units, ordered, parseHtml) })) : []
	);
	const unitResults = $derived(
		m ? units.map((u) => ({ u, r: runUnit(u, selected, parseHtml) })) : []
	);
	const show = (v: unknown) => (v === null ? 'NULL' : String(v));
	const code = $derived(python({ glued: selected === 'glued' }));
</script>

<div class="lesson panel">
	<div class="settings">
		<fieldset>
			<legend>{L.units}</legend>
			{#each unitIds as u (u)}
				<label class="check">
					<input type="checkbox" value={u} bind:group={units} />
					<span>{L.unit[u]}</span>
				</label>
			{/each}
		</fieldset>
		<fieldset>
			<legend>{L.saved}</legend>
			{#each DAYS as d (d)}
				<label class="check">
					<input type="checkbox" value={d} bind:group={saved} />
					<span class="day">{d}</span>
				</label>
			{/each}
			<p class="muted">{fill(L.production, { day: PRODUCTION })}</p>
		</fieldset>
	</div>

	{#if error}
		<p class="status">{fill(L.failedToRun, { error })}</p>
	{:else if !m}
		<p class="status" aria-live="polite">{L.measuring}</p>
	{:else}
		<section>
			<h3>{L.matrix}</h3>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label={L.matrix} tabindex="0">
				<table>
					<thead>
						<tr>
							<th scope="col">{L.col.change}</th>
							<th scope="col">{L.col.unit}</th>
							<th scope="col">{L.col.golden}</th>
							<th scope="col">{L.col.data}</th>
						</tr>
					</thead>
					<tbody>
						{#each verdicts as { c, v } (c)}
							{@const cells = [
								{ n: v.unit.length, empty: units.length === 0 ? L.none : null },
								{ n: v.golden.length, empty: ordered.length === 0 ? L.noDays : null },
								{ n: v.data.length, empty: null }
							]}
							<tr class:selected={selected === c} class:control={c === 'none'}>
								<th scope="row">
									<button
										type="button"
										class="pick"
										aria-pressed={selected === c}
										onclick={() => (selected = c)}
									>
										{L.change[c]}
									</button>
								</th>
								{#each cells as cell, i (i)}
									<td>
										{#if cell.empty}
											<span class="muted">{cell.empty}</span>
										{:else if cell.n}
											<span class="verdict fail">
												<span class="mark" aria-hidden="true">✗</span>{fill(L.fail, { n: cell.n })}
											</span>
										{:else}
											<span class="verdict pass">
												<span class="mark" aria-hidden="true">✓</span>{L.pass}
											</span>
										{/if}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section class="details" aria-live="polite">
			<h3>{fill(L.details, { change: L.change[selected] })}</h3>
			<h4>{L.col.unit}</h4>
			{#if units.length === 0}
				<p class="muted">{L.none}</p>
			{:else}
				<ul class="list">
					{#each unitResults as { u, r } (u)}
						<li class:failed={!r.pass}>
							<span class="verdict {r.pass ? 'pass' : 'fail'}">
								<span aria-hidden="true">{r.pass ? '✓' : '✗'}</span>
								{r.pass ? L.pass : L.fails}
							</span>
							{L.unit[u]}
							{#if !r.pass}
								<span class="vs">
									{L.expected} <code>{r.expected}</code>, {L.got} <code>{r.got}</code>
								</span>
							{/if}
							<details>
								<summary>{L.fixture}</summary>
								<pre><code>{UNITS[u].html}</code></pre>
							</details>
						</li>
					{/each}
				</ul>
			{/if}
			<h4>{L.col.golden}</h4>
			{#if ordered.length === 0}
				<p class="muted">{L.noDays}</p>
			{:else}
				<ul class="list">
					{#each ordered as d (d)}
						{@const g = m.golden[selected][d]}
						<li class:failed={g.rows > 0}>
							{#if g.rows && g.first}
								{fill(L.goldenDay, {
									day: d,
									n: g.rows,
									where: `${g.first.table} · ${g.first.team ?? ''}`
								})}:
								{#if g.first.column}
									<code>{g.first.column}</code>
									{L.expected} <code>{show(g.first.expected)}</code>, {L.got}
									<code>{show(g.first.got)}</code>
								{:else}
									{L.missingRow}
								{/if}
							{:else}
								{fill(L.goldenSame, { day: d })}
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
			<h4>{fill(L.rules, { day: PRODUCTION })}</h4>
			{#if Object.keys(m.data[selected]).length}
				<ul class="list">
					{#each Object.entries(m.data[selected]) as [rule, n] (rule)}
						<li class="failed">{L.rule[rule as RuleId]}: {n}</li>
					{/each}
				</ul>
			{:else}
				<p class="muted">{fill(L.noRules, { day: PRODUCTION })}</p>
			{/if}
		</section>
	{/if}
</div>

<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
	}
	.settings {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem 2rem;
	}
	fieldset {
		border: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.25rem;
		align-content: start;
	}
	legend {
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
	.day {
		font-variant-numeric: tabular-nums;
	}
	.muted {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.2rem 0 0;
	}
	.status {
		color: var(--ink-2);
		font-size: 0.9rem;
		margin: 0;
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	h4 {
		margin: 0.8rem 0 0.3rem;
		font-size: 0.92rem;
		color: var(--ink);
	}
	section {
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
	}
	tr.selected {
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
	}
	tr.control th {
		font-style: italic;
	}
	.pick {
		all: unset;
		cursor: pointer;
		color: var(--ink);
		text-decoration: underline;
		text-decoration-color: var(--grid);
		text-underline-offset: 3px;
	}
	.pick[aria-pressed='true'] {
		font-weight: 600;
		text-decoration-color: var(--accent);
	}
	.pick:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.verdict {
		display: inline-block;
		padding: 0 0.4rem;
		border-radius: 999px;
		font-size: 0.78rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.mark {
		margin-right: 0.25em;
	}
	.verdict.pass {
		border: 1px solid var(--ink-2);
		color: var(--ink-2);
	}
	.verdict.fail {
		border: 2px solid var(--critical);
		color: var(--critical);
	}
	.list {
		margin: 0;
		padding-left: 0;
		list-style: none;
		display: grid;
		gap: 0.35rem;
		font-size: 0.88rem;
		color: var(--ink);
	}
	.list li {
		min-width: 0;
	}
	.list li.failed {
		padding-left: 0.5rem;
		border-left: 3px solid var(--critical);
	}
	.vs {
		display: block;
		color: var(--ink-2);
	}
	details summary {
		cursor: pointer;
		color: var(--ink-2);
		font-size: 0.82rem;
	}
	pre {
		margin: 0.3rem 0 0;
		padding: 0.5rem;
		background: var(--surface-2);
		border: 1px solid var(--grid);
		border-radius: 4px;
		font-size: 0.75rem;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
