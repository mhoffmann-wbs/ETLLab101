<!--
	Two target tables over the same crawl. The pipeline fetches the NFL page and then the 32 team pages one
	after another; every page arrives at a simulated time. Streaming loads each row when its page arrives,
	batch loads all rows once the last page is in. Move the time slider (or play) and compare.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import Slider from '#lib/ui/Slider.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { batchRows, crawlTimeline, fmtSeconds, streamingRows, TEAMS } from './example.ts';
	import type { Timeline } from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			time: 'Time',
			tick: 't = {s}',
			play: 'Play',
			pause: 'Pause',
			again: 'Play again',
			reset: 'Start over',
			speed: 'Speed',
			loading: 'Running the crawl …',
			streaming: 'Streaming',
			batch: 'Batch',
			streamingHint: 'Each row is loaded when its page arrives.',
			batchHint: 'All rows are loaded once the last page has arrived.',
			count: '{n} of {total} rows',
			rows: 'teams table, {mode}',
			empty: 'no rows yet',
			fresh: 'new',
			start:
				'At t = 0 s nothing has arrived. Both tables are empty. Streaming will fill up page by page, batch waits for the last one.',
			middle:
				'At t = {s}, {n} of {total} pages have arrived. Streaming already shows {n} rows: a report run now sees {n} of {total} teams, and the rest are missing. Batch shows 0 rows. It is not wrong, just old: it waits for the last page at {end}.',
			done: 'At t = {s} the last page has arrived. Batch loads all {total} rows at once. Streaming has had them all along, so the two tables now match.'
		},
		de: {
			time: 'Zeit',
			tick: 't = {s}',
			play: 'Abspielen',
			pause: 'Pause',
			again: 'Nochmal abspielen',
			reset: 'Neu starten',
			speed: 'Tempo',
			loading: 'Der Crawl läuft …',
			streaming: 'Streaming',
			batch: 'Batch',
			streamingHint: 'Jede Zeile wird geladen, sobald ihre Seite angekommen ist.',
			batchHint: 'Alle Zeilen werden geladen, sobald die letzte Seite angekommen ist.',
			count: '{n} von {total} Zeilen',
			rows: 'Tabelle teams, {mode}',
			empty: 'noch keine Zeilen',
			fresh: 'neu',
			start:
				'Bei t = 0 s ist noch nichts angekommen. Beide Tabellen sind leer. Streaming füllt sich Seite für Seite, Batch wartet auf die letzte.',
			middle:
				'Bei t = {s} sind {n} von {total} Seiten angekommen. Streaming zeigt schon {n} Zeilen: Ein Bericht, der jetzt läuft, sieht {n} von {total} Teams, der Rest fehlt. Batch zeigt 0 Zeilen. Das ist nicht falsch, nur alt: Es wartet auf die letzte Seite bei {end}.',
			done: 'Bei t = {s} ist die letzte Seite angekommen. Batch lädt alle {total} Zeilen auf einmal. Streaming hatte sie die ganze Zeit, also sind beide Tabellen jetzt gleich.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	/** A row counts as "just arrived" for this long (simulated ms). */
	const FRESH_MS = 700;
	const TOTAL = TEAMS.length;

	let tl = $state<Timeline | null>(null);
	let t = $state(0);
	let playing = $state(false);
	let speed = $state<'1' | '2' | '4'>('2');

	$effect(() => {
		crawlTimeline().then((r) => (tl = r));
	});

	const end = $derived(tl?.end ?? 0);

	$effect(() => {
		if (!playing || !tl) return;
		const last = tl.end;
		const rate = Number(speed);
		const timer = setInterval(() => {
			t = Math.min(last, t + 50 * rate);
			if (t >= last) playing = false;
		}, 50);
		return () => clearInterval(timer);
	});

	const streaming = $derived(tl ? streamingRows(tl, t) : []);
	const batch = $derived(tl ? batchRows(tl, t) : []);
	const arrivedAt = $derived(new Map((tl?.arrivals ?? []).map((a) => [a.team, a.at])));
	const isFresh = (team: string) => {
		const at = arrivedAt.get(team);
		return at !== undefined && at <= t && at > t - FRESH_MS;
	};
	const batchFresh = $derived(tl !== null && t >= end && t - end < FRESH_MS);

	const explain = $derived.by(() => {
		const vars = {
			s: fmtSeconds(t, lang),
			n: streaming.length,
			total: TOTAL,
			end: fmtSeconds(end, lang)
		};
		if (streaming.length === 0) return fill(L.start, vars);
		if (batch.length === TOTAL) return fill(L.done, vars);
		return fill(L.middle, vars);
	});
	// The live region follows the slider, but stays quiet while the animation runs.
	let spoken = $state('');
	$effect(() => {
		if (!playing) spoken = explain;
	});

	function toggle() {
		if (t >= end) t = 0;
		playing = !playing;
	}

	const code = python();
</script>

<div class="lesson panel">
	{#if !tl}
		<p class="loading">{L.loading}</p>
	{:else}
		<div class="controls">
			<div class="time">
				<Slider
					label={L.time}
					bind:value={t}
					min={0}
					max={end}
					step={10}
					format={(v) => fill(L.tick, { s: fmtSeconds(v, lang) })}
				/>
			</div>
			<Button variant="primary" onclick={toggle}>
				{playing ? L.pause : t >= end ? L.again : L.play}
			</Button>
			<Button onclick={() => ((playing = false), (t = 0))} disabled={t === 0 && !playing}>
				{L.reset}
			</Button>
			<SegmentedControl
				label={L.speed}
				bind:value={speed}
				options={[
					{ value: '1', label: '1×' },
					{ value: '2', label: '2×' },
					{ value: '4', label: '4×' }
				]}
			/>
		</div>

		<p class="explain" aria-live="polite">{spoken}</p>

		<div class="tables">
			{#each [{ key: 'streaming', rows: streaming, hint: L.streamingHint, name: L.streaming }, { key: 'batch', rows: batch, hint: L.batchHint, name: L.batch }] as view (view.key)}
				<section class="view">
					<h3>
						{view.name}
						<span class="count">{fill(L.count, { n: view.rows.length, total: TOTAL })}</span>
					</h3>
					<p class="hint">{view.hint}</p>
					<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must be focusable) -->
					<div
						class="scroll"
						role="region"
						aria-label={fill(L.rows, { mode: view.name })}
						tabindex="0"
					>
						<table>
							<thead>
								<tr>
									<th scope="col">#</th>
									<th scope="col">team_name</th>
								</tr>
							</thead>
							<tbody>
								{#each view.rows as team, i (team)}
									{@const fresh = view.key === 'streaming' ? isFresh(team) : batchFresh}
									<tr class:fresh>
										<td class="idx">{i + 1}</td>
										<td>
											{team}
											{#if fresh}<span class="badge">{L.fresh}</span>{/if}
										</td>
									</tr>
								{:else}
									<tr class="none"><td colspan="2">{L.empty}</td></tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			{/each}
		</div>
	{/if}
</div>

<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 1rem;
	}
	.loading {
		margin: 0;
		color: var(--ink-2);
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1rem;
		align-items: end;
	}
	.time {
		flex: 1 1 14rem;
		min-width: 0;
	}
	.explain {
		margin: 0;
		min-height: 4.5em;
		color: var(--ink);
	}
	.tables {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1rem;
	}
	@media (max-width: 760px) {
		.tables {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	h3 {
		margin: 0;
		font-size: 1rem;
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.25rem 1rem;
	}
	.count {
		color: var(--ink);
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.hint {
		margin: 0.2rem 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.scroll {
		height: 14rem;
		overflow: auto;
		border: 1px solid var(--border);
		border-radius: 6px;
	}
	table {
		border-collapse: collapse;
		font-size: 0.85rem;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		padding: 0.25rem 0.5rem;
		border-bottom: 1px solid var(--grid);
	}
	th {
		position: sticky;
		top: 0;
		background: var(--surface-2);
		font-family: var(--mono);
		font-weight: 600;
		color: var(--ink-2);
	}
	.idx {
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
		width: 2.5em;
	}
	tr.none td {
		color: var(--ink-2);
		font-style: italic;
	}
	tr.fresh td {
		background: color-mix(in srgb, var(--accent) 22%, var(--surface));
		color: var(--ink);
	}
	td {
		transition: background-color 0.4s;
	}
	.badge {
		margin-left: 0.4rem;
		padding: 0 0.35rem;
		border: 1px solid var(--accent);
		border-radius: 4px;
		font-size: 0.7rem;
		color: var(--ink);
	}
	@media (prefers-reduced-motion: reduce) {
		td {
			transition: none;
		}
	}
</style>
