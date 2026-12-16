<!--
	The grid builder: the table's HTML rows on the left, the grid your code builds on the right. Step
	through the cells one by one (or click a cell) and watch each one land in the next free slot of its
	row and fill every slot its rowspan covers. "Ignore spans" and the East rowspan show what breaks.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { placeCells } from '#lib/etl/html/grid.ts';
	import Button from '#lib/ui/Button.svelte';
	import NumberInput from '#lib/ui/NumberInput.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { teamRows } from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			spans: 'Spans',
			respect: 'respected',
			ignore: 'ignored',
			eastSpan: 'rowspan of “East”',
			step: 'Next cell',
			back: 'Back',
			play: 'Play',
			pause: 'Pause',
			all: 'All cells',
			reset: 'Start over',
			progress: 'Cell {n} of {total}',
			html: 'The HTML: cells per row',
			htmlHint: 'Click a cell to place everything up to it.',
			grid: 'The grid your code builds',
			gridHint: 'Solid: where a cell starts. Light: a copy made by its rowspan.',
			placed: '{cell} goes to row {row}, column {col}',
			skipped: 'Column {cols} of this row is already filled from above, so it moves right.',
			skippedMany: 'Columns {cols} of this row are already filled from above, so it moves right.',
			covers: 'Its rowspan copies it into {n} slots below.',
			dropped: 'No free slot left in row {row}: “{cell}” is dropped.',
			start: 'Press “Next cell” to place the first cell.',
			rows: 'The rows you get (columns 0, 1, 2)',
			wrong: '{n} of {total} rows are wrong.',
			right: 'Every team is next to its conference and division.',
			pending: 'Place all cells to see the rows.',
			truncated:
				'The first 8 rows of the real table, 4 of its 8 columns. On the page, the AFC cell spans all 16 AFC teams.',
			empty: 'empty',
			rowCol: 'row / column',
			and: 'and'
		},
		de: {
			spans: 'Spans',
			respect: 'beachtet',
			ignore: 'ignoriert',
			eastSpan: 'rowspan von „East“',
			step: 'Nächste Zelle',
			back: 'Zurück',
			play: 'Abspielen',
			pause: 'Pause',
			all: 'Alle Zellen',
			reset: 'Neu starten',
			progress: 'Zelle {n} von {total}',
			html: 'Das HTML: Zellen je Zeile',
			htmlHint: 'Klicke eine Zelle an, um alles bis zu ihr einzusetzen.',
			grid: 'Das Raster, das dein Code baut',
			gridHint: 'Kräftig: Hier beginnt eine Zelle. Hell: eine Kopie durch ihren rowspan.',
			placed: '{cell} kommt in Zeile {row}, Spalte {col}',
			skipped: 'Spalte {cols} dieser Zeile ist schon von oben belegt, also rückt sie nach rechts.',
			skippedMany:
				'Die Spalten {cols} dieser Zeile sind schon von oben belegt, also rückt sie nach rechts.',
			covers: 'Ihr rowspan kopiert sie in {n} Felder darunter.',
			dropped: 'In Zeile {row} ist kein Feld mehr frei: „{cell}“ fällt weg.',
			start: 'Klicke auf „Nächste Zelle“, um die erste Zelle einzusetzen.',
			rows: 'Die Zeilen, die du bekommst (Spalten 0, 1, 2)',
			wrong: '{n} von {total} Zeilen sind falsch.',
			right: 'Jedes Team steht neben seiner Conference und Division.',
			pending: 'Setze alle Zellen ein, um die Zeilen zu sehen.',
			truncated:
				'Die ersten 8 Zeilen der echten Tabelle, 4 ihrer 8 Spalten. Auf der Seite umfasst die AFC-Zelle alle 16 AFC-Teams.',
			empty: 'leer',
			rowCol: 'Zeile / Spalte',
			and: 'und'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));
	/** 0 · 0 and 1 · 0, 1 and 2 */
	const list = (items: number[]) =>
		items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${L.and} ${items.at(-1)}`;

	let spans = $state<'respect' | 'ignore'>('respect');
	let eastSpan = $state(4);
	let step = $state(0);
	let playing = $state(false);

	const span = $derived(Math.min(4, Math.max(1, Math.round(eastSpan || 1))));
	const rows = $derived(teamRows(span));
	const grid = $derived(placeCells(rows, { spans: spans === 'respect' }));
	const expected = $derived(placeCells(teamRows(4)));

	/** Flat index of each cell in document order: the order the algorithm places them. */
	const offsets = $derived(
		rows.map((_, r) => rows.slice(0, r).reduce((n, row) => n + row.length, 0))
	);
	const total = $derived(rows.reduce((n, row) => n + row.length, 0));
	const flat = (r: number, k: number) => offsets[r] + k;

	// A changed setting starts the placement over.
	$effect(() => {
		void grid;
		step = 0;
		playing = false;
	});

	$effect(() => {
		if (!playing) return;
		const timer = setInterval(() => {
			if (step >= total) playing = false;
			else step++;
		}, 650);
		return () => clearInterval(timer);
	});

	/** The cell placed last (the one being explained), as [row, cell]. */
	const current = $derived.by(() => {
		if (step === 0) return null;
		const i = step - 1;
		const r = offsets.findLastIndex((o) => o <= i);
		return [r, i - offsets[r]] as const;
	});

	const where = $derived.by(() => {
		if (!current) return null;
		const [r, k] = current;
		const isDropped = grid.dropped.some((d) => d.row === r && d.cell === k);
		let col = -1;
		let copies = 0;
		grid.slots.forEach((row) =>
			row.forEach((slot, j) => {
				if (slot?.row !== r || slot.cell !== k) return;
				if (slot.origin) col = j;
				else copies++;
			})
		);
		// Slots of this row filled from above that the cell had to skip.
		const prevEnd = (() => {
			for (let j = col - 1; j >= 0; j--) {
				const s = grid.slots[r][j];
				if (s && s.row === r) return j;
			}
			return -1;
		})();
		const skipped: number[] = [];
		for (let j = prevEnd + 1; j < col; j++) {
			if (grid.slots[r][j] && grid.slots[r][j]!.row < r) skipped.push(j);
		}
		return { r, k, col, copies, skipped, isDropped };
	});

	const visible = (r: number, k: number) => flat(r, k) < step;

	/** Spanning cells get a colour of their own, so their copies are easy to follow. */
	const colours = $derived.by(() => {
		const map: Record<string, number> = {};
		let n = 0;
		rows.forEach((row, r) =>
			row.forEach((cell, k) => {
				if (cell.rowspan > 1 || cell.colspan > 1) map[`${r}/${k}`] = (n++ % 4) + 1;
			})
		);
		return map;
	});
	const colourOf = (r: number, k: number): number | undefined => colours[`${r}/${k}`];

	const result = $derived(
		grid.slots.slice(1).map((row, i) => {
			const got = [0, 1, 2].map((j) => row[j]?.value ?? null);
			const want = [0, 1, 2].map((j) => expected.slots[i + 1][j]?.value ?? null);
			return { got, ok: got.every((v, j) => v === want[j]) };
		})
	);
	const wrong = $derived(result.filter((r) => !r.ok).length);

	function jump(r: number, k: number) {
		playing = false;
		step = flat(r, k) + 1;
	}

	function attrs(cell: { rowspan: number; colspan: number }) {
		return (
			(cell.rowspan > 1 ? ` rowspan="${cell.rowspan}"` : '') +
			(cell.colspan > 1 ? ` colspan="${cell.colspan}"` : '')
		);
	}

	const code = $derived(python({ spans: spans === 'respect', eastSpan: span }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.spans}
			bind:value={spans}
			options={[
				{ value: 'respect', label: L.respect },
				{ value: 'ignore', label: L.ignore }
			]}
		/>
		<div class="span-input">
			<NumberInput label={L.eastSpan} bind:value={eastSpan} min={1} max={4} />
		</div>
	</div>

	<div class="player">
		<Button
			onclick={() => ((playing = false), (step = Math.max(0, step - 1)))}
			disabled={step === 0}
		>
			← {L.back}
		</Button>
		<Button
			variant="primary"
			onclick={() => ((playing = false), (step = Math.min(total, step + 1)))}
			disabled={step >= total}
		>
			{L.step} →
		</Button>
		<Button onclick={() => (step >= total ? ((step = 0), (playing = true)) : (playing = !playing))}>
			{playing ? L.pause : L.play}
		</Button>
		<Button onclick={() => ((playing = false), (step = total))} disabled={step >= total}>
			{L.all}
		</Button>
		<Button onclick={() => ((playing = false), (step = 0))} disabled={step === 0}>{L.reset}</Button>
		<span class="progress">{fill(L.progress, { n: step, total })}</span>
	</div>

	<p class="explain" aria-live="polite">
		{#if !where}
			{L.start}
		{:else if where.isDropped}
			{fill(L.dropped, { row: where.r, cell: rows[where.r][where.k].value })}
		{:else}
			<strong>
				{fill(L.placed, {
					cell: `“${rows[where.r][where.k].value}”`,
					row: where.r,
					col: where.col
				})}.
			</strong>
			{#if where.skipped.length}
				{fill(where.skipped.length > 1 ? L.skippedMany : L.skipped, { cols: list(where.skipped) })}
			{/if}
			{#if where.copies}
				{fill(L.covers, { n: where.copies })}
			{/if}
		{/if}
	</p>

	<div class="views">
		<section class="html">
			<h3>{L.html}</h3>
			<p class="hint">{L.htmlHint}</p>
			<ol class="trs">
				{#each rows as row, r (r)}
					<li>
						<span class="idx">{r}</span>
						<code class="tag">&lt;tr&gt;</code>
						{#each row as cell, k (k)}
							{@const c = colourOf(r, k)}
							<button
								type="button"
								class="chip"
								class:placed={visible(r, k)}
								class:current={where?.r === r && where?.k === k}
								class:coloured={c !== undefined}
								style:--c={c ? `var(--series-${c})` : undefined}
								onclick={() => jump(r, k)}
							>
								<code>&lt;{cell.header ? 'th' : 'td'}{attrs(cell)}&gt;</code>{cell.value}
							</button>
						{/each}
					</li>
				{/each}
			</ol>
		</section>

		<section class="grid-view">
			<h3>{L.grid}</h3>
			<p class="hint">{L.gridHint}</p>
			<div class="grid" style:--cols={grid.cols} role="table" aria-label={L.grid}>
				<div class="row" role="row">
					<span class="corner" role="columnheader">
						<span class="visually-hidden">{L.rowCol}</span>
					</span>
					{#each Array.from({ length: grid.cols }, (_, j) => j) as j (j)}
						<span class="colhead" role="columnheader">{j}</span>
					{/each}
				</div>
				{#each grid.slots as row, r (r)}
					<div class="row" role="row">
						<span class="rowhead" role="rowheader">{r}</span>
						{#each row as slot, j (j)}
							{@const shown = slot !== null && visible(slot.row, slot.cell)}
							{@const c = slot ? colourOf(slot.row, slot.cell) : undefined}
							<span
								role="cell"
								class="slot"
								class:filled={shown}
								class:origin={shown && slot?.origin}
								class:copy={shown && !slot?.origin}
								class:coloured={shown && c !== undefined}
								class:current={shown && where?.r === slot?.row && where?.k === slot?.cell}
								class:skipped={where?.r === r && where.skipped.includes(j)}
								style:--c={c ? `var(--series-${c})` : undefined}
							>
								{#if shown}{slot?.value}{:else}<span class="visually-hidden">{L.empty}</span>{/if}
							</span>
						{/each}
					</div>
				{/each}
			</div>
		</section>
	</div>

	<section class="result">
		<h3>{L.rows}</h3>
		<table>
			<thead>
				<tr>
					<th scope="col">#</th>
					<th scope="col">conference</th>
					<th scope="col">division</th>
					<th scope="col">team_name</th>
					<th scope="col"><span class="visually-hidden">ok</span></th>
				</tr>
			</thead>
			<tbody>
				{#each result as row, i (i)}
					<tr class:bad={step >= total && !row.ok}>
						<td class="idx">{i + 1}</td>
						{#each row.got as value, j (j)}
							{@const slot = grid.slots[i + 1][j]}
							<td>
								{#if slot && visible(slot.row, slot.cell)}{value}{:else if step >= total}None{/if}
							</td>
						{/each}
						<td>
							{#if step >= total}{row.ok ? '✓' : '✗'}{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<p class="verdict" class:bad={step >= total && wrong > 0}>
			{#if step < total}
				{L.pending}
			{:else if wrong}
				{fill(L.wrong, { n: wrong, total: result.length })}
			{:else}
				{L.right}
			{/if}
		</p>
		<p class="note">{L.truncated}</p>
	</section>
</div>

<PythonPanel {code} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 1rem;
	}
	.controls,
	.player {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1rem;
		align-items: center;
	}
	.span-input {
		width: 11rem;
	}
	.progress {
		color: var(--ink-2);
		font-size: 0.9rem;
		font-variant-numeric: tabular-nums;
	}
	.explain {
		margin: 0;
		min-height: 3em;
		color: var(--ink);
	}
	.views {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1rem;
	}
	@media (max-width: 760px) {
		.views {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	.hint,
	.note {
		margin: 0.2rem 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.trs {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.3rem;
	}
	.trs li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;
	}
	.idx {
		color: var(--muted);
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		min-width: 1.1em;
	}
	.tag {
		color: var(--ink-2);
		font-size: 0.75rem;
	}
	.chip {
		font: inherit;
		font-size: 0.8rem;
		padding: 0.15rem 0.4rem;
		border-radius: 5px;
		border: 1px dashed var(--axis);
		background: var(--surface);
		color: var(--ink-2);
		cursor: pointer;
		text-align: left;
	}
	.chip code {
		font-size: 0.72rem;
		color: var(--ink-2);
		margin-right: 0.25rem;
	}
	.chip.placed {
		border-style: solid;
		border-color: var(--border);
		color: var(--ink);
		background: var(--surface-2);
	}
	.chip.placed.coloured {
		background: color-mix(in srgb, var(--c) 28%, var(--surface));
	}
	.chip.current,
	.slot.current {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.grid {
		display: grid;
		gap: 3px;
		font-size: 0.78rem;
	}
	.row {
		display: grid;
		grid-template-columns: 1.4em repeat(var(--cols), minmax(0, 1fr));
		gap: 3px;
	}
	.colhead,
	.rowhead {
		color: var(--muted);
		font-variant-numeric: tabular-nums;
		text-align: center;
		font-size: 0.75rem;
	}
	.slot {
		min-height: 1.9em;
		padding: 0.2rem 0.3rem;
		border-radius: 4px;
		border: 1px dashed var(--axis);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--ink);
		transition:
			background-color 0.25s,
			border-color 0.25s;
	}
	.slot.filled {
		border: 1px solid var(--border);
		background: var(--surface-2);
	}
	.slot.coloured.origin {
		background: color-mix(in srgb, var(--c) 32%, var(--surface));
		font-weight: 600;
	}
	.slot.coloured.copy {
		background: color-mix(in srgb, var(--c) 12%, var(--surface));
		color: var(--ink-2);
	}
	.slot.skipped {
		outline: 2px dashed var(--critical);
		outline-offset: -2px;
	}
	.result table {
		border-collapse: collapse;
		font-size: 0.85rem;
		width: 100%;
	}
	.result th,
	.result td {
		text-align: left;
		padding: 0.25rem 0.5rem;
		border-bottom: 1px solid var(--grid);
	}
	.result th {
		font-family: var(--mono);
		font-weight: 600;
		color: var(--ink-2);
	}
	.result tr.bad td {
		color: var(--critical);
	}
	.verdict {
		margin: 0.5rem 0 0;
		font-weight: 600;
	}
	.verdict.bad {
		color: var(--critical);
	}
	@media (prefers-reduced-motion: reduce) {
		.slot {
			transition: none;
		}
	}
</style>
