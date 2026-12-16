<!-- Header control for the global SQL dialect (see sql/dialect.svelte.ts). -->
<script lang="ts">
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import { dialectNames, dialects, isDialect } from '#lib/sql/types.ts';

	let { label }: { label: string } = $props();
	const id = $props.id();
</script>

<div class="switch">
	<label class="visually-hidden" for={id}>{label}</label>
	<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
		<ellipse cx="8" cy="3.5" rx="5.5" ry="2" />
		<path d="M2.5 3.5v9c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2v-9M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2" />
	</svg>
	<select
		{id}
		title={label}
		value={dialect.current}
		onchange={(e) => {
			const v = e.currentTarget.value;
			if (isDialect(v)) dialect.set(v);
		}}
	>
		{#each dialects as d (d)}
			<option value={d}>{dialectNames[d]}</option>
		{/each}
	</select>
</div>

<style>
	.switch {
		position: relative;
		display: flex;
		align-items: center;
	}
	svg {
		position: absolute;
		left: 0.6rem;
		fill: none;
		stroke: var(--ink-2);
		stroke-width: 1.3;
		pointer-events: none;
	}
	select {
		appearance: none;
		height: 34px;
		padding: 0 1.9rem 0 1.9rem;
		border-radius: 17px;
		border: 1px solid var(--border);
		background: var(--surface)
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23888' stroke-width='1.5'/%3E%3C/svg%3E")
			no-repeat right 0.7rem center / 10px 6px;
		color: var(--ink);
		font: 600 0.85rem var(--font);
		cursor: pointer;
	}
	select:hover {
		border-color: var(--accent);
	}
</style>
