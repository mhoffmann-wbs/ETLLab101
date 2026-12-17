<!--
	The days: buttons to run them, one column per day with the worst status of its run and the rows
	each table holds afterwards (a bar shows the count against the largest one). A day that has run
	is shown on click; one that hasn't runs every day up to it.
-->
<script lang="ts">
	import { tableNames } from '#lib/etl/pipeline.ts';
	import type { StageStatus } from '#lib/etl/types.ts';
	import type { Lang } from '#lib/i18n/langs.ts';
	import Button from '#lib/ui/Button.svelte';
	import type { ExplorerSession } from './session.svelte.ts';
	import { fill, type Text } from './text.ts';

	let { session, L, lang }: { session: ExplorerSession; L: Text; lang: Lang } = $props();
	const T = $derived(L.timeline);

	const worst = (statuses: StageStatus[]): StageStatus =>
		statuses.includes('error') ? 'error' : statuses.includes('warn') ? 'warn' : 'ok';
	const max = $derived(
		Math.max(1, ...session.results.flatMap((r) => tableNames.map((t) => r.tables[t].rows.length)))
	);
	const count = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

	const status = $derived.by(() => {
		if (session.error) return fill(T.failed, { error: session.error });
		if (session.stepping) {
			return fill(T.stepping, { n: session.shown + 1, day: session.days[session.shown] });
		}
		const next = session.days[session.results.length];
		if (session.busy && next) {
			return fill(session.results.length === 0 ? T.runningFirst : T.running, { day: next });
		}
		if (session.restarted) return T.changedConfig;
		if (session.results.length === 0) return T.idle;
		if (session.results.length === session.days.length)
			return fill(T.done, { n: session.days.length });
		return fill(T.some, { n: session.results.length, total: session.days.length });
	});
	const animating = $derived(session.step !== Infinity);
</script>

<div class="timeline">
	<div class="buttons">
		<Button
			variant="primary"
			onclick={() => session.runNext()}
			disabled={session.busy || session.results.length === session.days.length}
		>
			{T.runNext}
		</Button>
		<Button
			onclick={() => session.runAll()}
			disabled={session.busy || session.results.length === session.days.length}
		>
			{T.runAll}
		</Button>
		<Button
			onclick={() => session.startOver()}
			disabled={session.results.length === 0 && !session.busy}
		>
			{T.reset}
		</Button>
		{#if animating}
			<Button onclick={() => session.skip()}>{T.skip}</Button>
		{/if}
		<span class="status" aria-live="polite">{status}</span>
	</div>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="scroll" tabindex="0" role="group" aria-label={T.rows}>
		<table>
			<caption class="visually-hidden">{T.rows}</caption>
			<thead>
				<tr>
					<th scope="col">{T.table}</th>
					{#each session.days as day, i (day)}
						{@const r = session.results[i]}
						{@const st = r ? worst(r.trace.stages.map((s) => s.status)) : null}
						<th scope="col">
							<button
								class="day st-{st ?? 'none'}"
								aria-pressed={session.shown === i}
								disabled={session.busy}
								onclick={() => session.show(i)}
							>
								<span class="n">{fill(T.day, { n: i + 1 })}</span>
								<span class="date">{day}</span>
								<span class="st">{st ? L.status[st] : T.notRun}</span>
							</button>
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each tableNames as table (table)}
					<tr>
						<th scope="row" class="mono">{table}</th>
						{#each session.days as day, i (day)}
							{@const r = session.results[i]}
							<td class:current={session.shown === i}>
								{#if r}
									{@const n = r.tables[table].rows.length}
									<span class="bar" style:width="{(n / max) * 100}%"></span>
									<span class="v">{count(n)}</span>
								{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.timeline {
		display: grid;
		gap: 0.75rem;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.status {
		color: var(--ink-2);
		font-size: 0.9rem;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.85rem;
	}
	th,
	td {
		padding: 0.2rem 0.4rem;
		text-align: left;
	}
	tbody th {
		font-weight: 600;
		color: var(--ink-2);
		white-space: nowrap;
	}
	.mono {
		font-family: var(--mono);
	}
	.day {
		width: 100%;
		min-width: 7.5rem;
		white-space: nowrap;
		display: grid;
		gap: 0.05rem;
		text-align: left;
		background: var(--surface-2);
		border: 2px solid transparent;
		border-radius: 8px;
		padding: 0.3rem 0.5rem;
		cursor: pointer;
		font: inherit;
		color: var(--ink);
	}
	.day:disabled {
		cursor: progress;
	}
	.day[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--surface);
	}
	.day:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.n {
		font-weight: 650;
	}
	.date {
		font-family: var(--mono);
		font-size: 0.78rem;
		color: var(--ink-2);
	}
	.st {
		font-size: 0.75rem;
		color: var(--ink-2);
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}
	.st::before {
		content: '';
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: var(--axis);
	}
	.st-ok .st::before {
		background: var(--good);
	}
	.st-warn .st::before {
		background: var(--series-4);
	}
	.st-error .st::before {
		background: var(--critical);
	}
	td {
		position: relative;
		font-variant-numeric: tabular-nums;
		min-width: 5.5rem;
	}
	td.current {
		background: var(--surface-2);
	}
	.bar {
		position: absolute;
		left: 0.4rem;
		top: 50%;
		height: 0.4rem;
		margin-top: 0.45rem;
		max-width: calc(100% - 0.8rem);
		background: var(--series-3);
		border-radius: 2px;
		opacity: 0.7;
	}
	.v {
		position: relative;
	}
</style>
