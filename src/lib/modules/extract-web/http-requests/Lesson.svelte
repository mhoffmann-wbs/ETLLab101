<!--
	The request timeline: the engine's Fetcher sends one request for a team page to a simulated server.
	Each attempt is a light wait segment (polite delay, backoff or Retry-After) followed by a solid segment
	for the request itself, labelled with its status. The status table below marks the last answer.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		DAY,
		fetchPage,
		RETRYABLE,
		STATUS_KEYS,
		seconds,
		SERVERS,
		statusKey,
		statusLabel,
		type Result,
		type Server,
		type StatusKey
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			userAgent: 'User-Agent',
			uaDefault: 'python-requests default',
			uaOwn: 'descriptive',
			server: 'The server',
			servers: {
				normal: 'normal',
				busy: 'busy (429)',
				polite: 'sends Retry-After',
				down: 'down (503)',
				slow: 'slow'
			},
			retries: 'Retries',
			backoff: 'Backoff',
			fixed: 'fixed (1 s)',
			exponential: 'doubling (1, 2, 4 s)',
			timeout: 'Timeout',
			timeout15: '15 s',
			timeoutNone: 'none',
			fixedNote: 'Polite delay before every request: 100 ms. Results are cached.',
			loading: 'Sending the request …',
			timeline: 'The attempts on a time axis',
			attempt: 'Attempt {n}',
			wait: 'wait',
			request: 'request',
			waitedThen: 'waited {wait}, then {status} after {ms}',
			hangLabel: '10 min',
			axisZero: '0',
			okOne: 'Page received after {n} attempt in {s}.',
			okMany: 'Page received after {n} attempts in {s}.',
			hang: 'No answer. Without a timeout the run waited {s} and gave up: one hanging server stalls everything.',
			f403: 'Failed after {n} attempt in {s}: 403 means the server refuses who you are. Retrying never helps. Send a descriptive User-Agent.',
			fOff: 'Failed after {n} attempt in {s}: retries are off, so one {status} ended the run.',
			fUsed:
				'Failed after {n} attempts in {s}: the server still answered {status}. All {retries} retries are used.',
			table: 'What each answer means',
			colStatus: 'Status',
			colMeans: 'Means',
			colRetry: 'Retry?',
			last: 'last answer',
			yes: 'yes',
			no: 'no',
			rows: {
				ok: ['200', 'Here is the page.', 'not needed: read it'],
				'403': ['403', 'The server refuses who you are.', 'no: change your request'],
				'404': ['404', 'There is no such page.', 'no: it will not appear'],
				'429': ['429', 'Too many requests.', 'yes, after a wait (Retry-After)'],
				'5xx': ['500, 502, 503', 'The server has trouble.', 'yes, with backoff'],
				timeout: ['timeout', 'No answer in time.', 'yes, with a timeout set']
			} as Record<StatusKey, [string, string, string]>
		},
		de: {
			userAgent: 'User-Agent',
			uaDefault: 'Standard von python-requests',
			uaOwn: 'aussagekräftig',
			server: 'Der Server',
			servers: {
				normal: 'normal',
				busy: 'überlastet (429)',
				polite: 'sendet Retry-After',
				down: 'ausgefallen (503)',
				slow: 'langsam'
			},
			retries: 'Wiederholungen',
			backoff: 'Backoff',
			fixed: 'fest (1 s)',
			exponential: 'verdoppelnd (1, 2, 4 s)',
			timeout: 'Timeout',
			timeout15: '15 s',
			timeoutNone: 'keiner',
			fixedNote: 'Höfliche Pause vor jeder Anfrage: 100 ms. Ergebnisse werden zwischengespeichert.',
			loading: 'Die Anfrage wird gesendet …',
			timeline: 'Die Versuche auf einer Zeitachse',
			attempt: 'Versuch {n}',
			wait: 'Wartezeit',
			request: 'Anfrage',
			waitedThen: '{wait} gewartet, dann {status} nach {ms}',
			hangLabel: '10 min',
			axisZero: '0',
			okOne: 'Seite nach {n} Versuch in {s} erhalten.',
			okMany: 'Seite nach {n} Versuchen in {s} erhalten.',
			hang: 'Keine Antwort. Ohne Timeout hat der Lauf {s} gewartet und aufgegeben: Ein hängender Server hält alles an.',
			f403: 'Gescheitert nach {n} Versuch in {s}: 403 heißt, der Server lehnt dich als Absender ab. Wiederholen hilft nie. Sende einen aussagekräftigen User-Agent.',
			fOff: 'Gescheitert nach {n} Versuch in {s}: Wiederholungen sind aus, also beendete ein einziges {status} den Lauf.',
			fUsed:
				'Gescheitert nach {n} Versuchen in {s}: Der Server antwortete weiter mit {status}. Alle {retries} Wiederholungen sind verbraucht.',
			table: 'Was jede Antwort bedeutet',
			colStatus: 'Status',
			colMeans: 'Bedeutet',
			colRetry: 'Wiederholen?',
			last: 'letzte Antwort',
			yes: 'ja',
			no: 'nein',
			rows: {
				ok: ['200', 'Hier ist die Seite.', 'nicht nötig: lies sie'],
				'403': ['403', 'Der Server lehnt dich als Absender ab.', 'nein: ändere deine Anfrage'],
				'404': ['404', 'Diese Seite gibt es nicht.', 'nein: sie erscheint nicht'],
				'429': ['429', 'Zu viele Anfragen.', 'ja, nach einer Pause (Retry-After)'],
				'5xx': ['500, 502, 503', 'Der Server hat Probleme.', 'ja, mit Backoff'],
				timeout: ['timeout', 'Keine Antwort rechtzeitig.', 'ja, mit gesetztem Timeout']
			} as Record<StatusKey, [string, string, string]>
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const decimal = $derived(lang === 'de' ? ',' : '.');
	const sec = (ms: number) => seconds(ms, decimal);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let userAgent = $state<'default' | 'own'>('own');
	let server = $state<Server>('busy');
	let retries = $state<0 | 1 | 2 | 3>(3);
	let backoff = $state<'fixed' | 'exponential'>('exponential');
	let timeout = $state<'15' | 'none'>('15');

	let result = $state<Result | null>(null);

	// The Fetcher is async: run it again whenever a control changes, and drop answers that arrive late.
	$effect(() => {
		const controls = {
			userAgent: userAgent === 'own',
			server,
			retries,
			backoff,
			timeoutMs: timeout === '15' ? 15_000 : null
		};
		let current = true;
		fetchPage(controls).then((r) => {
			if (current) result = r;
		});
		return () => {
			current = false;
		};
	});

	/** The attempts laid out on the axis, as percentages of the total time. */
	const bars = $derived.by(() => {
		if (!result) return null;
		const { attempts, hung, ms } = result;
		const total = hung ? 1 : ms;
		let start = 0;
		return attempts.map((a, i) => {
			const row = hung
				? { left: 0, wait: 2, request: 98 }
				: {
						left: (start / total) * 100,
						wait: (a.wait / total) * 100,
						request: ((a.ms - a.wait) / total) * 100
					};
			start += a.ms;
			return { ...row, a, key: statusKey(a), n: i + 1 };
		});
	});

	/** Axis ticks every 1, 2, 5, 10 … seconds, at most eight. */
	const ticks = $derived.by(() => {
		if (!result || result.hung) return [];
		const steps = [1, 2, 5, 10, 20, 50];
		const step = steps.find((s) => result!.ms / 1000 / s <= 8) ?? 50;
		const out: { at: number; label: string }[] = [];
		for (let s = 0; s * 1000 <= result.ms; s += step) {
			out.push({ at: ((s * 1000) / result.ms) * 100, label: `${s}` });
		}
		return out;
	});

	const lastKey = $derived(result?.attempts.at(-1) ? statusKey(result.attempts.at(-1)!) : null);

	const outcome = $derived.by(() => {
		if (!result) return L.loading;
		const n = result.attempts.length;
		const last = result.attempts[n - 1];
		const vars = {
			n,
			s: result.hung ? '10 min' : sec(result.ms),
			status: statusLabel(last),
			retries
		};
		if (result.ok) return fill(n === 1 ? L.okOne : L.okMany, vars);
		if (result.hung) return fill(L.hang, vars);
		if (last.status === 403) return fill(L.f403, vars);
		return fill(retries === 0 ? L.fOff : L.fUsed, vars);
	});

	const code = $derived(python({ userAgent: userAgent === 'own' }));
</script>

<div class="lesson panel">
	<div class="controls">
		<div class="control">
			<SegmentedControl
				label={L.userAgent}
				bind:value={userAgent}
				options={[
					{ value: 'default', label: L.uaDefault },
					{ value: 'own', label: L.uaOwn }
				]}
			/>
		</div>
		<div class="control">
			<SegmentedControl
				label={L.server}
				bind:value={server}
				options={SERVERS.map((s) => ({ value: s, label: L.servers[s] }))}
			/>
		</div>
		<div class="control">
			<SegmentedControl
				label={L.retries}
				bind:value={retries}
				options={[
					{ value: 0, label: '0' },
					{ value: 1, label: '1' },
					{ value: 2, label: '2' },
					{ value: 3, label: '3' }
				]}
			/>
		</div>
		<div class="control">
			<SegmentedControl
				label={L.backoff}
				bind:value={backoff}
				options={[
					{ value: 'fixed', label: L.fixed },
					{ value: 'exponential', label: L.exponential }
				]}
			/>
		</div>
		<div class="control">
			<SegmentedControl
				label={L.timeout}
				bind:value={timeout}
				options={[
					{ value: '15', label: L.timeout15 },
					{ value: 'none', label: L.timeoutNone }
				]}
			/>
		</div>
	</div>
	<p class="note">{L.fixedNote}</p>

	<section>
		<h3>{L.timeline}</h3>
		{#if bars && result}
			<ol class="attempts">
				{#each bars as b (b.n)}
					<li>
						<span class="label">
							{fill(L.attempt, { n: b.n })}: <strong>{statusLabel(b.a)}</strong>
							<span class="visually-hidden">
								({fill(L.waitedThen, {
									wait: sec(b.a.wait),
									status: statusLabel(b.a),
									ms: result.hung ? '10 min' : sec(b.a.ms - b.a.wait)
								})})
							</span>
						</span>
						<span class="track" aria-hidden="true">
							<span class="seg waiting" style:left="{b.left}%" style:width="{b.wait}%"></span>
							<span
								class="seg req s-{b.key}"
								class:hang={result.hung}
								style:left="{b.left + b.wait}%"
								style:width="max({b.request}%, 4px)"
							>
								{#if result.hung}{L.hangLabel}{/if}
							</span>
						</span>
					</li>
				{/each}
			</ol>
			<div class="axis" aria-hidden="true">
				<span class="label"></span>
				<span class="track">
					{#if result.hung}
						<span class="tick" style:left="0%">0</span>
						<span class="tick end">10 min</span>
					{:else}
						{#each ticks as t (t.at)}
							<span class="tick" style:left="{t.at}%">{t.label}</span>
						{/each}
						<span class="unit">s</span>
					{/if}
				</span>
			</div>
			<p class="legend" aria-hidden="true">
				<span class="key waiting"></span>
				{L.wait}
				<span class="key req s-ok"></span>
				{L.request}
			</p>
		{:else}
			<p class="note">{L.loading}</p>
		{/if}
		<p class="outcome" class:bad={result && !result.ok} aria-live="polite">
			{result ? (result.ok ? '✓ ' : '✗ ') : ''}{outcome}
		</p>
	</section>

	<section>
		<h3>{L.table}</h3>
		<table class="codes">
			<thead>
				<tr>
					<th scope="col">{L.colStatus}</th>
					<th scope="col">{L.colMeans}</th>
					<th scope="col">{L.colRetry}</th>
					<th scope="col"><span class="visually-hidden">{L.last}</span></th>
				</tr>
			</thead>
			<tbody>
				{#each STATUS_KEYS as k (k)}
					{@const [status, means, retry] = L.rows[k]}
					<tr class:last={lastKey === k}>
						<th scope="row">{status}</th>
						<td>{means}</td>
						<td>
							{k === 'ok' ? '–' : RETRYABLE.includes(k) ? '✓' : '✗'}
							{retry}
						</td>
						<td class="mark">
							{#if lastKey === k}◀ {L.last}{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
</div>

<PythonPanel {code} day={DAY} />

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
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	.note {
		margin: 0;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.attempts {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.35rem;
	}
	.attempts li,
	.axis {
		display: grid;
		grid-template-columns: 8.5rem minmax(0, 1fr);
		gap: 0.6rem;
		align-items: center;
	}
	.label {
		font-size: 0.85rem;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	.track {
		position: relative;
		height: 1.6rem;
		border-left: 1px solid var(--axis);
		background: color-mix(in srgb, var(--grid) 50%, transparent);
		border-radius: 0 4px 4px 0;
	}
	.axis .track {
		height: 1.3rem;
		border-left: 0;
		background: none;
		border-top: 1px solid var(--axis);
		border-radius: 0;
	}
	.tick {
		position: absolute;
		top: 0.1rem;
		font-size: 0.75rem;
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}
	.tick.end {
		right: 0;
	}
	.unit {
		position: absolute;
		right: 0;
		top: 0.1rem;
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.seg {
		position: absolute;
		top: 2px;
		bottom: 2px;
		border-radius: 3px;
		box-sizing: border-box;
		font-size: 0.75rem;
		line-height: 1.4rem;
		color: var(--ink);
		text-align: center;
		overflow: hidden;
		white-space: nowrap;
	}
	.seg.waiting,
	.key.waiting {
		background: color-mix(in srgb, var(--accent) 14%, var(--surface));
		border: 1px dashed var(--accent);
	}
	.seg.req,
	.key.req {
		--c: var(--series-4);
		background: color-mix(in srgb, var(--c) 55%, var(--surface));
		border: 1px solid var(--c);
	}
	.req.s-ok {
		--c: var(--good);
	}
	.req.s-403,
	.req.s-404,
	.req.s-timeout {
		--c: var(--critical);
	}
	/* a bar that runs off the scale: dashed, open at the right */
	.seg.hang {
		border-right: 0;
		border-radius: 3px 0 0 3px;
		background: repeating-linear-gradient(
			135deg,
			color-mix(in srgb, var(--critical) 45%, var(--surface)) 0 8px,
			color-mix(in srgb, var(--critical) 25%, var(--surface)) 8px 16px
		);
		font-weight: 600;
	}
	.legend {
		margin: 0.4rem 0 0;
		font-size: 0.8rem;
		color: var(--ink-2);
		display: flex;
		gap: 0.4rem;
		align-items: center;
		flex-wrap: wrap;
	}
	.key {
		display: inline-block;
		width: 1.4rem;
		height: 0.8rem;
		border-radius: 3px;
		box-sizing: border-box;
	}
	.key + .key,
	.legend .key.req {
		margin-left: 0.8rem;
	}
	.outcome {
		margin: 0.6rem 0 0;
		min-height: 3em;
		font-weight: 600;
		color: var(--ink);
	}
	.outcome.bad {
		color: var(--critical);
	}
	.codes {
		border-collapse: collapse;
		width: 100%;
		font-size: 0.85rem;
	}
	.codes th,
	.codes td {
		text-align: left;
		padding: 0.3rem 0.5rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
	}
	.codes thead th {
		color: var(--ink-2);
	}
	.codes tbody th {
		font-family: var(--mono);
		white-space: nowrap;
	}
	.codes tr.last {
		background: color-mix(in srgb, var(--accent) 14%, var(--surface));
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.mark {
		white-space: nowrap;
		font-weight: 600;
	}
	@media (max-width: 600px) {
		.attempts li,
		.axis {
			grid-template-columns: 6.5rem minmax(0, 1fr);
		}
		.mark {
			white-space: normal;
		}
	}
</style>
