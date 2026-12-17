<!--
	Step by step: a switch, and while it is on, a bar that walks through the day shown one piece at a
	time (⏮ ◀ ▶ ⏭) with a caption filled from the run. The inspector follows the step.
-->
<script lang="ts">
	import type { Lang } from '#lib/i18n/langs.ts';
	import Button from '#lib/ui/Button.svelte';
	import { caption } from './captions.ts';
	import type { ExplorerSession } from './session.svelte.ts';
	import { fill, type Text } from './text.ts';

	let { session, L, lang }: { session: ExplorerSession; L: Text; lang: Lang } = $props();
	const P = $derived(L.player);

	const steps = $derived(session.steps);
	const done = $derived(session.step === Infinity);
	const position = $derived(done ? steps.length - 1 : Math.max(0, steps.indexOf(session.step)));
	const isFirst = $derived(!done && position === 0);
	const current = $derived(
		session.result
			? caption(steps[position], session.result, session.previous, session.shown + 1, L, lang)
			: null
	);
</script>

<div class="player">
	<label class="switch">
		<input
			type="checkbox"
			checked={session.manual}
			onchange={(e) => session.setManual(e.currentTarget.checked)}
		/>
		{P.toggle}
	</label>
	{#if session.manual}
		{#if current}
			<div class="bar" role="group" aria-label={P.label}>
				<Button onclick={() => session.first()} disabled={isFirst} aria-label={P.first}>⏮</Button>
				<Button onclick={() => session.prev()} disabled={isFirst} aria-label={P.prev}>◀</Button>
				<div class="body" aria-live="polite">
					<p class="where">
						{fill(P.step, { i: position + 1, n: steps.length })} · <b>{current.title}</b>
					</p>
					<p class="text">{current.text}</p>
				</div>
				{#if done}
					<Button onclick={() => session.first()}>↺ {P.replay}</Button>
				{:else}
					<Button variant="primary" onclick={() => session.next()} aria-label={P.next}>▶</Button>
				{/if}
				<Button onclick={() => session.last()} disabled={done} aria-label={P.last}>⏭</Button>
			</div>
		{:else}
			<p class="hint">{P.hint}</p>
		{/if}
	{/if}
</div>

<style>
	.player {
		display: grid;
		gap: 0.5rem;
	}
	.switch {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
		justify-self: start;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.6rem 0.75rem;
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: var(--radius);
	}
	.body {
		flex: 1;
		min-width: 0;
	}
	.body p {
		margin: 0;
	}
	.where {
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.where b {
		color: var(--ink);
	}
	.text {
		font-size: 0.95rem;
	}
	.hint {
		margin: 0;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	@media (max-width: 600px) {
		.bar {
			flex-wrap: wrap;
		}
		.body {
			flex-basis: 100%;
			order: -1;
		}
	}
</style>
