<!--
	The selector bench: pick one of three ways to find the teams table and one of the five snapshot days.
	The day strip shows where the selector finds the table (✓) and where it returns None (✗). The source
	view shows the start of the table's HTML and marks the part the selector reads.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { snapshotPage } from '#lib/etl/browser.ts';
	import { NFL_URL } from '#lib/etl/pipeline.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		DAYS,
		FINDERS,
		describeTable,
		outcome,
		teamsTableOf,
		type SelectorId,
		type TableSource
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			selector: 'Selector',
			notebook: 'Notebook caption',
			widened: 'Wider caption',
			headers: 'Header names',
			day: 'Snapshot day',
			found: 'found',
			none: 'None',
			loading: 'Loading the five pages …',
			failed: 'The snapshots could not be loaded.',
			code: 'The selector',
			source: 'The page’s HTML at the teams table',
			sourceHint: 'The part the selector reads is outlined.',
			noCapTag: 'no <caption> in this table',
			more: 'more columns',
			summary: 'Found on {n} of 5 days.',
			capMatch: '“{caption}” matches, so find returns the caption and find_parent gives the table.',
			capMiss:
				'The caption says “{caption}”. It does not match, so find returns None and the notebook loads 0 teams.',
			noCaption: 'No caption on this page, so find returns None and the notebook loads 0 teams.',
			noCaptionWide:
				'No caption on this page, so find returns None. Widening the regex cannot help.',
			hdrMatch: 'The header row has “division” and “club” or “team”, so the table is found.',
			hdrMiss: 'No header row has “division” and “club” or “team”: None.'
		},
		de: {
			selector: 'Selektor',
			notebook: 'Caption wie im Notebook',
			widened: 'Weitere Caption',
			headers: 'Spaltennamen',
			day: 'Snapshot-Tag',
			found: 'gefunden',
			none: 'None',
			loading: 'Lade die fünf Seiten …',
			failed: 'Die Snapshots konnten nicht geladen werden.',
			code: 'Der Selektor',
			source: 'Das HTML der Seite an der Teams-Tabelle',
			sourceHint: 'Der Teil, den der Selektor liest, ist umrandet.',
			noCapTag: 'keine <caption> in dieser Tabelle',
			more: 'weitere Spalten',
			summary: 'Gefunden an {n} von 5 Tagen.',
			capMatch: '„{caption}“ passt, also liefert find die Caption und find_parent die Tabelle.',
			capMiss:
				'Die Caption lautet „{caption}“. Sie passt nicht, also liefert find None und das Notebook lädt 0 Teams.',
			noCaption:
				'Auf dieser Seite gibt es keine Caption, also liefert find None und das Notebook lädt 0 Teams.',
			noCaptionWide:
				'Auf dieser Seite gibt es keine Caption, also liefert find None. Ein weiterer Regex hilft nicht.',
			hdrMatch:
				'Die Kopfzeile hat „division“ und „club“ oder „team“, also wird die Tabelle gefunden.',
			hdrMiss: 'Keine Kopfzeile hat „division“ und „club“ oder „team“: None.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	const CODE: Record<SelectorId, string> = {
		notebook: "soup.find('caption', string=re.compile('National Football League teams', re.I))",
		widened: "soup.find('caption', string=re.compile('teams|clubs', re.I))",
		headers: "first row's th texts, without [..], lowercase: 'division' and ('team' or 'club')"
	};

	let selector = $state<SelectorId>('notebook');
	let day = $state(DAYS[DAYS.length - 1]);
	let docs = $state.raw<Record<string, Document> | null>(null);
	let failed = $state(false);

	$effect(() => {
		let cancelled = false;
		Promise.all(DAYS.map((d) => snapshotPage(d, NFL_URL)))
			.then((pages) => {
				if (cancelled) return;
				if (pages.some((p) => p === null)) failed = true;
				else docs = Object.fromEntries(DAYS.map((d, i) => [d, pages[i]!]));
			})
			.catch(() => {
				if (!cancelled) failed = true;
			});
		return () => {
			cancelled = true;
		};
	});

	const hits = $derived(
		docs ? DAYS.map((d) => ({ day: d, found: FINDERS[selector](docs![d]) !== null })) : []
	);
	const count = $derived(hits.filter((h) => h.found).length);
	const result = $derived(hits.find((h) => h.day === day));

	const source = $derived.by((): TableSource | null => {
		const table = docs ? teamsTableOf(docs[day]) : null;
		return table ? describeTable(table) : null;
	});
	const outcomeNow = $derived(docs ? outcome(selector, docs[day]) : null);

	const explain = $derived.by(() => {
		const o = outcomeNow;
		if (!o) return '';
		switch (o.kind) {
			case 'caption-match':
				return fill(L.capMatch, { caption: o.caption });
			case 'caption-miss':
				return fill(L.capMiss, { caption: o.caption });
			case 'no-caption':
				return selector === 'widened' ? L.noCaptionWide : L.noCaption;
			case 'headers-match':
				return L.hdrMatch;
			default:
				return L.hdrMiss;
		}
	});

	const SHOWN = 5;
	const code = $derived(python({ selector }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.selector}
			bind:value={selector}
			options={[
				{ value: 'notebook', label: L.notebook },
				{ value: 'widened', label: L.widened },
				{ value: 'headers', label: L.headers }
			]}
		/>
	</div>
	<p class="codeline"><span class="lbl">{L.code}:</span> <code>{CODE[selector]}</code></p>

	{#if failed}
		<p>{L.failed}</p>
	{:else if !docs}
		<p>{L.loading}</p>
	{:else}
		<div class="days" role="group" aria-label={L.day}>
			{#each hits as h (h.day)}
				<button
					type="button"
					class="day"
					class:ok={h.found}
					class:bad={!h.found}
					aria-pressed={day === h.day}
					onclick={() => (day = h.day)}
				>
					<span class="d">{h.day}</span>
					<span class="r">{h.found ? `✓ ${L.found}` : `✗ ${L.none}`}</span>
				</button>
			{/each}
		</div>
		<p class="summary">{fill(L.summary, { n: count })}</p>

		<p class="explain" class:bad={result && !result.found} aria-live="polite">
			<strong>{result?.found ? '✓' : '✗'}</strong>
			{day}: {explain}
		</p>

		{#if source}
			<section>
				<h3>{L.source}</h3>
				<p class="hint">{L.sourceHint}</p>
				<div class="src" role="group" aria-label={L.source}>
					<code class="line">{source.openTag}</code>
					<code class="line ind">
						{#if source.caption !== null}
							<span
								class="mark"
								class:hit={outcomeNow?.kind === 'caption-match'}
								class:miss={outcomeNow?.kind === 'caption-miss'}
							>
								&lt;caption&gt;{source.caption}&lt;/caption&gt;
							</span>
						{:else}
							<span class="mark" class:miss={selector !== 'headers'}>
								{'<!-- ' + L.noCapTag + ' -->'}
							</span>
						{/if}
					</code>
					<code class="line ind">&lt;tr&gt;</code>
					{#each source.headers.slice(0, SHOWN) as h, i (i)}
						<code class="line ind2">
							<span
								class="mark"
								class:hit={selector === 'headers' && ['division', 'team', 'club'].includes(h.name)}
							>
								&lt;th&gt;{h.raw}&lt;/th&gt;
							</span>
						</code>
					{/each}
					{#if source.headers.length > SHOWN}
						<code class="line ind2">… {source.headers.length - SHOWN} {L.more}</code>
					{/if}
				</div>
			</section>
		{/if}
	{/if}
</div>

<PythonPanel {code} {day} />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 0.8rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1rem;
		align-items: center;
	}
	.codeline {
		margin: 0;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.codeline code {
		font-size: 0.8rem;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.days {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.day {
		font: inherit;
		display: grid;
		gap: 0.1rem;
		text-align: left;
		padding: 0.35rem 0.6rem;
		border-radius: 7px;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--ink);
		cursor: pointer;
	}
	.day .d {
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
	}
	.day .r {
		font-size: 0.8rem;
		font-weight: 600;
	}
	.day.ok {
		background: color-mix(in srgb, var(--series-3) 14%, var(--surface));
	}
	.day.bad {
		background: color-mix(in srgb, var(--critical) 10%, var(--surface));
	}
	.day[aria-pressed='true'] {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.summary {
		margin: 0;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.explain {
		margin: 0;
		min-height: 3em;
		color: var(--ink);
	}
	.explain.bad strong {
		color: var(--critical);
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	.hint {
		margin: 0.2rem 0 0.6rem;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.src {
		hyphens: manual;
		margin: 0;
		padding: 0.6rem 0.8rem;
		overflow-x: auto;
		border-radius: 7px;
		border: 1px solid var(--border);
		background: var(--surface-2);
		font-size: 0.8rem;
		line-height: 1.6;
		color: var(--ink);
	}
	.line {
		display: block;
		font-family: var(--mono);
		white-space: pre;
	}
	.ind {
		padding-left: 1.2rem;
	}
	.ind2 {
		padding-left: 2.4rem;
	}
	.mark {
		padding: 0.05rem 0.2rem;
		border-radius: 4px;
	}
	.mark.hit {
		outline: 2px solid var(--good);
		background: color-mix(in srgb, var(--series-3) 22%, var(--surface-2));
	}
	.mark.miss:not(.off) {
		outline: 2px dashed var(--critical);
	}
</style>
