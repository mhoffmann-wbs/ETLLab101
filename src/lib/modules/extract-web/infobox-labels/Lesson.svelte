<!--
	The label mapper: the infobox of the Patriots page as label and value rows on the left, the record your
	code builds on the right. A row's chip shows which field its label maps to, or "unknown label". Switch
	the day (2024 / 2026) and the label set (today's labels / alias list) and see which fields turn None.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { snapshotPage } from '#lib/etl/browser.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		DAYS,
		LABEL_SETS,
		RECORD_FIELDS,
		URL,
		diagnose,
		infoboxView,
		teamRecord,
		truncate,
		type Day,
		type LabelSet
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			day: 'Page of',
			labelSet: 'Labels',
			today: 'today’s labels',
			aliases: 'alias list',
			loading: 'Loading the pages …',
			missing: 'This page is not in the snapshot.',
			rows: 'The infobox: label → value',
			rowsHint: 'Hover a row to see the field it fills.',
			label: 'Label',
			value: 'Value',
			maps: 'Maps to',
			unknown: 'unknown label',
			record: 'The record your code builds',
			recordHint: 'Nine of the fields from the infobox.',
			field: 'Field',
			none: 'None',
			filled: 'found',
			drift: 'Drift warning: labels the mapping does not know',
			noUnknown: 'No unknown labels.',
			clean: 'Every field has a value.',
			summary: '{n} fields are None.',
			renamed: '{n} because their labels are unknown: {list}.',
			absent: '{list}: no row on the page has a label for it, so no alias can find it.',
			absentMany: '{list}: no row on the page has a label for them, so no alias can find them.'
		},
		de: {
			day: 'Seite vom',
			labelSet: 'Labels',
			today: 'heutige Labels',
			aliases: 'Alias-Liste',
			loading: 'Lade die Seiten …',
			missing: 'Diese Seite ist nicht im Snapshot.',
			rows: 'Die Infobox: Label → Wert',
			rowsHint: 'Fahre über eine Zeile, um das Feld zu sehen, das sie füllt.',
			label: 'Label',
			value: 'Wert',
			maps: 'Wird zu',
			unknown: 'unbekanntes Label',
			record: 'Der Datensatz, den dein Code baut',
			recordHint: 'Neun der Felder aus der Infobox.',
			field: 'Feld',
			none: 'None',
			filled: 'gefunden',
			drift: 'Drift-Warnung: Labels, die die Zuordnung nicht kennt',
			noUnknown: 'Keine unbekannten Labels.',
			clean: 'Jedes Feld hat einen Wert.',
			summary: '{n} Felder sind None.',
			renamed: '{n} weil ihre Labels unbekannt sind: {list}.',
			absent: '{list}: Keine Zeile der Seite hat ein Label dafür, also kann kein Alias es finden.',
			absentMany:
				'{list}: Keine Zeile der Seite hat ein Label dafür, also kann kein Alias sie finden.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let day = $state<Day>('2024-09-01');
	let labelSet = $state<LabelSet>('today');
	let pages = $state<Record<string, Document | null> | null>(null);
	let hot = $state<string | null>(null);

	$effect(() => {
		let alive = true;
		Promise.all(DAYS.map((d) => snapshotPage(d, URL))).then((docs) => {
			if (alive) pages = Object.fromEntries(DAYS.map((d, i) => [d, docs[i]]));
		});
		return () => (alive = false);
	});

	const labels = $derived(LABEL_SETS[labelSet]);
	const doc = $derived(pages?.[day] ?? null);
	const rows = $derived(doc ? infoboxView(doc, labels) : []);
	const result = $derived(doc ? teamRecord(doc, day, labels) : null);
	const diagnosis = $derived(result ? diagnose(result.record, rows) : null);

	const code = $derived(python({ labels: labelSet }));
	const quote = (s: string[]) => s.map((x) => (lang === 'de' ? `„${x}“` : `“${x}”`)).join(', ');
	const names = (fields: string[]) => fields.join(', ');
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.day}
			bind:value={day}
			options={DAYS.map((d) => ({ value: d, label: d.slice(0, 4) }))}
		/>
		<SegmentedControl
			label={L.labelSet}
			bind:value={labelSet}
			options={[
				{ value: 'today', label: L.today },
				{ value: 'aliases', label: L.aliases }
			]}
		/>
	</div>

	{#if !pages}
		<p class="note">{L.loading}</p>
	{:else if !doc || !result || !diagnosis}
		<p class="note">{L.missing}</p>
	{:else}
		<div class="views">
			<section>
				<h3>{L.rows}</h3>
				<p class="hint">{L.rowsHint}</p>
				<table>
					<thead>
						<tr>
							<th scope="col">{L.label}</th>
							<th scope="col">{L.value}</th>
							<th scope="col">{L.maps}</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as row, i (i)}
							<tr
								class:hot={row.field !== null && hot === row.field}
								class:unk={row.field === null}
								onmouseenter={() => (hot = row.field)}
								onmouseleave={() => (hot = null)}
							>
								<th scope="row">{row.label}</th>
								<td class="val">{truncate(row.value)}</td>
								<td>
									{#if row.field}
										<span class="chip ok">✓ {row.field}</span>
									{:else}
										<span class="chip bad">✗ {L.unknown}</span>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>

			<section>
				<h3>{L.record}</h3>
				<p class="hint">{L.recordHint}</p>
				<table>
					<thead>
						<tr>
							<th scope="col">{L.field}</th>
							<th scope="col">{L.value}</th>
						</tr>
					</thead>
					<tbody>
						{#each RECORD_FIELDS as f (f)}
							{@const v = result.record[f]}
							<tr class:hot={hot === f} class:isnone={v === null}>
								<th scope="row" class="mono">{f}</th>
								<td class="val">
									{#if v === null}
										<span class="chip bad">✗ {L.none}</span>
									{:else}
										{truncate(String(v))}
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		</div>

		<section class="drift" aria-live="polite">
			<h3>{L.drift}</h3>
			{#if result.unknownLabels.length}
				<ul class="unknown">
					{#each result.unknownLabels as label (label)}
						<li class="chip bad">✗ {label}</li>
					{/each}
				</ul>
			{:else}
				<p class="plain">{L.noUnknown}</p>
			{/if}
			<p class="plain">
				{#if diagnosis.none.length === 0}
					{L.clean}
				{:else}
					<strong>{fill(L.summary, { n: diagnosis.none.length })}</strong>
					{#if diagnosis.renamed.length}
						{fill(L.renamed, {
							n: diagnosis.renamed.length,
							list: quote(diagnosis.renamed.map((r) => r.label))
						})}
					{/if}
					{#if diagnosis.absent.length}
						{fill(diagnosis.absent.length > 1 ? L.absentMany : L.absent, {
							list: names(diagnosis.absent)
						})}
					{/if}
				{/if}
			</p>
		</section>
	{/if}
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
		gap: 0.6rem 1rem;
		align-items: center;
	}
	.views {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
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
	.plain {
		margin: 0.5rem 0 0;
		color: var(--ink);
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
		vertical-align: top;
		color: var(--ink);
	}
	thead th {
		color: var(--ink-2);
		font-weight: 600;
	}
	tbody th {
		font-weight: 600;
	}
	.mono {
		font-family: var(--mono);
	}
	.val {
		overflow-wrap: anywhere;
	}
	tr.hot {
		background: color-mix(in srgb, var(--accent) 16%, var(--surface));
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.chip {
		display: inline-block;
		font-family: var(--mono);
		font-size: 0.78rem;
		padding: 0.1rem 0.4rem;
		border-radius: 5px;
		border: 1px solid var(--border);
		color: var(--ink);
		white-space: nowrap;
	}
	.chip.ok {
		background: color-mix(in srgb, var(--good) 12%, var(--surface));
	}
	.chip.bad {
		border-style: dashed;
		border-color: var(--critical);
		background: color-mix(in srgb, var(--critical) 10%, var(--surface));
	}
	.drift {
		border-top: 1px solid var(--border);
		padding-top: 0.75rem;
	}
	.unknown {
		list-style: none;
		margin: 0.5rem 0 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
</style>
