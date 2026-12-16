<!--
	Save the 32 teams as a CSV file in one encoding, read it in another. Shows the bytes around the
	Chiefs' dash (hex, the non-ASCII bytes highlighted), the decoded rows around the Chiefs with the
	broken cell marked, and how many of the 32 rows changed.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { CHIEFS, HEADER, TEAMS, bytesAround, roundTrip, type Encoding } from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			saved: 'Saved as',
			read: 'Read as',
			bytes: 'The bytes of the file around the Chiefs’ mascot',
			bytesHint: 'The file holds the bytes, never the characters. Highlighted: not ASCII.',
			rows: 'The rows you read',
			rowsHint: 'The Chiefs and their neighbours. Everything else in the file is ASCII.',
			ok: 'ok',
			bad: 'changed',
			count: '{n} of {total} rows changed.',
			same: 'Saved and read as UTF-8: every character comes back as it was written. The en dash is the three bytes E2 80 93.',
			same1252:
				'Saved and read as Windows-1252: every character comes back. The en dash is the single byte 96, so the file is 6 bytes shorter.',
			mojibake:
				'Saved as UTF-8, read as Windows-1252: the three bytes E2 80 93 are read as three characters, “â”, “€” and ““”. No error, just mojibake. Python reads the same text.',
			replacement:
				'Saved as Windows-1252, read as UTF-8: the byte 96 is not valid UTF-8. Here the browser’s decoder shows “�” (U+FFFD) instead. Python in strict mode stops with a UnicodeDecodeError.',
			mascot: 'mascot as read'
		},
		de: {
			saved: 'Gespeichert als',
			read: 'Gelesen als',
			bytes: 'Die Bytes der Datei rund um das Maskottchen der Chiefs',
			bytesHint: 'Die Datei enthält Bytes, nie Zeichen. Hervorgehoben: kein ASCII.',
			rows: 'Die Zeilen, die du liest',
			rowsHint: 'Die Chiefs und ihre Nachbarn. Alles andere in der Datei ist ASCII.',
			ok: 'ok',
			bad: 'verändert',
			count: '{n} von {total} Zeilen verändert.',
			same: 'Als UTF-8 gespeichert und gelesen: Jedes Zeichen kommt so zurück, wie es geschrieben wurde. Der Halbgeviertstrich (en dash) sind die drei Bytes E2 80 93.',
			same1252:
				'Als Windows-1252 gespeichert und gelesen: Jedes Zeichen kommt zurück. Der Halbgeviertstrich ist das eine Byte 96, die Datei ist also 6 Bytes kürzer.',
			mojibake:
				'Als UTF-8 gespeichert, als Windows-1252 gelesen: Die drei Bytes E2 80 93 werden zu drei Zeichen, „â“, „€“ und „““. Kein Fehler, nur Mojibake. Python liest denselben Text.',
			replacement:
				'Als Windows-1252 gespeichert, als UTF-8 gelesen: Das Byte 96 ist kein gültiges UTF-8. Der Decoder des Browsers zeigt hier stattdessen „�“ (U+FFFD). Python bricht im strengen Modus mit einem UnicodeDecodeError ab.',
			mascot: 'Maskottchen, wie gelesen'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let saved = $state<Encoding>('utf-8');
	let read = $state<Encoding>('utf-8');

	const options = [
		{ value: 'utf-8' as const, label: 'UTF-8' },
		{ value: 'windows-1252' as const, label: 'Windows-1252' }
	];

	const r = $derived(roundTrip(saved, read));
	const hex = $derived(bytesAround(r.bytes));
	const shown = [CHIEFS - 1, CHIEFS, CHIEFS + 1];
	const explanation = $derived(
		saved === read
			? saved === 'utf-8'
				? L.same
				: L.same1252
			: saved === 'utf-8'
				? L.mojibake
				: L.replacement
	);
	const python_ = (e: Encoding) => (e === 'utf-8' ? 'utf-8' : 'cp1252');
	const code = $derived(python({ saved: python_(saved), read: python_(read) }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl label={L.saved} bind:value={saved} {options} />
		<SegmentedControl label={L.read} bind:value={read} {options} />
	</div>

	<p class="explain" aria-live="polite">{explanation}</p>

	<section>
		<h3>{L.bytes}</h3>
		<p class="hint">{L.bytesHint}</p>
		<p class="hex">
			{#each hex as b, i (i)}<span class="byte" class:hot={b.hot}>{b.hex}</span>{/each}
		</p>
	</section>

	<section>
		<h3>{L.rows}</h3>
		<p class="hint">{L.rowsHint}</p>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scrollable region must be focusable) -->
		<div class="scroll" role="region" aria-label={L.rows} tabindex="0">
			<table>
				<thead>
					<tr>
						<th scope="col">#</th>
						{#each HEADER as h (h)}<th scope="col">{h}</th>{/each}
						<th scope="col"><span class="visually-hidden">{L.ok}</span></th>
					</tr>
				</thead>
				<tbody>
					{#each shown as i (i)}
						<tr>
							<td class="idx">{i + 1}</td>
							{#each r.rows[i] as value, j (j)}
								{@const broken = value !== TEAMS[i][j]}
								<td class:broken>
									{value}{#if broken}<span class="x" aria-hidden="true">✗</span>{/if}
								</td>
							{/each}
							<td class="mark">
								{#if r.changed.includes(i)}<span class="bad">✗ {L.bad}</span>{:else}✓{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="verdict" class:bad={r.changed.length > 0}>
			{fill(L.count, { n: r.changed.length, total: r.total })}
		</p>
	</section>
</div>

<PythonPanel {code} />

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
		gap: 0.6rem 1.5rem;
		align-items: center;
	}
	.explain {
		margin: 0;
		min-height: 4.5em;
		color: var(--ink);
		hyphens: manual;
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
	.hex {
		margin: 0;
		font-family: var(--mono);
		font-size: 0.95rem;
		line-height: 2;
		hyphens: manual;
	}
	.x {
		margin-left: 0.3em;
	}
	.byte {
		margin-right: 0.3em;
		padding: 0.1rem 0.25rem;
		border-radius: 4px;
		color: var(--ink);
	}
	.byte.hot {
		background: color-mix(in srgb, var(--series-2) 30%, var(--surface));
		outline: 2px solid var(--series-2-ink);
		outline-offset: -1px;
		font-weight: 700;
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
		padding: 0.25rem 0.5rem;
		border-bottom: 1px solid var(--grid);
		vertical-align: top;
		color: var(--ink);
	}
	th {
		font-family: var(--mono);
		font-weight: 600;
		color: var(--ink-2);
	}
	.idx {
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}
	td.broken {
		background: color-mix(in srgb, var(--critical) 14%, var(--surface));
		outline: 2px solid var(--critical);
		outline-offset: -2px;
	}
	.mark {
		white-space: nowrap;
	}
	.bad {
		color: var(--critical);
		font-weight: 600;
	}
	.verdict {
		margin: 0.5rem 0 0;
		font-weight: 600;
	}
</style>
