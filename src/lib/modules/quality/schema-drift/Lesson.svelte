<!--
	Pick a step from one snapshot day to the next. The fingerprint of the source's shape (the teams
	table's caption and headers, the infobox class, the infobox labels) is compared item by item; a change
	in a part the extractor relies on (checkboxes) is an alarm, any other change a note. Below, the NULLs
	per column of the reference pipeline's rows on both days; a column whose count moved by at least the
	threshold is flagged. The Python panel computes the new fingerprint with requests + BeautifulSoup and
	compares it with the saved one. Facts are pinned in schema-drift.test.ts.
-->
<script lang="ts">
	import { browserContext, loadSnapshotIndex, snapshotPage } from '#lib/etl/browser.ts';
	import type { RunContext } from '#lib/etl/pipeline.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import Slider from '#lib/ui/Slider.svelte';
	import {
		PROFILE,
		STEPS,
		diff,
		fingerprint,
		itemIds,
		profile,
		type Day,
		type Fingerprint,
		type ItemId,
		type Profile
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			step: 'From the last run to today',
			relies: 'Your extractor relies on',
			item: {
				caption: 'the table’s caption',
				headers: 'the table’s header names',
				infoboxClass: 'the infobox-header class',
				labels: 'the infobox labels'
			} satisfies Record<ItemId, string>,
			itemShort: {
				caption: 'Caption',
				headers: 'Header names',
				infoboxClass: 'Pages with infobox-header',
				labels: 'Infobox labels'
			} satisfies Record<ItemId, string>,
			loading: 'Reading 66 pages and running the pipeline on both days …',
			failedToRun: 'Could not read the pages: {error}',
			shape: 'The source’s shape',
			col: { item: 'Part', from: 'Last run', to: 'Today', status: 'Status' },
			status: { same: 'same', note: 'note', alarm: 'ALARM' },
			added: 'new',
			removed: 'gone',
			count: '{n} labels',
			profile: 'The output: NULLs per column (reference pipeline, 32 rows a day)',
			threshold: 'Flag a column when its NULLs move by at least',
			rows: '{n} rows',
			pcol: { column: 'Column', from: 'Last run', to: 'Today', delta: 'Change' },
			flag: 'moved',
			summary: {
				alarms: '{n} alarm(s) in parts your extractor relies on',
				notes: '{n} note(s) elsewhere',
				quiet: 'The shape is the same',
				moved: '{n} column(s) moved in the output',
				still: 'no column moved by {t} or more'
			},
			onlyMoved: 'Show only the columns that changed',
			pyHint:
				'The same comparison in Python: the new fingerprint from the pages of {to}, the old one saved after {from}.'
		},
		de: {
			step: 'Vom letzten Lauf zu heute',
			relies: 'Dein Extraktor verlässt sich auf',
			item: {
				caption: 'die Beschriftung der Tabelle',
				headers: 'die Spaltennamen der Tabelle',
				infoboxClass: 'die Klasse infobox-header',
				labels: 'die Labels der Infobox'
			} satisfies Record<ItemId, string>,
			itemShort: {
				caption: 'Beschriftung',
				headers: 'Spaltennamen',
				infoboxClass: 'Seiten mit infobox-header',
				labels: 'Infobox-Labels'
			} satisfies Record<ItemId, string>,
			loading: 'Liest 66 Seiten und führt die Pipeline an beiden Tagen aus …',
			failedToRun: 'Die Seiten konnten nicht gelesen werden: {error}',
			shape: 'Die Form der Quelle',
			col: { item: 'Teil', from: 'Letzter Lauf', to: 'Heute', status: 'Status' },
			status: { same: 'gleich', note: 'Hinweis', alarm: 'ALARM' },
			added: 'neu',
			removed: 'weg',
			count: '{n} Labels',
			profile: 'Die Ausgabe: NULLs je Spalte (Referenz-Pipeline, 32 Zeilen pro Tag)',
			threshold: 'Markiere eine Spalte, wenn sich ihre NULLs mindestens so stark ändern:',
			rows: '{n} Zeilen',
			pcol: { column: 'Spalte', from: 'Letzter Lauf', to: 'Heute', delta: 'Änderung' },
			flag: 'bewegt',
			summary: {
				alarms: '{n} Alarm(e) in Teilen, auf die sich dein Extraktor verlässt',
				notes: '{n} Hinweis(e) anderswo',
				quiet: 'Die Form ist gleich',
				moved: '{n} Spalte(n) in der Ausgabe bewegt',
				still: 'keine Spalte hat sich um {t} oder mehr bewegt'
			},
			onlyMoved: 'Nur die Spalten zeigen, die sich geändert haben',
			pyHint:
				'Derselbe Vergleich in Python: der neue Fingerabdruck aus den Seiten vom {to}, der alte nach dem {from} gespeichert.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let stepIndex = $state(3);
	let reliesOn = $state<ItemId[]>(['headers', 'labels']);
	let threshold = $state(8);
	let onlyMoved = $state(false);
	let error = $state<string | null>(null);
	let data = $state<Partial<Record<Day, { fp: Fingerprint; pr: Profile; teams: string[] }>>>({});

	const step = $derived(STEPS[stepIndex]);

	let ctx: Promise<RunContext> | null = null;
	function context() {
		ctx ??= browserContext('sqlite', [], 'lessons').then(async (c) => {
			await c.db.reset();
			return c;
		});
		return ctx;
	}

	/** Days being read now (not state: nothing renders from it). */
	const pending: Partial<Record<Day, true>> = {};
	async function ensure(day: Day) {
		if (data[day] || pending[day]) return;
		pending[day] = true;
		try {
			const index = await loadSnapshotIndex();
			const teams = index.days.find((d) => d.day === day)?.teams ?? [];
			const fp = await fingerprint(teams, (url) => snapshotPage(day, url));
			const pr = await profile(day, await context());
			data[day] = { fp, pr, teams };
		} catch (e) {
			ctx = null;
			error = e instanceof Error ? e.message : String(e);
		} finally {
			delete pending[day];
		}
	}

	$effect(() => {
		const { from, to } = step;
		error = null;
		void ensure(from).then(() => ensure(to));
	});

	const a = $derived(data[step.from]);
	const b = $derived(data[step.to]);

	const items = $derived(
		a && b
			? diff(a.fp, b.fp, b.teams.length).map((d) => ({
					...d,
					status: !d.changed
						? ('same' as const)
						: reliesOn.includes(d.item)
							? ('alarm' as const)
							: ('note' as const)
				}))
			: []
	);
	const columns = $derived(
		a && b
			? PROFILE.map(({ table, column }) => {
					const key = `${table}.${column}`;
					const delta = b.pr.nulls[key] - a.pr.nulls[key];
					return {
						key,
						from: a.pr.nulls[key],
						to: b.pr.nulls[key],
						delta,
						flagged: Math.abs(delta) >= threshold
					};
				})
			: []
	);
	const shownColumns = $derived(onlyMoved ? columns.filter((c) => c.delta !== 0) : columns);

	const summary = $derived.by(() => {
		if (!a || !b) return null;
		const alarms = items.filter((i) => i.status === 'alarm').length;
		const notes = items.filter((i) => i.status === 'note').length;
		const moved = columns.filter((c) => c.flagged).length;
		return {
			alarms,
			shape:
				alarms + notes === 0
					? L.summary.quiet
					: [
							alarms ? fill(L.summary.alarms, { n: alarms }) : '',
							notes ? fill(L.summary.notes, { n: notes }) : ''
						]
							.filter(Boolean)
							.join(', '),
			output: moved ? fill(L.summary.moved, { n: moved }) : fill(L.summary.still, { t: threshold })
		};
	});

	const code = $derived(
		a && b ? python({ from: step.from, to: step.to, last: a.fp, teams: b.teams, reliesOn }) : null
	);
	const year = (d: string) => d.slice(0, 4);
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.step}
			options={STEPS.map((s, i) => ({ value: i, label: `${year(s.from)} → ${year(s.to)}` }))}
			bind:value={stepIndex}
		/>
		<fieldset class="relies">
			<legend>{L.relies}</legend>
			{#each itemIds as id (id)}
				<label class="check">
					<input type="checkbox" value={id} bind:group={reliesOn} />
					{L.item[id]}
				</label>
			{/each}
		</fieldset>
	</div>

	<p class="status" aria-live="polite">
		{#if error}
			{fill(L.failedToRun, { error })}
		{:else if !summary}
			{L.loading}
		{:else}
			<strong>{step.from} → {step.to}:</strong>
			<span class:alarm={summary.alarms > 0}>{summary.shape}</span>; {summary.output}.
		{/if}
	</p>

	{#if a && b}
		<section>
			<h3>{L.shape}</h3>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label={L.shape} tabindex="0">
				<table>
					<thead>
						<tr>
							<th scope="col">{L.col.item}</th>
							<th scope="col">{L.col.from} <span class="day">{step.from}</span></th>
							<th scope="col">{L.col.to} <span class="day">{step.to}</span></th>
							<th scope="col">{L.col.status}</th>
						</tr>
					</thead>
					<tbody>
						{#each items as d (d.item)}
							<tr class={d.status}>
								<th scope="row">
									{L.itemShort[d.item]}
									{#if reliesOn.includes(d.item)}<span class="relied" aria-hidden="true">
											●
										</span>{/if}
								</th>
								{#if d.item === 'labels'}
									<td>{fill(L.count, { n: d.from })}</td>
									<td>
										{fill(L.count, { n: d.to })}
										{#if d.changed}
											<ul class="chips">
												{#each d.added as x (x)}<li class="add">
														<span class="visually-hidden">{L.added}:</span>+ {x}
													</li>{/each}
												{#each d.removed as x (x)}<li class="rem">
														<span class="visually-hidden">{L.removed}:</span>− {x}
													</li>{/each}
											</ul>
										{/if}
									</td>
								{:else if d.item === 'headers'}
									<td class="list">{d.from}</td>
									<td class="list">
										{d.to}
										{#if d.changed}
											<ul class="chips">
												{#each d.added as x (x)}<li class="add">
														<span class="visually-hidden">{L.added}:</span>+ {x}
													</li>{/each}
												{#each d.removed as x (x)}<li class="rem">
														<span class="visually-hidden">{L.removed}:</span>− {x}
													</li>{/each}
											</ul>
										{/if}
									</td>
								{:else}
									<td>{d.from}</td>
									<td>{d.to}</td>
								{/if}
								<td class="st"><span class="badge {d.status}">{L.status[d.status]}</span></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section>
			<h3>{L.profile}</h3>
			<div class="pcontrols">
				<Slider
					label={L.threshold}
					bind:value={threshold}
					min={1}
					max={32}
					format={(v) => fill(L.rows, { n: v })}
				/>
				<label class="check">
					<input type="checkbox" bind:checked={onlyMoved} />
					{L.onlyMoved}
				</label>
			</div>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" aria-label={L.profile} tabindex="0">
				<table class="profile">
					<thead>
						<tr>
							<th scope="col">{L.pcol.column}</th>
							<th scope="col" class="num">{L.pcol.from}</th>
							<th scope="col" class="num">{L.pcol.to}</th>
							<th scope="col" class="num">{L.pcol.delta}</th>
						</tr>
					</thead>
					<tbody>
						{#each shownColumns as c (c.key)}
							<tr class:flagged={c.flagged}>
								<th scope="row"><code>{c.key}</code></th>
								<td class="num">{c.from}</td>
								<td class="num">{c.to}</td>
								<td class="num">
									{c.delta > 0 ? '+' : ''}{c.delta}
									{#if c.flagged}<span class="badge moved">{L.flag}</span>{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</div>

{#if code}
	<p class="hint">{fill(L.pyHint, { from: step.from, to: step.to })}</p>
	<PythonPanel {code} day={step.to} />
{/if}

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
	}
	.controls {
		display: grid;
		gap: 0.8rem;
	}
	.relies {
		border: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1.2rem;
	}
	.relies legend {
		font-weight: 600;
		color: var(--ink);
		padding: 0;
		margin-bottom: 0.3rem;
	}
	.check {
		display: flex;
		gap: 0.4rem;
		align-items: center;
		color: var(--ink);
	}
	.check input {
		accent-color: var(--accent);
	}
	.status {
		margin: 0;
		color: var(--ink);
		font-size: 0.92rem;
	}
	.status .alarm {
		color: var(--critical);
		font-weight: 600;
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	section {
		min-width: 0;
	}
	.scroll {
		overflow-x: auto;
		position: relative;
	}
	table {
		border-collapse: collapse;
		font-size: 0.85rem;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		padding: 0.35rem 0.5rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
		vertical-align: top;
	}
	thead th {
		font-weight: 600;
		color: var(--ink-2);
	}
	tbody th {
		font-weight: 600;
		white-space: nowrap;
	}
	.day {
		display: block;
		font-weight: 400;
		font-size: 0.75rem;
	}
	.list {
		min-width: 12rem;
	}
	.relied {
		color: var(--accent);
		font-size: 0.7rem;
		vertical-align: 0.15em;
	}
	tr.alarm {
		background: color-mix(in srgb, var(--critical) 8%, var(--surface));
	}
	.badge {
		display: inline-block;
		padding: 0 0.45rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
		border: 1px solid var(--ink-2);
		color: var(--ink-2);
		white-space: nowrap;
	}
	.badge.note {
		border-color: var(--ink);
		color: var(--ink);
		border-style: dashed;
	}
	.badge.alarm {
		border: 2px solid var(--critical);
		color: var(--critical);
	}
	.chips {
		list-style: none;
		margin: 0.35rem 0 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}
	.chips li {
		padding: 0 0.4rem;
		border-radius: 4px;
		font-size: 0.78rem;
		white-space: nowrap;
	}
	.chips .add {
		border: 1px solid var(--good);
	}
	.chips .rem {
		border: 1px dashed var(--critical);
		text-decoration: line-through;
	}
	.pcontrols {
		display: grid;
		gap: 0.5rem;
		margin-bottom: 0.6rem;
		max-width: 32rem;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.profile .badge {
		margin-left: 0.3rem;
	}
	/* a column that moved is worth a look, not necessarily worse: accent, not red */
	tr.flagged {
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
	}
	.badge.moved {
		border: 2px solid var(--accent);
		color: var(--ink);
	}
	.hint {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0.3rem 0 0;
	}
</style>
