<!--
	The settings of one piece of the pipeline, bound straight to the session's config. Any change
	starts the runs over (the page's effect watches the config).
-->
<script lang="ts">
	import { LABEL_ALIASES, LABELS_TODAY } from '#lib/etl/config.ts';
	import { ruleIds, type RuleAction } from '#lib/etl/types.ts';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import type { NodeId } from './layout.ts';
	import type { ExplorerSession } from './session.svelte.ts';
	import type { Text } from './text.ts';

	let { node, session, L }: { node: NodeId; session: ExplorerSession; L: Text } = $props();
	const config = $derived(session.config);
	const S = $derived(L.settings);
	const onOff = $derived([
		{ value: 'on', label: S.on },
		{ value: 'off', label: S.off }
	]);
	const actions: RuleAction[] = ['off', 'warn', 'quarantine', 'stop'];
	const sameLabels = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);
</script>

{#snippet toggle(label: string, get: () => boolean, set: (v: boolean) => void)}
	<SegmentedControl
		{label}
		options={onOff}
		bind:value={() => (get() ? 'on' : 'off'), (v) => set(v === 'on')}
	/>
{/snippet}

<div class="settings">
	{#if node === 'fetch'}
		{@const h = config.http}
		{@render toggle(
			S.userAgent,
			() => h.userAgent,
			(v) => (h.userAgent = v)
		)}
		<SegmentedControl
			label={S.timeout}
			options={[
				{ value: 0, label: S.none },
				{ value: 5000, label: '5 s' },
				{ value: 15000, label: '15 s' }
			]}
			bind:value={() => h.timeoutMs ?? 0, (v) => (h.timeoutMs = v === 0 ? null : v)}
		/>
		<SegmentedControl
			label={S.retries}
			options={[0, 1, 3, 5].map((n) => ({ value: n, label: String(n) }))}
			bind:value={h.retries}
		/>
		<SegmentedControl
			label={S.backoff}
			options={[
				{ value: 'fixed', label: S.fixed },
				{ value: 'exponential', label: S.exponential }
			]}
			bind:value={h.backoff}
		/>
		<SegmentedControl
			label={S.delay}
			options={[0, 100, 1000].map((n) => ({ value: n, label: `${n} ms` }))}
			bind:value={h.delayMs}
		/>
		{@render toggle(
			S.cache,
			() => h.cache,
			(v) => (h.cache = v)
		)}
	{:else if node === 'extract'}
		{@const x = config.extract}
		<SegmentedControl
			label={S.tableFinder}
			options={[
				{ value: 'caption', label: S.caption },
				{ value: 'headers', label: S.headers }
			]}
			bind:value={x.tableFinder}
		/>
		<SegmentedControl
			label={S.columnMap}
			options={[
				{ value: 'position', label: S.position },
				{ value: 'headers', label: S.headers }
			]}
			bind:value={x.columnMap}
		/>
		{@render toggle(
			S.cleanNames,
			() => x.cleanNames,
			(v) => (x.cleanNames = v)
		)}
		<SegmentedControl
			label={S.infoboxFinder}
			options={[
				{ value: 'class', label: S.cssClass },
				{ value: 'text', label: S.text }
			]}
			bind:value={x.infoboxFinder}
		/>
		<SegmentedControl
			label={S.labels}
			options={[
				{ value: 'today', label: S.labelsToday },
				{ value: 'all', label: S.labelsAll }
			]}
			bind:value={
				() => (sameLabels(x.labels, LABELS_TODAY) ? 'today' : 'all'),
				(v) => (x.labels = structuredClone(v === 'today' ? LABELS_TODAY : LABEL_ALIASES))
			}
		/>
		<SegmentedControl
			label={S.textMode}
			options={[
				{ value: 'glued', label: S.glued },
				{ value: 'spaced', label: S.spaced }
			]}
			bind:value={x.textMode}
		/>
		<SegmentedControl
			label={S.pattern}
			options={[
				{ value: 'colon', label: S.colon },
				{ value: 'colon-or-parens', label: S.colonOrParens }
			]}
			bind:value={x.championshipPattern}
		/>
		<SegmentedControl
			label={S.missing}
			options={[
				{ value: 'zero', label: S.zero },
				{ value: 'null', label: S.null }
			]}
			bind:value={
				() => (x.missingAsZero ? 'zero' : 'null'), (v) => (x.missingAsZero = v === 'zero')
			}
		/>
	{:else if node === 'transform'}
		{@render toggle(
			S.conferenceNames,
			() => config.transform.conferenceNames,
			(v) => (config.transform.conferenceNames = v)
		)}
	{:else if node === 'validate'}
		{@render toggle(
			L.nodes.validate.label,
			() => config.validate.enabled,
			(v) => (config.validate.enabled = v)
		)}
		{#if config.validate.enabled}
			<fieldset>
				<legend>{S.rules}</legend>
				{#each ruleIds as rule (rule)}
					<div class="rule">
						<span class="name">{L.rules[rule]}</span>
						<SegmentedControl
							label={L.rules[rule]}
							hideLabel
							options={actions.map((a) => ({ value: a, label: L.actions[a] }))}
							bind:value={config.validate.rules[rule]}
						/>
					</div>
				{/each}
			</fieldset>
		{/if}
	{:else if node === 'load'}
		{@const l = config.load}
		{@render toggle(
			L.nodes.load.label,
			() => l.enabled,
			(v) => (l.enabled = v)
		)}
		{#if l.enabled}
			<SegmentedControl
				label={S.strategy}
				options={(['replace', 'append', 'upsert'] as const).map((v) => ({ value: v, label: v }))}
				bind:value={l.strategy}
			/>
			<SegmentedControl
				label={S.personnel}
				options={[
					{ value: 'append', label: S.personnelAppend },
					{ value: 'changes', label: S.personnelChanges },
					{ value: 'latest', label: S.personnelLatest }
				]}
				bind:value={l.personnel}
			/>
			<SegmentedControl
				label={S.keyBy}
				options={[
					{ value: 'name', label: S.name },
					{ value: 'franchise', label: S.franchise },
					{ value: 'pageid', label: S.pageid }
				]}
				bind:value={l.keyBy}
			/>
			{@render toggle(
				S.transaction,
				() => l.transaction,
				(v) => (l.transaction = v)
			)}
			<SegmentedControl
				label={S.rowsPerStatement}
				options={[
					{ value: 1, label: S.oneRow },
					{ value: 32, label: S.wholeTable }
				]}
				bind:value={l.rowsPerStatement}
			/>
		{/if}
	{:else}
		<p class="none">{L.inspector.noSettings}</p>
	{/if}
</div>

<style>
	.settings {
		display: grid;
		gap: 0.6rem;
		justify-items: start;
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.4rem;
		width: 100%;
	}
	legend {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink-2);
		margin-bottom: 0.3rem;
	}
	.rule {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.15rem 0.75rem;
	}
	.rule .name {
		font-size: 0.85rem;
	}
	.none {
		color: var(--ink-2);
		margin: 0;
	}
</style>
