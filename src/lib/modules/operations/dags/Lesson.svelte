<!--
	The pipeline as a DAG of ten tasks, drawn top to bottom. Press a task to make it fail: it turns red, and
	every task that depends on it is skipped (upstream failed). Below, the cost of a rerun: everything, or
	only the tasks that did not succeed, in requests, seconds and statements measured on a real run. The
	Python panel runs the same rules with graphlib. Facts are pinned in dags.test.ts.
-->
<script lang="ts">
	import { browserContext } from '#lib/etl/browser.ts';
	import { currentLang } from '#lib/i18n/index.ts';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import {
		DAY,
		measure,
		rerun,
		states,
		total,
		type Cost,
		type Scope,
		type TaskId,
		type TaskState
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			hint: 'Press a task to make it fail in this run. Press it again to let it succeed.',
			graph: 'The tasks of one run, top to bottom',
			state: {
				success: 'success',
				failed: 'failed',
				upstream_failed: 'skipped: upstream failed'
			} satisfies Record<TaskState, string>,
			fails: 'fails',
			reset: 'Let every task succeed',
			measuring: `Measuring a real run of ${DAY} …`,
			failedToRun: 'The run could not finish: {error}',
			cost: {
				request: '1 request',
				requests: '{n} requests',
				seconds: '{n} s',
				statements: '{n} statements'
			},
			rerun: 'The next try',
			scopes: {
				all: 'rerun everything',
				failed: 'rerun what did not succeed'
			} satisfies Record<Scope, string>,
			tasks: 'Tasks that run again',
			none: 'none: the run succeeded',
			totals: 'It costs',
			saved:
				'This only works if the tasks that succeeded saved their output (the pages, the extracted rows) where the rerun can read it.'
		},
		de: {
			hint: 'Klicke auf eine Aufgabe, damit sie in diesem Lauf fehlschlägt. Klicke noch einmal, damit sie gelingt.',
			graph: 'Die Aufgaben eines Laufs, von oben nach unten',
			state: {
				success: 'erfolgreich',
				failed: 'fehlgeschlagen',
				upstream_failed: 'übersprungen: Vorgänger fehlgeschlagen'
			} satisfies Record<TaskState, string>,
			fails: 'schlägt fehl',
			reset: 'Jede Aufgabe gelingen lassen',
			measuring: `Ein echter Lauf vom ${DAY} wird gemessen …`,
			failedToRun: 'Der Lauf konnte nicht beendet werden: {error}',
			cost: {
				request: '1 Anfrage',
				requests: '{n} Anfragen',
				seconds: '{n} s',
				statements: '{n} Statements'
			},
			rerun: 'Der nächste Versuch',
			scopes: {
				all: 'alles wiederholen',
				failed: 'wiederholen, was nicht gelang'
			} satisfies Record<Scope, string>,
			tasks: 'Aufgaben, die noch einmal laufen',
			none: 'keine: Der Lauf war erfolgreich',
			totals: 'Das kostet',
			saved:
				'Das geht nur, wenn die erfolgreichen Aufgaben ihre Ausgabe (die Seiten, die extrahierten Zeilen) gespeichert haben, wo die Wiederholung sie lesen kann.'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	/** The layers of the drawing: each row runs after the one above it. */
	const ROWS: TaskId[][] = [
		['fetch_nfl'],
		['extract_table'],
		['fetch_teams'],
		['extract_teams'],
		['transform'],
		['validate'],
		['load_teams'],
		['load_conferences', 'load_personnel', 'load_championships']
	];

	let failing = $state<TaskId[]>(['load_personnel']);
	let scope = $state<Scope>('failed');
	let cost = $state<Record<TaskId, Cost> | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		let cancelled = false;
		browserContext('sqlite', [], 'lessons')
			.then((ctx) => measure(ctx))
			.then((c) => {
				if (!cancelled) cost = c;
			})
			.catch((e) => (error = e instanceof Error ? e.message : String(e)));
		return () => (cancelled = true);
	});

	const taskState = $derived(states(failing));
	const again = $derived(rerun(scope, taskState));
	const sum = $derived(cost ? total(again, cost) : null);

	function toggle(t: TaskId) {
		failing = failing.includes(t) ? failing.filter((x) => x !== t) : [...failing, t];
	}
	const costText = (c: Cost) =>
		[
			c.requests === 1
				? L.cost.request
				: c.requests
					? fill(L.cost.requests, { n: c.requests })
					: '',
			c.ms ? fill(L.cost.seconds, { n: (c.ms / 1000).toFixed(1) }) : '',
			c.statements ? fill(L.cost.statements, { n: c.statements }) : ''
		]
			.filter(Boolean)
			.join(' · ');

	const code = $derived(python({ failing }));
