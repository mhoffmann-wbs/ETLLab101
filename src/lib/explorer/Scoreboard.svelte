<!--
	The scoreboard: the reference and every scenario (and the pipeline on the canvas, when it is none
	of them), each run over all days on the bench database and measured against the reference. A row
	puts its pipeline on the canvas; a cell does that and runs the canvas up to that day.
-->
<script lang="ts">
	import { tick } from 'svelte';
	import type { Lang } from '#lib/i18n/langs.ts';
	import Button from '#lib/ui/Button.svelte';
	import type { ScoreboardState } from './bench.svelte.ts';
	import type { ScoreRow } from './compare.ts';
	import { DAYS, getPreset, type Setup } from './presets.ts';
	import type { ExplorerSession } from './session.svelte.ts';
	import { fill, type Text } from './text.ts';

	let {
		board,
		session,
		L,
		lang,
		onuse
	}: {
		board: ScoreboardState;
		session: ExplorerSession;
		L: Text;
		lang: Lang;
		/** After a pipeline was put on the canvas (to bring the canvas into view). */
		onuse: () => void;
	} = $props();
	const S = $derived(L.scoreboard);
	const count = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

	function name(setup: Setup): string {
		if (setup.id === 'reference') return S.reference;
		if (setup.id === 'yours') return S.yours;
		return setup.title[lang];
	}

	const status = $derived.by(() => {
		if (board.error) return fill(S.failed, { error: board.error });
		if (board.progress) return fill(S.running, board.progress);
		if (board.stale) return S.stale;
		return '';
	});

	const onCanvas = (setup: Setup) =>
		JSON.stringify(setup.config) === JSON.stringify(session.config) &&
		JSON.stringify(setup.events) === JSON.stringify(session.events);

	/** Puts a row's pipeline on the canvas (a preset with its World), and runs up to a day. */
	async function use(setup: Setup, day?: number) {
		const preset = getPreset(setup.id);
		if (preset) session.applyPreset(preset);
		else if (setup.id !== 'yours') session.useConfig(setup.config);
		onuse();
		if (day === undefined) return;
		// Let the canvas start over on the new pipeline before running it.
		await tick();
		session.show(day);
	}

	function cell(d: ScoreRow['days'][number]) {
		if (d.distance === 0) return { icon: '✓', kind: 'match', text: S.match };
		if (d.empty) return { icon: '∅', kind: 'empty', text: S.empty };
		return {
			icon: count(d.distance),
			kind: 'differs',
			text: fill(S.differs, {
				n: count(d.distance),
				values: count(d.diff.cells.length),
				extra: count(d.diff.onlyA.length),
				missing: count(d.diff.onlyB.length)
			})
		};
	}
</script>

<div class="board">
	<p class="muted">{S.intro}</p>
	<div class="controls">
		<Button variant="primary" onclick={() => board.run(name)} disabled={board.busy}>
			{board.rows ? S.rerun : S.run}
		</Button>
		<span class="status" aria-live="polite">{status}</span>
	</div>

	{#if board.rows}
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">{S.setup}</th>
						{#each DAYS as day, i (day)}
							<th scope="col" class="c">
								{fill(L.timeline.day, { n: i + 1 })}<br /><span class="date">{day}</span>
							</th>
						{/each}
						<th scope="col" class="c">{S.score}</th>
						<th scope="col" class="c">{S.off}</th>
						<th scope="col" class="c">{S.requests}</th>
					</tr>
				</thead>
				<tbody>
					{#each board.rows as row (row.setup.id)}
						{@const current = onCanvas(row.setup)}
						<tr class:current>
							<th scope="row" class="setup">
								<span class="name">{name(row.setup)}</span>
								{#if row.setup.id === 'reference'}
									<span class="note">{S.referenceNote}</span>
								{/if}
								{#if current}
									<span class="chip">{S.inUse}</span>
								{:else}
									<button class="link" onclick={() => use(row.setup)}>{S.use}</button>
								{/if}
							</th>
							{#each row.days as d, i (i)}
								{@const c = cell(d)}
								<td class="c">
									<button
										class="score {c.kind}"
										title={c.text}
										aria-label={`${name(row.setup)}, ${DAYS[i]}: ${c.text}`}
										onclick={() => use(row.setup, i)}
									>
										{c.icon}
									</button>
								</td>
							{/each}
							<td class="c num">{row.right} / {DAYS.length}</td>
							<td class="c num">{count(row.off)}</td>
							<td class="c num">{count(row.requests)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<ul class="legend">
			<li><span class="score match" aria-hidden="true">✓</span> {S.legendMatch}</li>
			<li><span class="score differs" aria-hidden="true">12</span> {S.legendDiffers}</li>
			<li><span class="score empty" aria-hidden="true">∅</span> {S.legendEmpty}</li>
		</ul>
	{/if}
</div>

<style>
	.board {
		display: grid;
		gap: 0.75rem;
		min-width: 0;
	}
	.muted {
		color: var(--ink-2);
		margin: 0;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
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
		padding: 0.3rem 0.5rem;
		border-bottom: 1px solid var(--grid);
		text-align: left;
	}
	thead th {
		color: var(--ink-2);
		font-weight: 600;
		white-space: nowrap;
	}
	.c {
		text-align: center;
	}
	.date {
		font-family: var(--mono);
		font-weight: 400;
		font-size: 0.75rem;
	}
	.setup {
		font-weight: 400;
		min-width: 12rem;
	}
	.name {
		font-weight: 600;
		margin-right: 0.4rem;
	}
	.note {
		color: var(--ink-2);
		font-size: 0.8rem;
		margin-right: 0.4rem;
	}
	.chip {
		font-size: 0.75rem;
		color: var(--ink-2);
		border: 1px dashed var(--axis);
		border-radius: 999px;
		padding: 0 0.5rem;
		white-space: nowrap;
	}
	.link {
		font: inherit;
		font-size: 0.8rem;
		background: none;
		border: none;
		padding: 0;
		color: var(--series-1-ink);
		text-decoration: underline;
		cursor: pointer;
	}
	.current {
		background: var(--surface-2);
	}
	.score {
		display: inline-block;
		min-width: 2.6rem;
		font: inherit;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		border-radius: 6px;
		border: 1px solid var(--border);
		padding: 0.1rem 0.4rem;
		background: var(--surface);
		color: var(--ink);
	}
	button.score {
		cursor: pointer;
	}
	button.score:hover {
		border-color: var(--accent);
	}
	.match {
		color: var(--good);
	}
	.differs {
		border-color: var(--series-4);
	}
	.empty {
		color: var(--critical);
	}
	.num {
		font-variant-numeric: tabular-nums;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.25rem;
		list-style: none;
		margin: 0;
		padding: 0;
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.legend .score {
		min-width: 0;
		font-size: 0.75rem;
	}
</style>
