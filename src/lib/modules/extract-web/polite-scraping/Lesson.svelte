<!--
	The crawl of the notebook as 33 tiles (the NFL page and 32 teams). Each team page is used three times,
	once per team function. Without a cache every use is a request; with one, only the first is. Totals
	come from the engine's Fetcher (simulated clock). The play-through lights up the tiles in request order.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import type { FetchDetail } from '#lib/etl/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import { TEAMS, crawl, pageUses, perSecond, seconds } from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			cache: 'Cache',
			on: 'on',
			off: 'off',
			delay: 'Polite delay',
			none: 'none',
			loading: 'Running the crawl …',
			play: 'Play in request order',
			pause: 'Pause',
			again: 'Show all',
			progress: 'Request {n} of {total}',
			pages: 'The 33 pages of the crawl',
			legend: '● request sent, ○ answered from the cache (no request)',
			nfl: 'NFL',
			sent: 'sent',
			cachedHit: 'cached',
			x: '×',
			totals: 'Requests sent',
			time: 'Run time',
			rate: 'Requests per second',
			sec: 's',
			sentence:
				'{sent} requests sent for 33 pages ({hits} answered from the cache). Simulated run time {time} s, {rate} requests per second.',
			sentenceNoCache:
				'{sent} requests sent for 33 pages (no cache, so every use is a request). Simulated run time {time} s, {rate} requests per second.'
		},
		de: {
			cache: 'Cache',
			on: 'an',
			off: 'aus',
			delay: 'Höfliche Pause',
			none: 'keine',
			loading: 'Der Crawl läuft …',
			play: 'In Anfragereihenfolge abspielen',
			pause: 'Pause',
			again: 'Alles zeigen',
			progress: 'Anfrage {n} von {total}',
			pages: 'Die 33 Seiten des Crawls',
			legend: '● Anfrage gesendet, ○ aus dem Cache beantwortet (keine Anfrage)',
			nfl: 'NFL',
			sent: 'gesendet',
			cachedHit: 'aus dem Cache',
			x: '×',
			totals: 'Gesendete Anfragen',
			time: 'Laufzeit',
			rate: 'Anfragen pro Sekunde',
			sec: 's',
			sentence:
				'{sent} Anfragen für 33 Seiten gesendet ({hits} aus dem Cache beantwortet). Simulierte Laufzeit {time} s, {rate} Anfragen pro Sekunde.',
			sentenceNoCache:
				'{sent} Anfragen für 33 Seiten gesendet (ohne Cache ist jede Nutzung eine Anfrage). Simulierte Laufzeit {time} s, {rate} Anfragen pro Sekunde.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));
	const num = (v: number) => v.toFixed(1).replace('.', lang === 'de' ? ',' : '.');

	let cache = $state<'on' | 'off'>('off');
	let delay = $state<'0' | '100' | '1000'>('0');
	let detail = $state<FetchDetail | null>(null);
	let step = $state(0);
	let playing = $state(false);

	// The crawl is async (simulated clock): run it again whenever a control changes.
	$effect(() => {
		const options = { cache: cache === 'on', delayMs: Number(delay) };
		let stale = false;
		crawl(options).then((d) => {
			if (stale) return;
			detail = d;
			step = d.requests.length;
			playing = false;
		});
		return () => {
			stale = true;
		};
	});

	const total = $derived(detail?.requests.length ?? 0);
	const uses = $derived(detail ? pageUses(detail) : []);

	$effect(() => {
		if (!playing) return;
		const timer = setInterval(() => {
			if (step >= total) playing = false;
			else step++;
		}, 70);
		return () => clearInterval(timer);
	});

	/** The URL of the request played last. */
	const currentUrl = $derived(step > 0 && step <= total ? detail?.requests[step - 1].url : null);

	const label = (i: number) => (i === 0 ? L.nfl : TEAMS[i - 1].split(' ').slice(-1)[0]);
	const hits = $derived(detail ? detail.requests.filter((r) => r.cached).length : 0);
	const sentence = $derived(
		detail
			? fill(hits ? L.sentence : L.sentenceNoCache, {
					sent: detail.sent,
					hits,
					time: num(seconds(detail)),
					rate: num(perSecond(detail))
				})
			: L.loading
	);

	const code = $derived(python({ cache: cache === 'on' }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.cache}
			bind:value={cache}
			options={[
				{ value: 'off', label: L.off },
				{ value: 'on', label: L.on }
			]}
		/>
		<SegmentedControl
			label={L.delay}
			bind:value={delay}
			options={[
				{ value: '0', label: L.none },
				{ value: '100', label: '100 ms' },
				{ value: '1000', label: '1 s' }
			]}
		/>
	</div>

	<div class="player">
		<Button
			onclick={() => (step >= total ? ((step = 0), (playing = true)) : (playing = !playing))}
			disabled={!detail}
		>
			{playing ? L.pause : L.play}
		</Button>
		<Button onclick={() => ((playing = false), (step = total))} disabled={!detail || step >= total}>
			{L.again}
		</Button>
		<span class="progress">{fill(L.progress, { n: step, total })}</span>
	</div>

	<div class="totals">
		<div class="stat">
			<span class="k">{L.totals}</span>
			<span class="v">{detail?.sent ?? '…'}</span>
		</div>
		<div class="stat">
			<span class="k">{L.time}</span>
			<span class="v">{detail ? `${num(seconds(detail))} ${L.sec}` : '…'}</span>
		</div>
		<div class="stat">
			<span class="k">{L.rate}</span>
			<span class="v">{detail ? num(perSecond(detail)) : '…'}</span>
		</div>
	</div>
	<p class="explain" aria-live="polite">{sentence}</p>

	<section>
		<h3>{L.pages}</h3>
		<p class="hint">{L.legend}</p>
		<ul class="tiles">
			{#each uses as page, i (page.url)}
				{@const seen = page.order.filter((o) => o.n < step)}
				<li
					class="tile"
					class:lit={seen.length > 0}
					class:current={currentUrl === page.url}
					class:dup={page.sent > 1}
				>
					<span class="name" title={i === 0 ? page.url : TEAMS[i - 1]}>{label(i)}</span>
					<span class="marks" aria-hidden="true">
						{#each page.order as o (o.n)}
							<span class="mark" class:shown={o.n < step}>{o.cached ? '○' : '●'}</span>
						{/each}
					</span>
					<span class="count">
						{L.x}{page.order.length}
						<span class="visually-hidden">
							: {page.sent}
							{L.sent}{#if page.cached}, {page.cached} {L.cachedHit}{/if}
						</span>
					</span>
				</li>
			{/each}
		</ul>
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
	.progress {
		color: var(--ink-2);
		font-size: 0.9rem;
		font-variant-numeric: tabular-nums;
	}
	.totals {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: 0.6rem;
	}
	.stat {
		display: grid;
		gap: 0.1rem;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface-2);
	}
	.k {
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.v {
		font-size: 1.4rem;
		font-weight: 600;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	.explain {
		margin: 0;
		min-height: 3em;
		color: var(--ink);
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
	.tiles {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(6.2rem, 1fr));
		gap: 0.4rem;
	}
	.tile {
		display: grid;
		gap: 0.1rem;
		padding: 0.3rem 0.45rem;
		border-radius: 6px;
		border: 1px dashed var(--axis);
		background: var(--surface);
		color: var(--ink-2);
		font-size: 0.8rem;
		transition:
			background-color 0.2s,
			border-color 0.2s;
	}
	.tile.lit {
		border-style: solid;
		border-color: var(--border);
		background: var(--surface-2);
		color: var(--ink);
	}
	.tile.lit.dup {
		background: color-mix(in srgb, var(--critical) 14%, var(--surface));
	}
	.tile.current {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.name {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.marks {
		display: flex;
		gap: 0.15rem;
		min-height: 1.1em;
		line-height: 1.1;
	}
	.mark {
		visibility: hidden;
	}
	.mark.shown {
		visibility: visible;
	}
	.count {
		font-variant-numeric: tabular-nums;
	}
	@media (prefers-reduced-motion: reduce) {
		.tile {
			transition: none;
		}
	}
</style>
