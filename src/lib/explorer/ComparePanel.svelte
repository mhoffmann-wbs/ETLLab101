<!--
	A/B compare: the pipeline on the canvas (A) and one you pick (B), each run over all days on the
	bench database. Per day, what each loaded and how many values differ; for the day you pick, the
	differences themselves.
-->
<script lang="ts">
	import { tableNames, type DayResult } from '#lib/etl/pipeline.ts';
	import type { StageStatus } from '#lib/etl/types.ts';
	import type { Lang } from '#lib/i18n/langs.ts';
	import type { Cell } from '#lib/sql/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import type { CompareState } from './bench.svelte.ts';
	import { distance, type Diff } from './compare.ts';
	import { SETUPS } from './presets.ts';
	import { fill, type Text } from './text.ts';

	let { compare, L, lang }: { compare: CompareState; L: Text; lang: Lang } = $props();
	const C = $derived(L.compare);
	const LIMIT = 40;

	const options = $derived([
		...SETUPS.map((s) => ({
			value: s.id,
			label:
				s.id === 'reference'
					? `${L.scoreboard.reference} (${L.scoreboard.referenceNote})`
					: s.title[lang]
		})),
		...(compare.bId === 'swapped' ? [{ value: 'swapped', label: C.swapped }] : [])
	]);
	const diffs = $derived(compare.diffs);
	const results = $derived(compare.results);
	const count = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

	const status = $derived.by(() => {
		if (compare.error) return fill(C.failed, { error: compare.error });
		if (compare.progress) return fill(C.running, compare.progress);
		if (compare.stale) return C.stale;
		return '';
	});

	function worst(r: DayResult): StageStatus {
		const s = r.trace.stages.map((x) => x.status);
		return s.includes('error') ? 'error' : s.includes('warn') ? 'warn' : 'ok';
	}
	const rows = (r: DayResult) => tableNames.map((t) => count(r.tables[t].rows.length)).join(' · ');
	const show = (v: Cell) => (v === null ? 'NULL' : String(v));
	/** A row only one side has, in a few words: its values without the NULLs. */
	const summary = (values: Record<string, Cell>) => {
		const text = Object.values(values)
			.filter((v) => v !== null)
			.map(String)
			.join(' · ');
		return text.length > 80 ? `${text.slice(0, 79)}…` : text || 'NULL';
	};

	interface Item {
		table: string;
		team: string;
		what: string;
		a: string;
		b: string;
	}
	function items(d: Diff): Item[] {
		return [
			...d.cells.map((c) => ({ ...c, what: c.column, a: show(c.a), b: show(c.b) })),
			...d.onlyA.map((r) => ({ ...r, what: C.onlyA, a: summary(r.values), b: '–' })),
			...d.onlyB.map((r) => ({ ...r, what: C.onlyB, a: '–', b: summary(r.values) }))
		];
	}
	const day = $derived(results ? results.a[compare.day].trace.day : '');
	const detail = $derived(diffs[compare.day] ? items(diffs[compare.day]) : []);
</script>

{#snippet dot(s: StageStatus)}
	<span class="st st-{s}" aria-hidden="true"></span><span class="visually-hidden">
		{L.status[s]}:
	</span>
{/snippet}

<div class="compare">
	<p class="muted">{C.intro}</p>
	<div class="controls">
		<label class="pick">
			<span>{C.pickB}</span>
			<select
				value={compare.bId}
				onchange={(e) => compare.pickB(e.currentTarget.value)}
				disabled={compare.busy}
			>
				{#each options as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
			</select>
		</label>
		<Button onclick={() => compare.swap()} disabled={compare.busy}>⇄ {C.swap}</Button>
		<Button variant="primary" onclick={() => compare.run()} disabled={compare.busy}>
			{C.run}
		</Button>
		<span class="status" aria-live="polite">{status}</span>
	</div>

	{#if results}
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">{C.day}</th>
						<th scope="col">A</th>
						<th scope="col">B</th>
						<th scope="col">{C.differ}</th>
					</tr>
				</thead>
				<tbody>
					{#each results.a as a, i (a.trace.day)}
						{@const b = results.b[i]}
						{@const n = distance(diffs[i])}
						<tr class:picked={compare.day === i}>
							<th scope="row">
								<button
									class="day"
									aria-pressed={compare.day === i}
									onclick={() => (compare.day = i)}
								>
									{a.trace.day}
								</button>
							</th>
							<td>{@render dot(worst(a))}{rows(a)}</td>
							<td>{@render dot(worst(b))}{rows(b)}</td>
							<td class="num" class:same={n === 0}>{n === 0 ? C.same : count(n)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="muted small">{C.rows}</p>

		<h3>
			{detail.length ? fill(C.detail, { day, n: count(detail.length) }) : fill(C.none, { day })}
		</h3>
		{#if detail.length}
			<div class="scroll">
				<table class="diffs">
					<thead>
						<tr>
							<th scope="col">{L.timeline.table}</th>
							<th scope="col">{L.extractDetail.team}</th>
							<th scope="col">{C.value}</th>
							<th scope="col">A</th>
							<th scope="col">B</th>
						</tr>
					</thead>
					<tbody>
						{#each detail.slice(0, LIMIT) as d, i (i)}
							<tr>
								<td class="mono">{d.table}</td>
								<td>{d.team}</td>
								<td class="mono">{d.what}</td>
								<td>{d.a}</td>
								<td>{d.b}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if detail.length > LIMIT}
				<p class="muted small">{fill(C.more, { n: count(detail.length - LIMIT) })}</p>
			{/if}
		{/if}
	{/if}
</div>

<style>
	.compare {
		display: grid;
		gap: 0.75rem;
		min-width: 0;
	}
	.muted {
		color: var(--ink-2);
		margin: 0;
	}
	.small {
		font-size: 0.8rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
	}
	.pick {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--ink-2);
	}
	select {
		font: inherit;
		font-weight: 400;
		color: var(--ink);
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 0.3rem 0.5rem;
		max-width: 100%;
	}
	.status {
		font-size: 0.85rem;
		color: var(--ink-2);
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
		padding: 0.3rem 0.6rem;
		border-bottom: 1px solid var(--grid);
		white-space: nowrap;
	}
	thead th {
		color: var(--ink-2);
		font-weight: 600;
	}
	.diffs td:nth-child(4),
	.diffs td:nth-child(5) {
		white-space: normal;
	}
	.num {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.same {
		color: var(--ink-2);
		font-weight: 400;
	}
	.picked {
		background: var(--surface-2);
	}
	.day {
		font: inherit;
		font-family: var(--mono);
		background: none;
		border: 1px solid transparent;
		border-radius: 6px;
		padding: 0.1rem 0.35rem;
		color: var(--ink);
		cursor: pointer;
	}
	.day:hover,
	.day[aria-pressed='true'] {
		border-color: var(--accent);
	}
	.mono {
		font-family: var(--mono);
	}
	.st {
		display: inline-block;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		margin-right: 0.4rem;
		background: var(--good);
	}
	.st-warn {
		background: var(--series-4);
	}
	.st-error {
		background: var(--critical);
	}
	h3 {
		margin: 0.25rem 0 0;
		font-size: 1rem;
	}
</style>
