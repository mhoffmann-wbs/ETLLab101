<!-- What one piece of the pipeline did on the day shown: its numbers, its rows and its log. -->
<script lang="ts">
	import ResultGrid from '#lib/editor/ResultGrid.svelte';
	import type { DayResult } from '#lib/etl/pipeline.ts';
	import { ruleIds, type LogEntry, type TableName, type TeamExtract } from '#lib/etl/types.ts';
	import type { Lang } from '#lib/i18n/langs.ts';
	import type { Cell, ColumnKind, Dialect, StatementResult } from '#lib/sql/types.ts';
	import { tableChanges } from './changes.ts';
	import type { NodeId } from './layout.ts';
	import { signed, stageOf } from './summary.ts';
	import { describeLog, fill, pageName, type Text } from './text.ts';

	let {
		node,
		result,
		previous,
		dialect,
		L,
		lang
	}: {
		node: NodeId;
		result: DayResult;
		previous: DayResult | null;
		dialect: Dialect;
		L: Text;
		lang: Lang;
	} = $props();

	const LOG_MAX = 12;
	const SQL_MAX = 12;
	const num = (n: number, digits = 0) =>
		n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { maximumFractionDigits: digits });
	const seconds = (ms: number) => num(ms / 1000, 1);

	const stageId = $derived(
		node === 'source'
			? 'fetch'
			: node === 'quarantine'
				? 'validate'
				: node === 'fetch' ||
					  node === 'extract' ||
					  node === 'transform' ||
					  node === 'validate' ||
					  node === 'load'
					? node
					: null
	);
	const stage = $derived(stageId ? stageOf(result, stageId) : undefined);
	const log = $derived<LogEntry[]>(
		node === 'source' || node === 'quarantine' ? [] : (stage?.log ?? [])
	);

	const isTable = (n: NodeId): n is TableName =>
		n === 'teams' || n === 'conferences' || n === 'personnel' || n === 'championships';

	let onlyChanged = $state(false);

	/** What the day changed in the table shown, against the day before (none on the first day). */
	const changes = $derived(
		isTable(node) && previous
			? tableChanges(node, result.tables[node], previous.tables[node])
			: null
	);
	const visible = $derived(
		changes ? changes.rows.filter((r) => !onlyChanged || r.status !== 'same') : null
	);
	const markLabels = $derived({
		newRow: L.tableDetail.newRow,
		was: (value: string) => fill(L.tableDetail.was, { value })
	});

	function asResult(table: TableName, r: DayResult): StatementResult {
		const { columns } = r.tables[table];
		const all = r.tables[table].rows;
		const rows = visible ? visible.map((v) => all[v.index]) : all;
		const kind = (i: number): ColumnKind =>
			rows.some((row) => typeof row[i] === 'number') ? 'number' : 'text';
		return {
			command: 'SELECT',
			columns: columns.map((name, i) => ({ name, kind: kind(i) })),
			rows: rows as Cell[][],
			rowsAffected: null
		};
	}
	/** The fields the extractor reads from a team page. */
	function fieldsRead(t: TeamExtract) {
		const { city, state, stadium, established_year, colors, mascot, website } = t.static;
		const { owner, president, head_coach, general_manager } = t.personnel;
		const {
			league_championships: a,
			conference_championships: b,
			division_championships: c
		} = t.championships;
		return [
			city,
			state,
			stadium,
			established_year,
			colors,
			mascot,
			website,
			owner,
			president,
			head_coach,
			general_manager,
			a,
			b,
			c
		];
	}
	const attemptText = (status: number | null, error?: string) =>
		status === null ? (error ?? '—') : String(status);
</script>

