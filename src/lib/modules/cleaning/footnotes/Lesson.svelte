<!--
	The footnote lab: the owner cells as extracted (matches highlighted), the value after
	`str.replace(PATTERN, '', regex=True)` and the optional tidy-up, with spaces made visible.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import Button from '#lib/ui/Button.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { OWNERS, PATTERNS, clean, summarize, type Cleaned, type PatternKey } from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			pattern: 'Pattern',
			tidy: 'Tidy-up',
			off: 'off',
			on: 'on',
			browser: 'digits only',
			spaced: 'digits, spaces allowed',
			any: 'any word, spaces allowed',
			call: 'The call',
			team: 'team_name',
			raw: 'owner (as extracted)',
			cleaned: 'owner_clean',
			marker: 'Marker left',
			markerYes: 'yes',
			markerNo: 'no',
			showAll: 'Show all 32 teams',
			showFew: 'Show only the 20 rows the cleaning is about',
			changed: 'Changed by the pattern',
			dirty: 'Still with a marker',
			tidied: 'Changed by the tidy-up',
			rows: 'rows',
			changedMark: 'changed',
			whyBrowser:
				'The pattern is what you see in the browser, [8]. The extracted text has spaces inside the brackets, [ 8 ], so it matches nothing and all 18 markers stay.',
			whySpaced:
				'Spaces inside the brackets are allowed now, so the numbered markers go. The 4 letter notes ([ a ]) stay: \\d only matches digits.',
			whyAny:
				'\\w covers digits and letters, so all 18 markers go. But the space in front of each marker stays: look for the ␣ at the end of the values.',
			whyTrailing:
				'Trailing spaces are invisible but real: "Stephen Ross␣" is not equal to "Stephen Ross", so a join or comparison on it misses.',
			whyTidy:
				'The tidy-up removes the space before a comma and at both ends, so the values are exactly the text without its footnotes.'
		},
		de: {
			pattern: 'Muster',
			tidy: 'Aufräumen',
			off: 'aus',
			on: 'an',
			browser: 'nur Ziffern',
			spaced: 'Ziffern, Leerzeichen erlaubt',
			any: 'beliebiges Wort, Leerzeichen erlaubt',
			call: 'Der Aufruf',
			team: 'team_name',
			raw: 'owner (wie extrahiert)',
			cleaned: 'owner_clean',
			marker: 'Marker übrig',
			markerYes: 'ja',
			markerNo: 'nein',
			showAll: 'Alle 32 Teams zeigen',
			showFew: 'Nur die 20 Zeilen zeigen, um die es geht',
			changed: 'Vom Muster geändert',
			dirty: 'Noch mit Marker',
			tidied: 'Vom Aufräumen geändert',
			rows: 'Zeilen',
			changedMark: 'geändert',
			whyBrowser:
				'Das Muster ist das, was du im Browser siehst, [8]. Im extrahierten Text stehen Leerzeichen in den Klammern, [ 8 ], also passt nichts und alle 18 Marker bleiben.',
			whySpaced:
				'Leerzeichen in den Klammern sind jetzt erlaubt, die nummerierten Marker verschwinden. Die 4 Buchstabennotizen ([ a ]) bleiben: \\d passt nur auf Ziffern.',
			whyAny:
				'\\w deckt Ziffern und Buchstaben ab, also verschwinden alle 18 Marker. Das Leerzeichen vor jedem Marker bleibt aber: Achte auf das ␣ am Ende der Werte.',
			whyTrailing:
				'Leerzeichen am Ende sind unsichtbar, aber echt: „Stephen Ross␣“ ist nicht gleich „Stephen Ross“, ein Join oder Vergleich darauf geht daneben.',
			whyTidy:
				'Das Aufräumen entfernt das Leerzeichen vor einem Komma und an beiden Enden, die Werte sind also genau der Text ohne seine Fußnoten.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);

	let key = $state<PatternKey>('browser');
	let tidyOn = $state<'off' | 'on'>('off');
	let showAll = $state(false);

	const rows = $derived(clean(OWNERS, key, tidyOn === 'on'));
	const sum = $derived(summarize(rows));
	// The rows the lesson is about: a marker in the raw text, or a " ," the tidy-up fixes.
	const about = $derived(OWNERS.map(([, raw]) => raw.includes('[') || / ,/.test(raw)));
	const shown = $derived(rows.filter((_, i) => showAll || about[i]));

	/** The raw text cut into plain and matched parts. */
	function parts(r: Cleaned): { text: string; hit: boolean }[] {
		const out: { text: string; hit: boolean }[] = [];
		let at = 0;
		for (const [s, e] of r.matches) {
			if (s > at) out.push({ text: r.raw.slice(at, s), hit: false });
			out.push({ text: r.raw.slice(s, e), hit: true });
			at = e;
		}
		if (at < r.raw.length) out.push({ text: r.raw.slice(at), hit: false });
		return out;
	}

	/** Leading and trailing spaces shown as ␣; inner spaces stay spaces. */
	function visible(s: string): { lead: string; body: string; trail: string } {
		const body = s.trim();
		const at = s.indexOf(body);
		return {
			lead: '␣'.repeat(at),
			body,
			trail: '␣'.repeat(s.length - at - body.length)
		};
	}

	const why = $derived.by(() => {
		const out = [key === 'browser' ? L.whyBrowser : key === 'spaced' ? L.whySpaced : L.whyAny];
		if (key === 'any' && tidyOn === 'off') out.push(L.whyTrailing);
		if (tidyOn === 'on') out.push(L.whyTidy);
		return out;
	});

	const code = $derived(python({ pattern: key, tidy: tidyOn === 'on' }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.pattern}
			bind:value={key}
			options={[
				{ value: 'browser', label: L.browser },
				{ value: 'spaced', label: L.spaced },
				{ value: 'any', label: L.any }
			]}
		/>
		<SegmentedControl
			label={L.tidy}
			bind:value={tidyOn}
			options={[
				{ value: 'off', label: L.off },
				{ value: 'on', label: L.on }
			]}
		/>
	</div>
	<p class="call">
		<span class="lbl">{L.call}</span>
		<code>df['owner'].str.replace(r'{PATTERNS[key]}', '', regex=True)</code>
		{#if tidyOn === 'on'}<code>… .str.replace(r'\s+,', ',', regex=True).str.strip()</code>{/if}
	</p>

	<div class="summary" aria-live="polite">
		<p class="counts">
			<span><strong>{sum.changed}</strong> {L.changed}</span>
			<span class:bad={sum.dirty > 0}><strong>{sum.dirty}</strong> {L.dirty}</span>
			<span><strong>{sum.tidied}</strong> {L.tidied}</span>
		</p>
		{#each why as w (w)}<p class="why">{w}</p>{/each}
	</div>

	<div class="scroll">
		<table>
			<thead>
				<tr>
					<th scope="col">{L.team}</th>
					<th scope="col">{L.raw}</th>
					<th scope="col">{L.cleaned}</th>
					<th scope="col">{L.marker}</th>
				</tr>
			</thead>
			<tbody>
				{#each shown as r (r.team)}
					{@const v = visible(r.clean)}
					<tr>
						<td class="team">{r.team}</td>
						<td class="val">
							{#each parts(r) as seg, i (i)}{#if seg.hit}<mark>
										{seg.text}
									</mark>{:else}{seg.text}{/if}{/each}
						</td>
						<td class="val" class:changed={r.clean !== r.raw}>
							<span class="sp">{v.lead}</span>{v.body}<span class="sp">{v.trail}</span>
						</td>
						<td class="flag" class:bad={r.dirty}>
							{#if r.dirty}✗ {L.markerYes}{:else}<span class="ok">✓ {L.markerNo}</span>{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<div>
		<Button onclick={() => (showAll = !showAll)} aria-pressed={showAll}>
			{showAll ? L.showFew : L.showAll}
		</Button>
	</div>
</div>

<PythonPanel {code} />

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
		gap: 0.6rem 1.5rem;
		align-items: center;
	}
	.call {
		margin: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 0.6rem;
		align-items: baseline;
		font-size: 0.85rem;
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	.lbl {
		font-weight: 600;
	}
	.summary p {
		margin: 0 0 0.3rem;
	}
	.counts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1.2rem;
		color: var(--ink);
	}
	.counts .bad strong {
		color: var(--critical);
	}
	.why {
		color: var(--ink);
		font-size: 0.92rem;
	}
	.scroll {
		overflow-x: auto;
		border: 1px solid var(--border);
		border-radius: 6px;
	}
	table {
		border-collapse: collapse;
		width: 100%;
		min-width: 560px;
		font-size: 0.85rem;
	}
	th,
	td {
		text-align: left;
		padding: 0.3rem 0.6rem;
		border-bottom: 1px solid var(--grid);
		vertical-align: top;
		color: var(--ink);
	}
	th {
		background: var(--surface-2);
		font-weight: 600;
		white-space: nowrap;
	}
	.team {
		white-space: nowrap;
	}
	.val {
		font-family: var(--mono);
		font-size: 0.8rem;
		hyphens: manual;
		overflow-wrap: anywhere;
	}
	mark {
		background: color-mix(in srgb, var(--accent) 28%, var(--surface));
		color: var(--ink);
		border-radius: 3px;
		outline: 1px solid var(--accent);
	}
	td.changed {
		background: color-mix(in srgb, var(--accent) 8%, var(--surface));
	}
	.sp {
		color: var(--ink-2);
		font-weight: 700;
	}
	.flag {
		white-space: nowrap;
	}
	.flag.bad {
		color: var(--critical);
		font-weight: 600;
	}
	.ok {
		color: var(--good);
	}
</style>
