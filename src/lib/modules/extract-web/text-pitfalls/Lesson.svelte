<!--
	The separator lab: the infobox row as readable source (tags dimmed, text pieces as numbered chips), the
	string get_text builds from the pieces, and the number the regex reads from it. Switch the separator and
	watch "6" and "2001" fuse or stay apart.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { snapshotPage } from '#lib/etl/browser.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		CORRECT,
		DAY,
		SEPARATORS,
		URL,
		join,
		piecesRead,
		readCount,
		segments,
		sourceTokens,
		superBowlItem,
		type SeparatorKey
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			separator: 'Separator',
			glued: 'none (notebook)',
			space: 'space',
			bar: 'space-bar-space',
			loading: 'Loading the page …',
			missing: 'The page snapshot could not be loaded.',
			source: 'The HTML of the row',
			sourceHint:
				'Tags are dimmed. Each numbered chip is one text piece. Outlined chips are the ones the regex reads its digits from.',
			dropped: 'dropped: empty after strip',
			piece: 'Piece {n}',
			joined: 'What get_text builds',
			joinedHint:
				'Every kept piece, joined with the separator. ␣ is a space. The regex match is highlighted.',
			call: 'The call',
			result: 'The regex reads',
			nomatch: 'no match',
			gluedWhy:
				'The pieces {pieces} have nothing between them, so their digits form one number: {value}.',
			spaceWhy: 'The space after {pieces} ends the number, so the regex reads {value}.',
			barWhy:
				'Between “championships” and the colon there is now a “|”. The pattern only allows spaces there, so it finds nothing.',
			range:
				'{value} titles is impossible. A range check (0 to 50, the engine’s championship_range rule) would flag it.',
			right: 'This matches the six Super Bowl years in the row.',
			and: 'and'
		},
		de: {
			separator: 'Trennzeichen',
			glued: 'keins (Notebook)',
			space: 'Leerzeichen',
			bar: 'Leerzeichen-Strich-Leerzeichen',
			loading: 'Die Seite wird geladen …',
			missing: 'Der Snapshot der Seite konnte nicht geladen werden.',
			source: 'Das HTML der Zeile',
			sourceHint:
				'Tags sind abgedunkelt. Jeder nummerierte Chip ist ein Textstück. Umrandet sind die Stücke, aus denen der Regex seine Ziffern liest.',
			dropped: 'verworfen: nach strip leer',
			piece: 'Stück {n}',
			joined: 'Was get_text baut',
			joinedHint:
				'Alle behaltenen Stücke, verbunden mit dem Trennzeichen. ␣ ist ein Leerzeichen. Der Treffer des Regex ist markiert.',
			call: 'Der Aufruf',
			result: 'Der Regex liest',
			nomatch: 'kein Treffer',
			gluedWhy:
				'Zwischen den Stücken {pieces} steht nichts, also bilden ihre Ziffern eine Zahl: {value}.',
			spaceWhy: 'Das Leerzeichen nach {pieces} beendet die Zahl, also liest der Regex {value}.',
			barWhy:
				'Zwischen „championships“ und dem Doppelpunkt steht jetzt ein „|“. Das Muster erlaubt dort nur Leerzeichen, also findet es nichts.',
			range:
				'{value} Titel sind unmöglich. Eine Bereichsprüfung (0 bis 50, die Regel championship_range der Engine) würde das melden.',
			right: 'Das passt zu den sechs Super-Bowl-Jahren in der Zeile.',
			and: 'und'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let key = $state<SeparatorKey>('glued');
	let doc = $state<Document | null>(null);
	let status = $state<'loading' | 'ready' | 'missing'>('loading');

	$effect(() => {
		let cancelled = false;
		snapshotPage(DAY, URL).then((d) => {
			if (cancelled) return;
			doc = d;
			status = d && superBowlItem(d) ? 'ready' : 'missing';
		});
		return () => (cancelled = true);
	});

	const li = $derived(doc ? superBowlItem(doc) : null);
	const tokens = $derived(li ? sourceTokens(li) : []);
	const pieces = $derived(tokens.flatMap((t) => (t.kind === 'text' ? [t.piece] : [])));
	const sep = $derived(SEPARATORS[key]);
	const joined = $derived(join(pieces, sep));
	const read = $derived(readCount(joined));
	const parts = $derived(segments(joined, read));
	const fused = $derived(piecesRead(pieces, sep, read));
	const fusedIndexes = $derived(new Set(fused.map((p) => p.index)));
	const quoted = $derived(fused.map((p) => (lang === 'de' ? `„${p.text}“` : `“${p.text}”`)));
	const names = $derived(
		quoted.length > 1
			? `${quoted.slice(0, -1).join(', ')} ${L.and} ${quoted.at(-1)}`
			: quoted.join('')
	);
	const ok = $derived(read.value === CORRECT);

	const explanation = $derived.by(() => {
		if (read.value === null) return L.barWhy;
		if (fused.length > 1) return fill(L.gluedWhy, { pieces: names, value: read.value });
		return fill(L.spaceWhy, { pieces: names, value: read.value });
	});

	/** A space shows as ␣, so a separator is visible. */
	const chars = (s: string) => s.split(/( )/).filter((c) => c !== '');
	const rawLabel = (raw: string) => (raw.includes(' ') ? '&nbsp;' : '␣');

	const code = $derived(python({ separator: sep }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.separator}
			bind:value={key}
			options={[
				{ value: 'glued', label: L.glued },
				{ value: 'space', label: L.space },
				{ value: 'bar', label: L.bar }
			]}
		/>
		<code class="call">get_text({JSON.stringify(sep).replaceAll('"', "'")}, strip=True)</code>
	</div>

	{#if status === 'loading'}
		<p class="note">{L.loading}</p>
	{:else if status === 'missing'}
		<p class="note">{L.missing}</p>
	{:else}
		<div class="views">
			<section>
				<h3>{L.source}</h3>
				<p class="hint">{L.sourceHint}</p>
				<p class="source">
					{#each tokens as t, i (i)}
						{#if t.kind === 'text'}
							<span
								class="piece"
								class:dropped={!t.piece.kept}
								class:read={fusedIndexes.has(t.piece.index)}
							>
								<span class="n">
									<span class="visually-hidden">{fill(L.piece, { n: t.piece.index + 1 })}: </span>{t
										.piece.index + 1}
								</span>
								{#if t.piece.kept}{t.piece.text}{:else}<code>{rawLabel(t.piece.raw)}</code>
									<span class="why">{L.dropped}</span>{/if}
							</span>
						{:else if t.kind === 'open'}
							<code class="tag">&lt;{t.tag}&gt;</code>
						{:else if t.kind === 'close'}
							<code class="tag">&lt;/{t.tag}&gt;</code>
						{:else}
							<code class="tag">&lt;{t.tag}&gt;</code>
						{/if}
					{/each}
				</p>
			</section>

			<section>
				<h3>{L.joined}</h3>
				<p class="hint">{L.joinedHint}</p>
				<p class="joined">
					{#each parts as seg, i (i)}<span class={seg.kind}>
							{#each chars(seg.text) as c, j (j)}{#if c === ' '}<span class="sp">
										␣
									</span>{:else}{c}{/if}{/each}
						</span>{/each}
				</p>
			</section>
		</div>

		<section class="result" class:bad={!ok}>
			<h3>{L.result}</h3>
			<p class="value">
				<code>league_championships = {read.value ?? L.nomatch}</code>
				<span class="mark">{ok ? '✓' : '✗'}</span>
			</p>
			<p class="explain" aria-live="polite">
				{explanation}
				{#if read.value !== null && read.value > 50}
					{fill(L.range, { value: read.value })}
				{:else if ok}
					{L.right}
				{/if}
			</p>
		</section>
	{/if}
</div>

<PythonPanel {code} />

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
	.call {
		color: var(--ink-2);
		font-size: 0.85rem;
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
	.source {
		margin: 0;
		line-height: 2.2;
		overflow-wrap: anywhere;
	}
	.tag {
		color: var(--ink-2);
		font-size: 0.75rem;
		margin: 0 0.1rem;
	}
	.piece {
		display: inline-block;
		font-size: 0.85rem;
		padding: 0.05rem 0.4rem;
		border-radius: 5px;
		border: 1px solid var(--border);
		background: var(--surface-2);
		color: var(--ink);
		line-height: 1.5;
	}
	.piece .n {
		font-size: 0.7rem;
		color: var(--ink-2);
		margin-right: 0.3rem;
		font-variant-numeric: tabular-nums;
	}
	.piece.dropped {
		border-style: dashed;
		border-color: var(--axis);
		background: var(--surface);
		color: var(--ink-2);
	}
	.piece.dropped code,
	.piece .why {
		font-size: 0.72rem;
	}
	.piece.read {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
		background: color-mix(in srgb, var(--accent) 16%, var(--surface));
	}
	.joined {
		hyphens: manual; /* extracted text: never split by German hyphenation */
		margin: 0;
		padding: 0.6rem 0.7rem;
		border-radius: 6px;
		border: 1px solid var(--border);
		background: var(--surface-2);
		font-family: var(--mono);
		font-size: 0.85rem;
		line-height: 1.6;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.joined .sp {
		color: var(--ink-2);
		opacity: 0.8;
	}
	.joined .match {
		background: color-mix(in srgb, var(--accent) 14%, var(--surface-2));
		border-radius: 3px;
	}
	.joined .digits {
		background: color-mix(in srgb, var(--accent) 32%, var(--surface-2));
		border-radius: 3px;
		font-weight: 700;
		outline: 1px solid var(--accent);
	}
	.value {
		margin: 0.3rem 0 0;
		display: flex;
		gap: 0.6rem;
		align-items: center;
		font-size: 1.05rem;
		font-weight: 600;
		color: var(--good);
	}
	.result.bad .value {
		color: var(--critical);
	}
	/* The number itself stays readable on the code tint; the ✓/✗ mark carries the colour. */
	.value code {
		color: var(--ink);
	}
	.mark {
		font-size: 1.2rem;
	}
	.explain {
		margin: 0.4rem 0 0;
		min-height: 3em;
		color: var(--ink);
	}
</style>