</script>

<div class="lesson panel">
	<p class="hint">{L.hint}</p>
	<section aria-label={L.graph}>
		<ol class="dag">
			{#each ROWS as row, r (r)}
				<li class="row" class:fan={row.length > 1}>
					{#each row as t (t)}
						<button
							type="button"
							class="task {taskState[t]}"
							aria-pressed={failing.includes(t)}
							onclick={() => toggle(t)}
						>
							<code class="name">{t}</code>
							<span class="st">
								<span aria-hidden="true">
									{taskState[t] === 'success' ? '✓' : taskState[t] === 'failed' ? '✗' : '–'}
								</span>
								{L.state[taskState[t]]}
							</span>
							{#if cost && costText(cost[t])}<span class="cost">{costText(cost[t])}</span>{/if}
						</button>
					{/each}
				</li>
			{/each}
		</ol>
	</section>
	<div class="player">
		<Button onclick={() => (failing = [])} disabled={!failing.length}>{L.reset}</Button>
		{#if error}<span class="status">{fill(L.failedToRun, { error })}</span>{:else if !cost}<span
				class="status"
			>
				{L.measuring}
			</span>{/if}
	</div>

	<section>
		<h3>{L.rerun}</h3>
		<SegmentedControl
			label={L.rerun}
			hideLabel
			options={(['all', 'failed'] as const).map((s) => ({ value: s, label: L.scopes[s] }))}
			bind:value={scope}
		/>
		<p class="again">
			<strong>{L.tasks}:</strong>
			{#if again.length}
				{#each again as t, i (t)}<code>{t}</code>{i < again.length - 1 ? ', ' : ''}{/each}
			{:else}
				{L.none}
			{/if}
		</p>
		{#if sum}
			<p class="again" aria-live="polite">
				<strong>{L.totals}:</strong>
				{costText(sum) || '–'}
			</p>
		{/if}
		{#if scope === 'failed'}<p class="muted">{L.saved}</p>{/if}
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
	.hint,
	.again {
		margin: 0;
		color: var(--ink);
	}
	.dag {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 1.1rem;
		justify-items: center;
	}
	.row {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.6rem;
	}
	/* an arrow from each row down to the next */
	.row:not(:last-child)::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -1.05rem;
		height: 0.9rem;
		border-left: 2px solid var(--ink-2);
	}
	.task {
		display: grid;
		gap: 0.1rem;
		min-width: 11rem;
		padding: 0.4rem 0.7rem;
		border-radius: 6px;
		border: 2px solid var(--good);
		background: var(--surface);
		color: var(--ink);
		font: inherit;
		font-size: 0.85rem;
		text-align: left;
		cursor: pointer;
	}
	.task:focus-visible {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.task.failed {
		border-color: var(--critical);
		background: color-mix(in srgb, var(--critical) 12%, var(--surface));
	}
	.task.upstream_failed {
		border-style: dashed;
		border-color: var(--ink-2);
	}
	.task.upstream_failed .name {
		text-decoration: line-through;
	}
	.st {
		font-size: 0.78rem;
		font-weight: 600;
	}
	.task.failed .st {
		color: var(--critical);
	}
	.task.upstream_failed .st {
		color: var(--ink-2);
	}
	.cost {
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.player {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1rem;
		align-items: center;
	}
	.status,
	.muted {
		color: var(--ink-2);
		font-size: 0.88rem;
		margin: 0;
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	section {
		display: grid;
		gap: 0.5rem;
		min-width: 0;
	}
</style>
