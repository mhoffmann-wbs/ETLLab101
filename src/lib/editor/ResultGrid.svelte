<!-- One result set as a table: NULL shown as a marker, numbers right-aligned, long results capped. -->
<script lang="ts">
	import { currentLang, t } from '#lib/i18n/index.ts';
	import type { Cell, StatementResult } from '#lib/sql/types.ts';

	let {
		result,
		caption,
		limit = 200
	}: { result: StatementResult; caption: string; limit?: number } = $props();
	const lang = $derived(currentLang());
	const shown = $derived(result.rows.slice(0, limit));

	function display(value: Cell): string {
		if (typeof value === 'boolean') return value ? 'true' : 'false';
		return String(value);
	}
</script>

<!-- Scrollable regions must be keyboard-focusable (axe: scrollable-region-focusable). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="grid-wrap" tabindex="0" role="group" aria-label={caption}>
	<table>
		<caption class="visually-hidden">{caption}</caption>
		<thead>
			<tr>
				{#each result.columns as c, i (i)}
					<th scope="col" class:num={c.kind === 'number'}>{c.name}</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each shown as row, r (r)}
				<tr>
					{#each row as cell, i (i)}
						{#if cell === null}
							<td class="null">NULL</td>
						{:else}
							<td class:num={result.columns[i].kind === 'number'}>{display(cell)}</td>
						{/if}
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<p class="meta">
	{result.rows.length === 1
		? t(lang, 'sql.rowsOne')
		: t(lang, 'sql.rows', { n: result.rows.length })}
	{#if result.rows.length > limit}
		· {t(lang, 'sql.truncated', { shown: limit, n: result.rows.length })}
	{/if}
</p>

<style>
	.grid-wrap {
		overflow: auto;
		max-height: 22rem;
		border: 1px solid var(--border);
		border-radius: 6px;
	}
	.grid-wrap:focus-visible {
		outline: 2px solid var(--accent);
	}
	table {
		border-collapse: collapse;
		font: 0.88rem var(--mono);
		min-width: 100%;
	}
	th,
	td {
		padding: 0.3rem 0.7rem;
		text-align: left;
		white-space: nowrap;
		border-bottom: 1px solid var(--border);
	}
	th {
		position: sticky;
		top: 0;
		background: var(--surface-2);
		font-weight: 700;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.null {
		color: var(--muted);
		font-style: italic;
	}
	.meta {
		margin: 0.35rem 0 0;
		font-size: 0.85rem;
		color: var(--muted);
	}
</style>