{#snippet logList()}
	<h4>{L.inspector.log}</h4>
	{#if log.length === 0}
		<p class="muted">{L.inspector.noLog}</p>
	{:else}
		<ul class="log">
			{#each log.slice(0, LOG_MAX) as entry, i (i)}
				<li class="lv-{entry.level}">{describeLog(entry, L)}</li>
			{/each}
		</ul>
		{#if log.length > LOG_MAX}<p class="muted">
				{fill(L.inspector.more, { n: log.length - LOG_MAX })}
			</p>{/if}
	{/if}
{/snippet}

<div class="detail">
	{#if isTable(node)}
		{@const n = result.tables[node].rows.length}
		{@const before = previous ? previous.tables[node].rows.length : 0}
		<p>
			{n === 0
				? fill(L.tableDetail.empty, { day: result.trace.day })
				: fill(L.tableDetail.after, { n: num(n), day: result.trace.day })}
			({signed(lang, n - before)})
		</p>
		{#if changes && previous}
			{@const day = previous.trace.day}
			<p>
				{changes.cells + changes.added + changes.removed === 0
					? fill(L.tableDetail.noChanges, { day })
					: fill(L.tableDetail.changes, {
							day,
							cells: num(changes.cells),
							added: num(changes.added),
							removed: num(changes.removed)
						})}
			</p>
			{#if n > 0}
				<div class="marks">
					<ul class="key">
						<li>
							<span class="swatch changed" aria-hidden="true"></span>{L.tableDetail.changedCell}
						</li>
						<li><span class="swatch new" aria-hidden="true"></span>{L.tableDetail.newRow}</li>
					</ul>
					<label class="only">
						<input type="checkbox" bind:checked={onlyChanged} />
						{L.tableDetail.onlyChanged}
					</label>
				</div>
			{/if}
		{/if}
		{#if n > 0}<ResultGrid
				result={asResult(node, result)}
				caption={node}
				limit={100}
				marks={visible ?? undefined}
				{markLabels}
			/>{/if}
	{:else if stage?.status === 'skipped' && !stage.detail && node !== 'load'}
		<p class="muted">{L.inspector.skipped}</p>
	{:else if node === 'source'}
		{@const d = stageOf(result, 'fetch')?.detail}
		{#if d}
			{@const pages = [...new Set(d.requests.map((r) => r.url))]}
			<p>
				{L.readout.pages.replace('{n}', num(pages.length))}: {pages
					.map((u) => pageName(u, L))
					.slice(0, 6)
					.join(', ')}{pages.length > 6 ? ' …' : ''}
			</p>
		{/if}
	{:else if node === 'fetch' && stage?.id === 'fetch' && stage.detail}
		{@const d = stage.detail}
		<p>
			{fill(L.fetchDetail.summary, {
				sent: num(d.sent),
				pages: num(d.requests.length),
				s: seconds(d.ms)
			})}
		</p>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="scroll" tabindex="0" role="group" aria-label={L.nodes.fetch.label}>
			<table>
				<thead>
					<tr>
						<th scope="col">{L.fetchDetail.page}</th>
						<th scope="col">{L.fetchDetail.attempts}</th>
						<th scope="col" class="num">{L.fetchDetail.time}</th>
					</tr>
				</thead>
				<tbody>
					{#each d.requests as r, i (i)}
						<tr class:bad={!r.ok && !r.cached}>
							<td>{pageName(r.url, L)}</td>
							<td class="mono">
								{#if r.cached}{L.fetchDetail.cached}{:else}
									{r.attempts.map((a) => attemptText(a.status, a.error)).join(' → ')}
									{#if r.attempts.some((a) => a.synthetic)}<span class="tag">
											{L.fetchDetail.synthetic}
										</span>{/if}
								{/if}
							</td>
							<td class="num">{seconds(r.attempts.reduce((s, a) => s + a.ms, 0))} s</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{@render logList()}
	{:else if node === 'extract' && stage?.id === 'extract' && stage.detail}
		{@const d = stage.detail}
		<p>
			{d.tableFound
				? fill(L.extractDetail.tableFound, { n: num(d.teamsTable.length) })
				: L.extractDetail.tableMissing}
		</p>
		{#if d.teams.length}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" tabindex="0" role="group" aria-label={L.nodes.extract.label}>
				<table>
					<thead>
						<tr>
							<th scope="col">{L.extractDetail.team}</th>
							<th scope="col">{L.extractDetail.infobox}</th>
							<th scope="col" class="num">{L.extractDetail.filled}</th>
							<th scope="col">{L.extractDetail.unknown}</th>
						</tr>
					</thead>
					<tbody>
						{#each d.teams as t (t.team_name)}
							{@const values = fieldsRead(t)}
							<tr class:bad={!t.infobox}>
								<td>{t.team_name}</td>
								<td>{t.infobox ? '✓' : '✗'}</td>
								<td class="num">{values.filter((v) => v !== null).length} / {values.length}</td>
								<td>{t.unknownLabels.join(', ')}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
		{@render logList()}
	{:else if node === 'transform' && stage?.id === 'transform' && stage.detail}
		{@const d = stage.detail}
		<h4>{L.transformDetail.counts}</h4>
		<ul class="plain">
			{#each Object.entries(d.tables) as [table, rows] (table)}
				<li><span class="mono">{table}</span>: {num(rows.length)}</li>
			{/each}
		</ul>
		{#each d.renamed as r (r.from)}
			<p>{fill(L.transformDetail.renamed, r)}</p>
		{/each}
	{:else if node === 'validate' && stage?.id === 'validate' && stage.detail}
		{@const d = stage.detail}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="scroll" tabindex="0" role="group" aria-label={L.nodes.validate.label}>
			<table>
				<thead>
					<tr>
						<th scope="col">{L.validateDetail.rule}</th>
						<th scope="col">{L.validateDetail.action}</th>
						<th scope="col" class="num">{L.validateDetail.hits}</th>
					</tr>
				</thead>
				<tbody>
					{#each ruleIds as rule (rule)}
						{@const hits = d.violations.filter((v) => v.rule === rule).length}
						{@const action = d.violations.find((v) => v.rule === rule)?.action}
						<tr class:bad={hits > 0}>
							<td>{L.rules[rule]}</td>
							<td>{action ? L.actions[action] : '—'}</td>
							<td class="num">{hits}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if d.quarantined.length}<p>
				{fill(L.validateDetail.quarantined, { n: num(d.quarantined.length) })}
			</p>{/if}
		{@render logList()}
	{:else if node === 'quarantine'}
		{@const d = stageOf(result, 'validate')?.detail}
		{#if d && d.quarantined.length}
			<ul class="plain">
				{#each d.quarantined as q (q.table + q.team)}
					<li><span class="mono">{q.table}</span>: {q.team}</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">{L.inspector.noLog}</p>
		{/if}
	{:else if node === 'load' && stage?.id === 'load'}
		{#if stage.detail}
			{@const d = stage.detail}
			{@const rows = d.statements.filter((s) => s.table)}
			<p>
				{d.committed
					? L.loadDetail.committed
					: d.rolledBack
						? L.loadDetail.rolledBack
						: L.loadDetail.partial}
				{fill(L.loadDetail.statements, {
					ok: num(rows.filter((s) => s.ok).length),
					n: num(rows.length)
				})}
				{#if dialect === 'mysql'}{L.loadDetail.mysql}{/if}
			</p>
			<p class="muted">{fill(L.loadDetail.shown, { n: Math.min(SQL_MAX, d.statements.length) })}</p>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<pre class="sql" tabindex="0">{#each d.statements.slice(0, SQL_MAX) as s, i (i)}<span
						class:bad={!s.ok}
						class:skipped={!s.ran}
						>{s.sql}{s.error ? `\n-- ✗ ${s.error}` : ''}
</span>{/each}</pre>
		{/if}
		{@render logList()}
	{/if}
</div>

<style>
	.detail {
		display: grid;
		gap: 0.5rem;
		min-width: 0;
	}
	p {
		margin: 0;
	}
	h4 {
		margin: 0.4rem 0 0;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink-2);
	}
	.muted {
		color: var(--ink-2);
	}
	.mono {
		font-family: var(--mono);
		font-size: 0.85em;
	}
	.scroll {
		max-height: 16rem;
		overflow: auto;
		border: 1px solid var(--border);
		border-radius: 8px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.85rem;
	}
	th,
	td {
		text-align: left;
		padding: 0.25rem 0.5rem;
		border-bottom: 1px solid var(--grid);
	}
	thead th {
		position: sticky;
		top: 0;
		background: var(--surface-2);
		font-weight: 600;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	tr.bad td:first-child {
		box-shadow: inset 3px 0 0 var(--critical);
	}
	.tag {
		margin-left: 0.4rem;
		font-family: var(--font);
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.log,
	.plain {
		margin: 0;
		padding-left: 1.1rem;
		font-size: 0.88rem;
	}
	.log li::marker {
		color: var(--ink-2);
	}
	.lv-error::marker {
		color: var(--critical);
	}
	.lv-warn::marker {
		color: var(--series-4);
	}
	.sql {
		margin: 0;
		max-height: 16rem;
		overflow: auto;
		font-size: 0.78rem;
		background: var(--surface-2);
		padding: 0.6rem;
		border-radius: 8px;
		white-space: pre-wrap;
		word-break: break-word;
	}
	.sql .bad {
		color: var(--critical);
	}
	.marks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1.2rem;
		align-items: center;
		font-size: 0.85rem;
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.key li {
		display: flex;
		gap: 0.35rem;
		align-items: center;
	}
	.swatch {
		display: inline-block;
		width: 1.1rem;
		height: 0.9rem;
		border-radius: 2px;
		box-sizing: border-box;
	}
	.swatch.changed {
		border: 2px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
	}
	.swatch.new {
		border: 1px solid var(--border);
		box-shadow: inset 4px 0 0 var(--accent);
	}
	.only {
		display: flex;
		gap: 0.4rem;
		align-items: center;
	}
	.sql .skipped {
		color: var(--ink-2);
	}
</style>
