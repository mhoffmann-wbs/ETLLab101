<!--
	Five ways to turn the "Founded" text of all 32 teams into a year. Pick one: the pandas call, a summary
	(dtype, parsed / missing / out of range, loud or silent) and one row per team with the part that was
	read highlighted. The four teams the text talks about come first. Data and results: example.ts.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		CALLS,
		FIRST_YEAR,
		FOUNDED,
		LAST_YEAR,
		parse,
		summarize,
		type FoundedRow,
		type Parser
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			parser: 'Parser',
			astype: 'astype(int)',
			numeric: 'to_numeric',
			first: 'first number',
			four: 'four digits',
			date: 'to_datetime',
			call: 'The call',
			dtype: 'dtype',
			parsed: 'parsed',
			missing: 'missing',
			outOfRange: 'out of range ({a} to {b})',
			team: 'Team',
			founded: 'founded (text)',
			value: 'result',
			range: 'Range',
			outTitle: 'outside the range',
			nan: 'NaN',
			nat: 'NaT',
			missingWord: 'missing',
			errorTitle: 'The call raises an error',
			nothing: 'Nothing is computed. The pipeline stops here, and you notice.',
			loud: 'Loud: the run fails.',
			silent: 'Silent: no error.',
			s_numeric:
				'to_numeric with errors=‘coerce’ does not read digits out of text. Every value that is not a plain number becomes NaN, so all 32 are NaN and the column is empty. Silent: no error.',
			s_first:
				'The first run of digits is the day of the month: 28, 16 and so on. Only the Lions and the Cardinals start with a year. Every value is a valid int, so nothing fails. Silent: only the range check flags the wrong rows.',
			s_four:
				'Four digits in a row can only be a year here. All 32 teams get one, and it is the same year the pipeline’s own extractor finds. Nothing is out of range.',
			s_date:
				'pandas infers one format from the first value (month name, day, year). “1928” and “1898” do not fit it, so they become NaT. Silent: no error, two teams lose their year.',
			rows: '32 teams. The four the text talks about come first.',
			key: 'in the text'
		},
		de: {
			parser: 'Parser',
			astype: 'astype(int)',
			numeric: 'to_numeric',
			first: 'erste Zahl',
			four: 'vier Ziffern',
			date: 'to_datetime',
			call: 'Der Aufruf',
			dtype: 'dtype',
			parsed: 'gelesen',
			missing: 'fehlend',
			outOfRange: 'außerhalb ({a} bis {b})',
			team: 'Team',
			founded: 'founded (Text)',
			value: 'Ergebnis',
			range: 'Bereich',
			outTitle: 'außerhalb des Bereichs',
			nan: 'NaN',
			nat: 'NaT',
			missingWord: 'fehlt',
			errorTitle: 'Der Aufruf löst einen Fehler aus',
			nothing: 'Es wird nichts berechnet. Die Pipeline bricht hier ab, und du merkst es.',
			loud: 'Laut: der Lauf schlägt fehl.',
			silent: 'Still: kein Fehler.',
			s_numeric:
				'to_numeric mit errors=‚coerce‘ liest keine Ziffern aus Text. Jeder Wert, der keine reine Zahl ist, wird zu NaN, also sind alle 32 NaN und die Spalte ist leer. Still: kein Fehler.',
			s_first:
				'Die erste Ziffernfolge ist der Tag des Monats: 28, 16 und so weiter. Nur die Lions und die Cardinals beginnen mit einem Jahr. Jeder Wert ist ein gültiger int, also schlägt nichts fehl. Still: nur die Bereichsprüfung markiert die falschen Zeilen.',
			s_four:
				'Vier Ziffern in Folge können hier nur ein Jahr sein. Alle 32 Teams bekommen eins, und es ist dasselbe Jahr, das der Extraktor der Pipeline findet. Nichts liegt außerhalb des Bereichs.',
			s_date:
				'pandas leitet ein Format aus dem ersten Wert ab (Monatsname, Tag, Jahr). „1928“ und „1898“ passen nicht dazu und werden zu NaT. Still: kein Fehler, zwei Teams verlieren ihr Jahr.',
			rows: '32 Teams. Die vier, von denen der Text spricht, stehen oben.',
			key: 'im Text'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	const KEY = ['Buffalo Bills', 'New England Patriots', 'Detroit Lions', 'Arizona Cardinals'];
	const ROWS: FoundedRow[] = [
		...KEY.map((k) => FOUNDED.find(([t]) => t === k)!),
		...FOUNDED.filter(([t]) => !KEY.includes(t))
	];

	let parser = $state<Parser>('astype');
	const outcome = $derived(parse(ROWS, parser));
	const rows = $derived(outcome.kind === 'ok' ? outcome.rows : []);
	const sum = $derived(summarize(rows));
	const missingLabel = $derived(parser === 'date' ? L.nat : L.nan);
	const sentences = $derived<Record<Parser, string>>({
		astype: '',
		numeric: L.s_numeric,
		first: L.s_first,
		four: L.s_four,
		date: L.s_date
	});
	const sentence = $derived(sentences[parser]);
	const code = $derived(python({ parser }));

	/** The text split around the span that was read. */
	const split = (s: string, span: [number, number] | null) =>
		span
			? { a: s.slice(0, span[0]), b: s.slice(span[0], span[1]), c: s.slice(span[1]) }
			: { a: s, b: '', c: '' };
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.parser}
			bind:value={parser}
			options={[
				{ value: 'astype', label: L.astype },
				{ value: 'numeric', label: L.numeric },
				{ value: 'first', label: L.first },
				{ value: 'four', label: L.four },
				{ value: 'date', label: L.date }
			]}
		/>
	</div>
	<p class="call"><span class="label">{L.call}</span> <code>{CALLS[parser]}</code></p>

	<div aria-live="polite">
		{#if outcome.kind === 'error'}
			<div class="error" role="alert">
				<strong>{L.errorTitle}</strong>
				<code>{outcome.message}</code>
				<p>{L.nothing} <strong>{L.loud}</strong></p>
			</div>
		{:else}
			<ul class="stats">
				<li><span class="label">{L.dtype}</span> <code>{outcome.dtype}</code></li>
				<li><span class="label">{L.parsed}</span> <strong>{sum.parsed}</strong></li>
				<li class:warn={sum.missing > 0}>
					<span class="label">{L.missing}</span> <strong>{sum.missing}</strong>
				</li>
				<li class:warn={sum.outOfRange > 0}>
					<span class="label">{fill(L.outOfRange, { a: FIRST_YEAR, b: LAST_YEAR })}</span>
					<strong>{sum.outOfRange}</strong>
				</li>
			</ul>
			<p class="explain">{sentence}</p>
		{/if}
	</div>

	{#if outcome.kind === 'ok'}
		<p class="hint">{L.rows}</p>
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">{L.team}</th>
						<th scope="col">{L.founded}</th>
						<th scope="col" class="num">{L.value}</th>
						<th scope="col" class="mark"><span class="visually-hidden">{L.range}</span></th>
					</tr>
				</thead>
				<tbody>
					{#each rows as r, i (r.team)}
						{@const s = split(r.founded, r.span)}
						<tr class:key={i < KEY.length} class:gap={i === KEY.length}>
							<th scope="row">{r.team}</th>
							<td class="src">
								{s.a}{#if s.b}<mark>{s.b}</mark>{/if}{s.c}
							</td>
							<td class="num">
								{#if r.value === null}<span class="na" title={L.missingWord}>
										{missingLabel}
									</span>{:else}{r.value}{/if}
							</td>
							<td class="mark">
								{#if r.outOfRange}<span class="bad" title={L.outTitle} aria-label={L.outTitle}>
										✗
									</span>{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>

<PythonPanel {code} day="2026-12-01" />

<style>
	.lesson {
		padding: 1rem;
		margin: 1.5rem 0 1rem;
		display: grid;
		gap: 0.8rem;
		min-width: 0;
	}
	.call {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.label {
		color: var(--ink-2);
		font-size: 0.85rem;
		margin-right: 0.3rem;
	}
	.stats {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.2rem;
	}
	.stats .warn strong {
		color: var(--critical);
	}
	.explain {
		margin: 0.6rem 0 0;
		min-height: 3em;
		color: var(--ink);
	}
	.error {
		border: 1px solid var(--critical);
		border-radius: 6px;
		padding: 0.6rem 0.8rem;
		background: color-mix(in srgb, var(--critical) 10%, var(--surface));
		overflow-wrap: anywhere;
	}
	.error code {
		display: block;
		margin: 0.4rem 0;
		color: var(--ink);
	}
	.error p {
		margin: 0;
	}
	.hint {
		margin: 0;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.scroll {
		overflow-x: auto;
		max-height: 26rem;
		overflow-y: auto;
	}
	table {
		border-collapse: collapse;
		width: 100%;
		font-size: 0.85rem;
	}
	th,
	td {
		padding: 0.25rem 0.5rem;
		border-bottom: 1px solid var(--border);
		text-align: left;
		white-space: nowrap;
	}
	thead th {
		position: sticky;
		top: 0;
		background: var(--surface-2);
		color: var(--ink-2);
		font-weight: 600;
	}
	tbody th {
		font-weight: 500;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.mark {
		width: 1.5rem;
		text-align: center;
	}
	.src {
		font-family: var(--mono);
	}
	.src mark {
		background: color-mix(in srgb, var(--accent) 30%, var(--surface));
		color: var(--ink);
		outline: 1px solid var(--accent);
		border-radius: 3px;
		font-weight: 700;
	}
	tr.key th,
	tr.key td {
		background: color-mix(in srgb, var(--accent) 6%, var(--surface));
	}
	tr.gap th,
	tr.gap td {
		border-top: 2px solid var(--axis);
	}
	.na {
		color: var(--ink-2);
		font-style: italic;
		border: 1px dashed var(--axis);
		border-radius: 4px;
		padding: 0 0.35rem;
	}
	.bad {
		color: var(--critical);
		font-weight: 700;
	}
</style>
