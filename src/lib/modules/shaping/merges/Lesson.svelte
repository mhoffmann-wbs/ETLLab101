<!--
	The merge lab: the page's teams table (names with footnote marks) joined to the loaded teams table, with
	the four merge types and the names cleaned or not. The counts strip and the sentence come from the
	merged rows; the SQL panel runs the JOIN twin on the same two tables.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import { DAY, TABLE_ROWS, counts, hows, merge, querySql, setupSql, type How } from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			how: 'how=',
			clean: 'Clean the names first',
			off: 'no',
			on: 'yes',
			onlyUnmatched: 'Only unmatched rows',
			all: 'all rows',
			unmatched: 'unmatched',
			rowsIn: 'rows in (page table)',
			rowsOut: 'rows out',
			both: 'both',
			left_only: 'left_only',
			right_only: 'right_only',
			team: 'team_name',
			conference: 'conference',
			division: 'division',
			teamId: 'team_id',
			merge: '_merge',
			none: 'none',
			source: 'The teams table of the NFL page as it was on {day}.',
			tableLabel: 'The merged rows',
			call: 'The call',
			lostTitle: 'rows from the page table are gone',
			sentenceLost: (n: number) =>
				`${n} of the 32 teams from the page table are not in the result, and nothing was raised. They carry a * or † in the page's name, so no team_name matches.`,
			sentenceNan: (n: number) =>
				`All 32 rows are kept, but ${n} have no team_id (NaN) because their names do not match. The next step that needs the id will fail, or drop them.`,
			sentenceRight: (n: number) =>
				`All 32 teams from the teams table are kept, but ${n} of them have no conference and division: they are right_only.`,
			sentenceOuter: (a: number, b: number) =>
				`42 rows: ${a} page rows without id and ${b} teams without conference. Every team shows up twice, once from each side.`,
			sentenceClean: 'Every name matches: 32 rows, all both, whichever how you pick.',
			sqlHint:
				'SQL has JOIN (inner) and LEFT JOIN. The panel uses JOIN for inner and LEFT JOIN for the other three, and counts the rows and the ids. The two tables are created again on the scratch database before each run.',
			rowsIdLabel: 'merged_rows is the row count, with_team_id the rows that found an id.'
		},
		de: {
			how: 'how=',
			clean: 'Namen zuerst bereinigen',
			off: 'nein',
			on: 'ja',
			onlyUnmatched: 'Nur Zeilen ohne Partner',
			all: 'alle Zeilen',
			unmatched: 'ohne Partner',
			rowsIn: 'Zeilen rein (Seitentabelle)',
			rowsOut: 'Zeilen raus',
			both: 'both',
			left_only: 'left_only',
			right_only: 'right_only',
			team: 'team_name',
			conference: 'conference',
			division: 'division',
			teamId: 'team_id',
			merge: '_merge',
			none: 'keine',
			source: 'Die Teamtabelle der NFL-Seite, wie sie am {day} war.',
			tableLabel: 'Die verbundenen Zeilen',
			call: 'Der Aufruf',
			lostTitle: 'Zeilen der Seitentabelle sind weg',
			sentenceLost: (n: number) =>
				`${n} der 32 Teams aus der Seitentabelle fehlen im Ergebnis, und nichts hat einen Fehler gemeldet. Ihr Name auf der Seite trägt ein * oder †, also passt kein team_name.`,
			sentenceNan: (n: number) =>
				`Alle 32 Zeilen bleiben, aber ${n} haben keine team_id (NaN), weil ihre Namen nicht passen. Der nächste Schritt, der die id braucht, schlägt fehl oder wirft sie weg.`,
			sentenceRight: (n: number) =>
				`Alle 32 Teams der Tabelle teams bleiben, aber ${n} davon haben keine Conference und keine Division: Sie sind right_only.`,
			sentenceOuter: (a: number, b: number) =>
				`42 Zeilen: ${a} Seitenzeilen ohne id und ${b} Teams ohne Conference. Jedes dieser Teams erscheint zweimal, einmal von jeder Seite.`,
			sentenceClean: 'Jeder Name passt: 32 Zeilen, alle both, egal welches how du wählst.',
			sqlHint:
				'SQL kennt JOIN (inner) und LEFT JOIN. Das Panel nimmt JOIN für inner und LEFT JOIN für die anderen drei und zählt Zeilen und ids. Die beiden Tabellen werden vor jedem Lauf in der Scratch-Datenbank neu angelegt.',
			rowsIdLabel:
				'merged_rows ist die Zeilenzahl, with_team_id die Zeilen, die eine id gefunden haben.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);

	let how = $state<How>('inner');
	let clean = $state<'off' | 'on'>('off');
	let onlyUnmatched = $state<'all' | 'unmatched'>('all');

	const isClean = $derived(clean === 'on');
	const rows = $derived(merge(how, isClean));
	const c = $derived(counts(rows));
	const shown = $derived(onlyUnmatched === 'all' ? rows : rows.filter((r) => r._merge !== 'both'));
	const lostRows = $derived(
		TABLE_ROWS.length - rows.filter((r) => r._merge !== 'right_only').length
	);

	const sentence = $derived.by(() => {
		if (isClean) return L.sentenceClean;
		if (how === 'inner') return L.sentenceLost(c.left_only + lostRows);
		if (how === 'left') return L.sentenceNan(c.left_only);
		if (how === 'right') return L.sentenceRight(c.right_only);
		return L.sentenceOuter(c.left_only, c.right_only);
	});

	const code = $derived(python({ how, clean: isClean }));
	const sql = $derived(querySql(how === 'inner' ? 'inner' : 'left'));

	async function prepare(target: Runnable) {
		await runSql(target, setupSql(isClean), 'scratch');
	}
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.how}
			bind:value={how}
			options={hows.map((h) => ({ value: h, label: h }))}
		/>
		<SegmentedControl
			label={L.clean}
			bind:value={clean}
			options={[
				{ value: 'off', label: L.off },
				{ value: 'on', label: L.on }
			]}
		/>
		<SegmentedControl
			label={L.onlyUnmatched}
			bind:value={onlyUnmatched}
			options={[
				{ value: 'all', label: L.all },
				{ value: 'unmatched', label: L.unmatched }
			]}
		/>
	</div>

	<p class="call">
		<span class="callname">{L.call}</span>
		<code>pd.merge(conferences_df, teams_df, on='team_name', how='{how}', indicator=True)</code>
	</p>

	<dl class="counts">
		<div class="count">
			<dt>{L.rowsIn}</dt>
			<dd>{TABLE_ROWS.length}</dd>
		</div>
		<div class="count" class:warn={c.rows < TABLE_ROWS.length}>
			<dt>{L.rowsOut}</dt>
			<dd>{c.rows}</dd>
		</div>
		<div class="count">
			<dt>{L.both}</dt>
			<dd>{c.both}</dd>
		</div>
		<div class="count" class:warn={c.left_only > 0}>
			<dt>{L.left_only}</dt>
			<dd>{c.left_only}</dd>
		</div>
		<div class="count" class:warn={c.right_only > 0}>
			<dt>{L.right_only}</dt>
			<dd>{c.right_only}</dd>
		</div>
	</dl>
	<p class="explain" aria-live="polite">{sentence}</p>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="scroll" role="region" aria-label={L.tableLabel} tabindex="0">
		<table>
			<thead>
				<tr>
					<th>{L.team}</th>
					<th>{L.conference}</th>
					<th>{L.division}</th>
					<th class="num">{L.teamId}</th>
					<th>{L.merge}</th>
				</tr>
			</thead>
			<tbody>
				{#each shown as r (r._merge + r.team_name)}
					<tr class={r._merge}>
						<td class="team">{r.team_name}</td>
						<td>
							{#if r.conference === null}<span class="nullv">NaN</span>{:else}{r.conference}{/if}
						</td>
						<td>
							{#if r.division === null}<span class="nullv">NaN</span>{:else}{r.division}{/if}
						</td>
						<td class="num">
							{#if r.team_id === null}<span class="nullv">NaN</span>{:else}{r.team_id}{/if}
						</td>
						<td class="ind"><span class="tag {r._merge}">{r._merge}</span></td>
					</tr>
				{:else}
					<tr><td colspan="5" class="muted">{L.none}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="meta">{L.source.replace('{day}', DAY)}</p>
</div>

<SqlPanel snippet={sql} db="scratch" {prepare} lines={5} />
<p class="hint">{L.sqlHint} {L.rowsIdLabel}</p>

<PythonPanel {code} day={DAY} />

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
	.call {
		margin: 0;
		display: grid;
		gap: 0.2rem;
	}
	.callname {
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.call code {
		font-family: var(--mono);
		font-size: 0.8rem;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.counts {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr));
		gap: 0.5rem;
	}
	.count {
		border: 1px solid var(--border);
		background: var(--surface-2);
		border-radius: 6px;
		padding: 0.4rem 0.6rem;
	}
	.count.warn {
		border-color: var(--critical);
		border-width: 2px;
	}
	.count dt {
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.count dd {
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
		color: var(--ink);
	}
	thead th {
		position: sticky;
		top: 0;
		background: var(--surface-2);
		z-index: 1;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.nullv,
	.muted {
		color: var(--ink-2);
		font-style: italic;
	}
	.tag {
		font-family: var(--mono);
		font-size: 0.78rem;
		padding: 0.05rem 0.4rem;
		border-radius: 4px;
		border: 1px solid var(--border);
	}
	.tag.left_only {
		border: 2px solid var(--critical);
		font-weight: 600;
	}
	.tag.right_only {
		border: 2px dashed var(--critical);
		font-weight: 600;
	}
	tr.left_only td.team,
	tr.right_only td.team {
		font-weight: 600;
	}
	.meta {
		margin: 0;
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.hint {
		margin: 0.2rem 0 1rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
</style>
