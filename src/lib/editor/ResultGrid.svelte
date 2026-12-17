<!--
	One result set as a table: NULL shown as a marker, numbers right-aligned, long results capped.
	Optional `marks` (one per row) outline changed cells and flag new rows, with the old value as text.
-->
<script lang="ts" module>
	import type { Cell } from '#lib/sql/types.ts';

	export interface RowMark {
		status: 'same' | 'changed' | 'new';
		/** Column index → the value before, for every changed cell. */
		old: Map<number, Cell>;
	}
	export interface MarkLabels {
		newRow: string;
		/** "was {value}" */
		was: (value: string) => string;
	}
</script>

<script lang="ts">
	import { currentLang, t } from '#lib/i18n/index.ts';
	import type { StatementResult } from '#lib/sql/types.ts';

	let {
		result,
		caption,
		limit = 200,
		marks,
		markLabels
	}: {
		result: StatementResult;
		caption: string;
		limit?: number;
		marks?: RowMark[];
		markLabels?: MarkLabels;
	} = $props();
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
				{@const mark = marks?.[r]}
				<tr class:new={mark?.status === 'new'}>
					{#each row as cell, i (i)}
						{@const was = mark?.old.has(i) ? display(mark.old.get(i) ?? 'NULL') : null}
						<td
							class:null={cell === null}
							class:num={cell !== null && result.columns[i].kind === 'number'}
							class:changed={was !== null}
							title={was !== null && markLabels ? markLabels.was(was) : undefined}
						>
							{cell === null ? 'NULL' : display(cell)}{#if was !== null && markLabels}<span
									class="visually-hidden"
								>
									({markLabels.was(was)})
								</span>{/if}{#if i === 0 && mark?.status === 'new' && markLabels}<span
									class="visually-hidden"
								>
									({markLabels.newRow})
								</span>{/if}
						</td>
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
	/* a changed value: an outline, not only a colour */
	td.changed {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
	}
	/* a new row: a bar on its left edge */
	tr.new td:first-child {
		box-shadow: inset 4px 0 0 var(--accent);
	}
	.meta {
		margin: 0.35rem 0 0;
		font-size: 0.85rem;
		color: var(--muted);
	}
</style>
