<!--
	Two views of the same infobox: the rendered HTML rows (labels) on the left, the wikitext template
	(name and parameters) on the right. A chip marks what changed since the previous day: a renamed label,
	a renamed template. Parameter names that stayed get a tick. Below: all 32 teams counted per day.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { snapshotPage, wikiApi } from '#lib/etl/browser.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		DAYS,
		FIELDS,
		TEAM,
		URL,
		apiParams,
		changes,
		classFinderFinds,
		fieldRows,
		pageView,
		summarize,
		teamTitles,
		truncate,
		wikitextOf,
		wikitextsOf,
		type Day,
		type PageView,
		type Summary
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			day: 'Page of',
			values: 'API values',
			raw: 'raw',
			cleaned: 'cleaned',
			loading: 'Loading the pages …',
			missing: 'This page is not in the snapshot.',
			scraping: 'Scraping: the rendered HTML',
			scrapingHint: 'Label → value, as a reader sees it.',
			api: 'API: the wikitext',
			apiHint: 'Parameter → value, as the template call is written.',
			template: 'Template',
			field: 'Field',
			label: 'Label',
			param: 'Parameter',
			value: 'Value',
			renamed: '✗ renamed, was “{was}”',
			sameLabel: 'same label',
			sameParam: '✓ same name',
			missingParam: '✗ missing',
			missingLabel: '✗ no row',
			templateNew: '✗ renamed, was “{was}”',
			templateSame: 'same name',
			classFinder:
				'A finder that looks for the class infobox-header finds no infobox in this HTML. The API still has it.',
			all: 'All 32 team pages',
			allHint: 'Counted from the saved API answers of this day.',
			templates: 'Template names',
			has: 'Pages with the parameter',
			pagesN: '{n} pages',
			first: 'This is the first day, so there is nothing to compare with.',
			intro: '{day}: the API calls the template “{template}”.',
			labelsChanged: 'Since {prev}, {n} of {m} labels changed ({list}).',
			labelsSame: 'Since {prev}, no label changed.',
			paramsChanged: '{n} parameter names changed ({list}).',
			paramsSame: 'All parameter names stayed.',
			templateChanged: 'The template name changed too.',
			templateSame2: 'The template name is the same.'
		},
		de: {
			day: 'Seite vom',
			values: 'API-Werte',
			raw: 'roh',
			cleaned: 'bereinigt',
			loading: 'Lade die Seiten …',
			missing: 'Diese Seite ist nicht im Snapshot.',
			scraping: 'Scraping: das gerenderte HTML',
			scrapingHint: 'Label → Wert, so wie ein Leser es sieht.',
			api: 'API: der Wikitext',
			apiHint: 'Parameter → Wert, so wie der Template-Aufruf geschrieben ist.',
			template: 'Template',
			field: 'Feld',
			label: 'Label',
			param: 'Parameter',
			value: 'Wert',
			renamed: '✗ umbenannt, war „{was}“',
			sameLabel: 'gleiches Label',
			sameParam: '✓ gleicher Name',
			missingParam: '✗ fehlt',
			missingLabel: '✗ keine Zeile',
			templateNew: '✗ umbenannt, war „{was}“',
			templateSame: 'gleicher Name',
			classFinder:
				'Ein Finder, der nach der Klasse infobox-header sucht, findet in diesem HTML keine Infobox. Die API hat sie trotzdem.',
			all: 'Alle 32 Team-Seiten',
			allHint: 'Gezählt aus den gespeicherten API-Antworten dieses Tages.',
			templates: 'Template-Namen',
			has: 'Seiten mit dem Parameter',
			pagesN: '{n} Seiten',
			first: 'Das ist der erste Tag, es gibt also nichts zum Vergleichen.',
			intro: '{day}: Die API nennt das Template „{template}“.',
			labelsChanged: 'Seit {prev} haben sich {n} von {m} Labels geändert ({list}).',
			labelsSame: 'Seit {prev} hat sich kein Label geändert.',
			paramsChanged: '{n} Parameternamen haben sich geändert ({list}).',
			paramsSame: 'Alle Parameternamen sind gleich geblieben.',
			templateChanged: 'Auch der Template-Name hat sich geändert.',
			templateSame2: 'Der Template-Name ist derselbe.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	interface DayData {
		view: PageView;
		summary: Summary;
		classFinder: boolean;
	}

	let day = $state<Day>('2024-09-01');
	let mode = $state<'raw' | 'cleaned'>('raw');
	let data = $state<Record<string, DayData> | null>(null);

	$effect(() => {
		let alive = true;
		Promise.all(
			DAYS.map(async (d) => {
				const [doc, one, all] = await Promise.all([
					snapshotPage(d, URL),
					wikiApi(d, apiParams(TEAM)),
					wikiApi(d, apiParams(teamTitles(d).join('|')))
				]);
				return {
					view: pageView(doc, wikitextOf(one)),
					summary: summarize(wikitextsOf(all)),
					classFinder: doc ? classFinderFinds(doc) : false
				};
			})
		).then((list) => {
			if (alive) data = Object.fromEntries(DAYS.map((d, i) => [d, list[i]]));
		});
		return () => (alive = false);
	});

	const now = $derived(data?.[day] ?? null);
	const prevDay = $derived(DAYS[DAYS.indexOf(day) - 1] ?? null);
	const prev = $derived(prevDay && data ? data[prevDay].view : null);
	const diff = $derived(now ? changes(prev, now.view) : null);
	const rows = $derived(now ? fieldRows(now.view) : []);
	const before = $derived(prev ? fieldRows(prev) : []);
	const quote = (xs: string[]) => xs.map((x) => (lang === 'de' ? `„${x}“` : `“${x}”`)).join(', ');

	const sentence = $derived.by(() => {
		if (!now || !diff) return '';
		let s = fill(L.intro, { day: day.slice(0, 4), template: now.view.template ?? '?' });
		if (!prevDay) return `${s} ${L.first}`;
		const ps = { prev: prevDay.slice(0, 4) };
		s += ' ';
		s += diff.labels.length
			? fill(L.labelsChanged, {
					...ps,
					n: diff.labels.length,
					m: FIELDS.length,
					list: quote(diff.labels.map((id) => rows.find((r) => r.id === id)!.label ?? id))
				})
			: fill(L.labelsSame, ps);
		s += ' ';
		s += diff.params.length
			? fill(L.paramsChanged, { n: diff.params.length, list: quote(diff.params) })
			: L.paramsSame;
		return `${s} ${diff.templateChanged ? L.templateChanged : L.templateSame2}`;
	});

	const code = $derived(python({ day }));
	const PARAMS = ['owner', 'coach', 'colors', 'city', 'stadium'] as const;
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.day}
			bind:value={day}
			options={DAYS.map((d) => ({ value: d, label: d.slice(0, 4) }))}
		/>
		<SegmentedControl
			label={L.values}
			bind:value={mode}
			options={[
				{ value: 'raw', label: L.raw },
				{ value: 'cleaned', label: L.cleaned }
			]}
		/>
	</div>

	{#if !data}
		<p class="note">{L.loading}</p>
	{:else if !now || !diff}
		<p class="note">{L.missing}</p>
	{:else}
		<div class="views">
			<section>
				<h3>{L.scraping}</h3>
				<p class="hint">{L.scrapingHint}</p>
				{#if !now.classFinder}
					<p class="warn">✗ {L.classFinder}</p>
				{/if}
				<table>
					<thead>
						<tr>
							<th scope="col">{L.label}</th>
							<th scope="col">{L.value}</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as row, i (row.id)}
							{@const changed = diff.labels.includes(row.id)}
							<tr class:changed>
								<th scope="row">
									{#if row.label}
										{row.label}
									{:else}
										<span class="chip bad">{L.missingLabel}</span>
									{/if}
									{#if changed}
										<span class="chip bad">{fill(L.renamed, { was: before[i].label ?? '–' })}</span>
									{:else if prev}
										<span class="chip">{L.sameLabel}</span>
									{/if}
								</th>
								<td class="val">{truncate(row.htmlValue ?? '')}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>

			<section>
				<h3>{L.api}</h3>
				<p class="hint">{L.apiHint}</p>
				<p class="tpl">
					{L.template}: <code>{now.view.template}</code>
					{#if diff.templateChanged}
						<span class="chip bad">
							{fill(L.templateNew, { was: prev?.template ?? '–' })}
						</span>
					{:else if prev}
						<span class="chip">{L.templateSame}</span>
					{/if}
				</p>
				<table>
					<thead>
						<tr>
							<th scope="col">{L.param}</th>
							<th scope="col">{L.value} ({mode === 'raw' ? L.raw : L.cleaned})</th>
						</tr>
					</thead>
					<tbody>
						{#each rows as row (row.id)}
							{@const gone = diff.params.includes(row.id)}
							<tr class:changed={gone}>
								<th scope="row">
									<code>{row.param}</code>
									{#if gone || row.raw === null}
										<span class="chip bad">{L.missingParam}</span>
									{:else if prev}
										<span class="chip ok">{L.sameParam}</span>
									{/if}
								</th>
								<td class="val mono">
									{truncate((mode === 'raw' ? row.raw : row.cleaned) ?? '', 90)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		</div>

		<p class="plain" aria-live="polite">{sentence}</p>

		<section class="all">
			<h3>{L.all}</h3>
			<p class="hint">{L.allHint}</p>
			<div class="strip">
				<div>
					<h4>{L.templates}</h4>
					<ul>
						{#each Object.entries(now.summary.templates) as [name, n] (name)}
							<li><code>{name}</code>: {fill(L.pagesN, { n })}</li>
						{/each}
					</ul>
				</div>
				<div>
					<h4>{L.has}</h4>
					<ul class="params">
						{#each PARAMS as name (name)}
							<li class="chip" class:bad={now.summary.has[name] === 0}>
								<code>{name}</code>
								{now.summary.has[name] === 0 ? '✗' : '✓'}
								{now.summary.has[name]}/{now.summary.pages}
							</li>
						{/each}
					</ul>
				</div>
			</div>
		</section>
	{/if}
</div>

<PythonPanel {code} {day} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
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
	h4 {
		margin: 0 0 0.3rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.hint,
	.note {
		margin: 0.2rem 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.warn {
		margin: 0 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink);
		border: 1px dashed var(--critical);
		border-radius: 5px;
		padding: 0.3rem 0.5rem;
		background: color-mix(in srgb, var(--critical) 10%, var(--surface));
	}
	.tpl {
		margin: 0 0 0.5rem;
		font-size: 0.85rem;
		color: var(--ink);
	}
	.plain {
		margin: 0;
		color: var(--ink);
		hyphens: manual;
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
		hyphens: none;
	}
	thead th {
		color: var(--ink-2);
		font-weight: 600;
	}
	tbody th {
		font-weight: 600;
	}
	.mono,
	code {
		font-family: var(--mono);
	}
	.val {
		overflow-wrap: anywhere;
	}
	tr.changed {
		background: color-mix(in srgb, var(--critical) 8%, var(--surface));
		outline: 2px dashed var(--critical);
		outline-offset: -2px;
	}
	.chip {
		display: inline-block;
		font-size: 0.75rem;
		font-weight: 400;
		padding: 0.05rem 0.4rem;
		border-radius: 5px;
		border: 1px solid var(--border);
		color: var(--ink);
		hyphens: manual;
	}
	.chip.ok {
		background: color-mix(in srgb, var(--good) 12%, var(--surface));
	}
	.chip.bad {
		border-style: dashed;
		border-color: var(--critical);
		background: color-mix(in srgb, var(--critical) 10%, var(--surface));
	}
	.all {
		border-top: 1px solid var(--border);
		padding-top: 0.75rem;
	}
	.strip {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 1rem;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.85rem;
		color: var(--ink);
	}
	.params {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
</style>
