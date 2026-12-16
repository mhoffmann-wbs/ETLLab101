<!--
	The history lab: the change rows of one team as versions on a time axis (valid_from, valid_to), and the
	version valid on a chosen day (the as-of query). The SQL panel and the Python panel run on the same rows.
	The dates are the days the pipeline saw the page, not the days things happened.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import SqlPanel from '#lib/editor/SqlPanel.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { runSql } from '#lib/sql/engines/client.ts';
	import type { Runnable } from '#lib/sql/types.ts';
	import { DAYS, SHOWN, asOf, query, setupSql, versions } from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			team: 'Team',
			day: 'As of day',
			dayRange: 'Day (slider)',
			timeline: 'Versions on a time axis. The marked days are the runs of the pipeline.',
			table: 'The versions of the team',
			from: 'valid_from',
			to: 'valid_to',
			coach: 'head_coach',
			gm: 'general_manager',
			owner: 'owner',
			current: 'NULL (current)',
			open: 'open',
			valid: 'valid on this day',
			run: 'run',
			none: (d: string) =>
				`No version on ${d}: this is before the first run, so the table knows nothing about the team yet.`,
			one: (c: string, f: string, t: string | null) =>
				`On this day the head coach is ${c}, in the version valid from ${f}${t ? ` until ${t} (exclusive)` : ' with no end yet'}.`,
			between:
				'The table only knows the days the pipeline ran. A day between two runs gets the version of the earlier run, even if the change happened in between.',
			prepare:
				'Before each run, the table personnel_changes (the 121 change rows) is created again on the scratch database. valid_to is not stored: LEAD takes it from the next row of the same team.'
		},
		de: {
			team: 'Team',
			day: 'Stand am Tag',
			dayRange: 'Tag (Schieberegler)',
			timeline: 'Versionen auf einer Zeitachse. Die markierten Tage sind die Läufe der Pipeline.',
			table: 'Die Versionen des Teams',
			from: 'valid_from',
			to: 'valid_to',
			coach: 'head_coach',
			gm: 'general_manager',
			owner: 'owner',
			current: 'NULL (aktuell)',
			open: 'offen',
			valid: 'gilt an diesem Tag',
			run: 'Lauf',
			none: (d: string) =>
				`Keine Version am ${d}: Das ist vor dem ersten Lauf, die Tabelle weiß also noch nichts über das Team.`,
			one: (c: string, f: string, t: string | null) =>
				`An diesem Tag ist ${c} Head Coach, in der Version, die ab ${f} gilt${t ? ` bis ${t} (exklusiv)` : ' und noch kein Ende hat'}.`,
			between:
				'Die Tabelle kennt nur die Tage, an denen die Pipeline lief. Ein Tag zwischen zwei Läufen bekommt die Version des früheren Laufs, auch wenn die Änderung dazwischen passiert ist.',
			prepare:
				'Vor jedem Lauf wird die Tabelle personnel_changes (die 121 Änderungszeilen) in der Scratch-Datenbank neu angelegt. valid_to ist nicht gespeichert: LEAD holt es aus der nächsten Zeile desselben Teams.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);

	const START = '2019-01-01';
	const END = '2027-06-30';
	const DAY_MS = 86_400_000;
	const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
	const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
	const SPAN = (ms(END) - ms(START)) / DAY_MS;
	const pct = (d: string) => (((ms(d) - ms(START)) / DAY_MS / SPAN) * 100).toFixed(2);

	let team = $state<string>(SHOWN[0]);
	let day = $state('2025-06-01');

	const vs = $derived(versions(team));
	const hit = $derived(asOf(team, day));
	const sentence = $derived(
		hit ? L.one(hit.row[4] ?? 'NULL', hit.valid_from, hit.valid_to) : L.none(day)
	);

	// the slider works on whole days; the date input and the slider stay in step
	const dayNo = $derived(Math.round((ms(day) - ms(START)) / DAY_MS));
	function fromSlider(e: Event) {
		day = iso(ms(START) + Number((e.currentTarget as HTMLInputElement).value) * DAY_MS);
	}
	function fromDate(e: Event) {
		const v = (e.currentTarget as HTMLInputElement).value;
		if (v >= START && v <= END) day = v;
	}

	async function prepare(target: Runnable) {
		await runSql(target, setupSql(), 'scratch');
	}

	const snippet = $derived(query(team, day));
	const code = $derived(python({ day }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.team}
			bind:value={team}
			options={SHOWN.map((s) => ({ value: s, label: s }))}
		/>
		<div class="dayfield">
			<label class="name" for="hist-date">{L.day}</label>
			<input id="hist-date" type="date" min={START} max={END} value={day} oninput={fromDate} />
		</div>
	</div>
	<div class="dayfield">
		<label class="name" for="hist-range">{L.dayRange}</label>
		<input
			id="hist-range"
			type="range"
			min="0"
			max={SPAN}
			step="1"
			value={dayNo}
			oninput={fromSlider}
		/>
	</div>

	<div class="tl" role="img" aria-label={L.timeline}>
		{#each vs as v (v.valid_from)}
			<div class="vrow" class:on={hit?.valid_from === v.valid_from}>
				<span class="vlabel">{v.row[4] ?? 'NULL'}</span>
				<div class="track">
					<div
						class="bar"
						style:left="{pct(v.valid_from)}%"
						style:width="{v.valid_to === null
							? 100 - Number(pct(v.valid_from))
							: Number(pct(v.valid_to)) - Number(pct(v.valid_from))}%"
					></div>
				</div>
			</div>
		{/each}
		<div class="vrow axisrow">
			<span class="vlabel"></span>
			<div class="track axis">
				{#each DAYS as d (d)}
					<span class="run" style:left="{pct(d)}%" title="{L.run} {d}"></span>
				{/each}
			</div>
		</div>
		<div class="marker" style:--x={pct(day)}></div>
	</div>
	<p class="runs">{L.run}: {DAYS.join(' · ')}</p>

	<p class="explain" aria-live="polite">{sentence}</p>
	<p class="between">{L.between}</p>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="scroll" role="region" aria-label={L.table} tabindex="0">
		<table>
			<thead>
				<tr>
					<th>{L.from}</th>
					<th>{L.to}</th>
					<th>{L.coach}</th>
					<th>{L.gm}</th>
					<th>{L.owner}</th>
					<th><span class="visually-hidden">{L.valid}</span></th>
				</tr>
			</thead>
			<tbody>
				{#each vs as v (v.valid_from)}
					<tr class:hit={hit?.valid_from === v.valid_from}>
						<td>{v.valid_from}</td>
						<td>
							{#if v.valid_to}{v.valid_to}{:else}<span class="nullv">{L.current}</span>{/if}
						</td>
						<td>{v.row[4] ?? 'NULL'}</td>
						<td>{v.row[5] ?? 'NULL'}</td>
						<td>{v.row[2] ?? 'NULL'}</td>
						<td class="res">
							{#if hit?.valid_from === v.valid_from}{L.valid}{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<SqlPanel {snippet} db="scratch" {prepare} lines={16} />
<p class="hint">{L.prepare}</p>

<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1.2rem;
		align-items: flex-end;
	}
	.dayfield {
		display: grid;
		gap: 0.25rem;
	}
	.name {
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	input[type='date'] {
		font: inherit;
		color: var(--ink);
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 0.25rem 0.4rem;
	}
	input[type='range'] {
		width: 100%;
	}
	.tl {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.3rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		padding: 0.6rem;
		background: var(--surface-2);
	}
	.vrow {
		display: grid;
		grid-template-columns: 8.5rem minmax(0, 1fr);
		gap: 0.6rem;
		align-items: center;
	}
	.vlabel {
		font-size: 0.8rem;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.track {
		position: relative;
		height: 1.1rem;
	}
	.bar {
		position: absolute;
		top: 0;
		bottom: 0;
		border-radius: 4px;
		background: var(--series-1);
		border: 1px solid var(--surface-2);
		box-sizing: border-box;
	}
	.vrow.on .bar {
		background: var(--good);
	}
	.vrow.on .vlabel {
		font-weight: 600;
	}
	.axis {
		height: 0.7rem;
		border-top: 2px solid var(--ink-2);
	}
	.run {
		position: absolute;
		top: -2px;
		width: 2px;
		height: 0.6rem;
		background: var(--ink-2);
	}
	.marker {
		position: absolute;
		top: 0.4rem;
		bottom: 0.4rem;
		width: 2px;
		background: var(--ink);
		/* the track column starts after the 8.5rem label and its gap, inside the 0.6rem padding */
		left: calc(0.6rem + 9.1rem + (100% - 1.2rem - 9.1rem) * var(--x) / 100);
		pointer-events: none;
	}
	.runs {
		margin: 0;
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.explain {
		margin: 0;
		min-height: 3em;
		color: var(--ink);
	}
	.between {
		margin: 0;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.scroll {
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
		background: var(--surface-2);
	}
	.nullv {
		color: var(--ink-2);
		font-style: italic;
	}
	.res {
		font-weight: 600;
	}
	tr.hit td {
		background: var(--surface-2);
		font-weight: 600;
	}
	.hint {
		margin: 0.2rem 0 1rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	@media (max-width: 560px) {
		.vrow {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.1rem;
		}
		.marker {
			left: calc(0.6rem + (100% - 1.2rem) * var(--x) / 100);
		}
	}
</style>
