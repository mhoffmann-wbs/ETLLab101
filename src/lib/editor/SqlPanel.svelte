<!--
	Editable, runnable SQL example. Shows the snippet in the selected dialect, runs it on the real
	engine (MySQL: the PostgreSQL equivalent, labelled), and lists the dialect differences.
-->
<script lang="ts" module>
	import type { Dialect, ExecOutcome, Runnable } from '#lib/sql/types.ts';

	/** What a run produced; the Explorer uses it to refresh its tables. */
	export interface RunEvent {
		sql: string;
		dialect: Dialect;
		ranOn: Runnable;
		outcome: ExecOutcome;
	}
</script>

<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
	import { currentLang, t } from '#lib/i18n/index.ts';
	import { dialect } from '#lib/sql/dialect.svelte.ts';
	import { features } from '#lib/sql/dialects/features.ts';
	import { resolveSnippet, textFor, type SqlSnippet } from '#lib/sql/dialects/snippet.ts';
	import { isStarted, resetDatabase, runSql } from '#lib/sql/engines/client.ts';
	import { dialectNames, dialects, type DbName } from '#lib/sql/types.ts';
	import ResultGrid from './ResultGrid.svelte';
	import type { SqlEditor } from './codemirror.ts';

	interface Props {
		snippet: SqlSnippet;
		/** Which browser database to run on (the Explorer has its own). */
		db?: DbName;
		/**
		 * Every run starts from the original data (on the `scratch` database), so examples that
		 * change data can be run again and never affect other panels. Hides "Reset database".
		 */
		fresh?: boolean;
		/**
		 * Run the remaining statements after one fails, as psql and the sqlite3 shell do (each
		 * failure is shown in place). By default a run stops at the first error.
		 */
		continueOnError?: boolean;
		/** Runs before each query, e.g. to compute a mission's expected results on a fresh database. */
		prepare?: (target: Runnable) => Promise<void>;
		onran?: (event: RunEvent) => void;
		/** Called after "Reset database". */
		onreset?: () => void;
		/** Minimum editor height in lines (the Explorer wants room to write). */
		lines?: number;
		/** Shown between the buttons and the result (a mission's feedback on your run). */
		status?: Snippet;
	}
	let {
		snippet,
		db: dbProp = 'lessons',
		fresh = false,
		continueOnError = false,
		prepare,
		onran,
		onreset,
		lines = 1,
		status: statusSlot
	}: Props = $props();

	const lang = $derived(currentLang());
	const db = $derived<DbName>(fresh ? 'scratch' : dbProp);
	const resolved = $derived(resolveSnippet(snippet, dialect.current));

	let host: HTMLDivElement;
	let editor = $state<SqlEditor | null>(null);
	let code = $state(untrack(() => resolved.shown));
	let edited = $state(false);
	let status = $state<'idle' | 'starting' | 'running'>('idle');
	let outcome = $state<ExecOutcome | null>(null);
	let ranOn = $state<Runnable>('postgres');
	let note = $state('');
	let dbMessage = $state('');

	onMount(() => {
		let destroyed = false;
		import('./codemirror.ts').then(({ createSqlEditor }) => {
			if (destroyed) return;
			editor = createSqlEditor({
				parent: host,
				text: code,
				dialect: dialect.current,
				label: t(lang, 'sql.editorLabel'),
				onRun: run,
				onChange: (text) => {
					code = text;
					edited = text !== untrack(() => resolved.shown);
				}
			});
		});
		return () => {
			destroyed = true;
			editor?.destroy();
		};
	});

	// Follow the dialect switch: new syntax highlighting, and the snippet's text for that dialect
	// unless you've edited the query.
	$effect(() => {
		const shown = resolved.shown;
		const d = dialect.current;
		untrack(() => {
			editor?.setDialect(d);
			if (!edited && code !== shown) {
				code = shown;
				editor?.setText(shown);
			}
		});
	});

	/** Replaces the query (history entries, mission solutions); counts as your own edit. */
	export function setQuery(text: string) {
		code = text;
		edited = text !== resolved.shown;
		editor?.setText(text);
		editor?.view.focus();
	}

	async function run() {
		if (status !== 'idle') return;
		const d = dialect.current;
		const target: Runnable = d === 'mysql' ? 'postgres' : d;
		const sql = d === 'mysql' && !edited ? resolved.run : code;
		status = isStarted(target, db) ? 'running' : 'starting';
		ranOn = target;
		dbMessage = '';
		note =
			d !== 'mysql'
				? ''
				: t(
						lang,
						edited ? 'sql.mysqlEdited' : resolved.differs ? 'sql.mysqlEquivalent' : 'sql.mysqlSame'
					);
		await prepare?.(target);
		outcome = await runSql(target, sql, db, { fresh, continueOnError });
		status = 'idle';
		onran?.({ sql, dialect: d, ranOn: target, outcome });
	}

	async function resetDb() {
		const d = dialect.current;
		const target: Runnable = d === 'mysql' ? 'postgres' : d;
		status = isStarted(target, db) ? 'running' : 'starting';
		await resetDatabase(target, db);
		status = 'idle';
		outcome = null;
		dbMessage = t(lang, 'sql.dbReset');
		onreset?.();
	}

	function resetQuery() {
		code = resolved.shown;
		edited = false;
		editor?.setText(resolved.shown);
	}

	const engineName = $derived(
		dialectNames[dialect.current === 'mysql' ? 'postgres' : dialect.current]
	);
</script>

<div class="sql-panel panel">
	<div class="head">
		<span class="dialect">{dialectNames[dialect.current]}</span>
		{#if resolved.differs}
			<span class="badge">{t(lang, 'sql.differs')}</span>
		{/if}
	</div>

	<div class="editor" style:--lines={lines}>
		{#if !editor}<pre class="fallback">{code}</pre>{/if}
		<div bind:this={host}></div>
	</div>

	<div class="actions">
		<button class="primary" onclick={run} disabled={status !== 'idle'}>
			▶ {t(lang, 'sql.run')}
			<small>{t(lang, 'sql.shortcut')}</small>
		</button>
		<button onclick={resetQuery} disabled={!edited}>{t(lang, 'sql.resetQuery')}</button>
		{#if fresh}
			<span class="fresh">{t(lang, 'sql.fresh')}</span>
		{:else}
			<button onclick={resetDb} disabled={status !== 'idle'}>{t(lang, 'sql.resetDb')}</button>
		{/if}
	</div>

	{@render statusSlot?.()}

	<div class="output" aria-live="polite">
		{#if status === 'starting'}
			<p class="info">{t(lang, 'sql.starting', { engine: engineName })}</p>
		{:else if status === 'running'}
			<p class="info">{t(lang, 'sql.running')}</p>
		{:else if dbMessage}
			<p class="info">{dbMessage}</p>
		{:else if outcome}
			{#if note}<p class="note">{note}</p>{/if}
			{#if outcome.ok}
				{#each outcome.results as r, i (i)}
					{#if r.error !== undefined}
						<div class="error" role="alert">
							<strong>
								{t(lang, 'sql.errorOf', { engine: dialectNames[ranOn], n: i + 1 })}
							</strong>
							<pre>{r.error}</pre>
						</div>
					{:else if r.columns.length}
						<ResultGrid
							result={r}
							caption={outcome.results.length > 1
								? t(lang, 'sql.resultOf', { n: i + 1 })
								: t(lang, 'sql.result')}
						/>
					{:else if r.rowsAffected !== null}
						<p class="done">
							{r.rowsAffected === 1
								? t(lang, 'sql.affectedOne', { command: r.command })
								: t(lang, 'sql.affected', { command: r.command, n: r.rowsAffected })}
						</p>
					{:else}
						<p class="done">{t(lang, 'sql.done', { command: r.command })}</p>
					{/if}
				{:else}
					<p class="done">{t(lang, 'sql.noRows')}</p>
				{/each}
			{:else}
				<div class="error" role="alert">
					<strong>{t(lang, 'sql.error', { engine: dialectNames[ranOn] })}</strong>
					<pre>{outcome.error}</pre>
				</div>
			{/if}
			{#if outcome.transaction === 'open' || outcome.transaction === 'failed'}
				<p class="tx">
					{t(lang, outcome.transaction === 'open' ? 'sql.txOpen' : 'sql.txFailed', {
						engine: dialectNames[ranOn]
					})}
					{#if fresh}{t(lang, 'sql.txFresh')}{/if}
				</p>
			{/if}
			<p class="timing">
				{t(lang, 'sql.ranOn', {
					engine: dialectNames[ranOn],
					ms: Math.max(1, Math.round(outcome.ms))
				})}
			</p>
		{/if}
	</div>

	{#if resolved.differs || resolved.features.length}
		<details class="compare">
			<summary>{t(lang, 'sql.compare')}</summary>
			{#if resolved.differs}
				<dl>
					{#each dialects as d (d)}
						<div class:current={d === dialect.current}>
							<dt>{dialectNames[d]}</dt>
							<dd><pre>{textFor(snippet, d)}</pre></dd>
						</div>
					{/each}
				</dl>
			{/if}
			{#each resolved.features as f (f)}
				<p class="feature"><strong>{features[f].title[lang]}:</strong> {features[f].note[lang]}</p>
			{/each}
		</details>
	{/if}
</div>

<style>
	.sql-panel {
		margin: 1.5rem 0;
		padding: 0.75rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.dialect {
		font-weight: 700;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.badge {
		font-size: 0.78rem;
		font-weight: 600;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		color: var(--series-2-ink);
		background: color-mix(in srgb, var(--series-2) 14%, transparent);
		border: 1px solid color-mix(in srgb, var(--series-2) 45%, transparent);
	}
	.editor {
		border: 1px solid var(--border);
		border-radius: 6px;
		overflow: hidden;
		min-height: calc(var(--lines, 1) * 1.45rem + 1.5rem);
	}
	.editor :global(.cm-editor) {
		min-height: calc(var(--lines, 1) * 1.45rem + 1.5rem);
	}
	.fallback {
		margin: 0;
		padding: 0.5rem 0.75rem;
		font: 0.92rem var(--mono);
		white-space: pre-wrap;
	}
	.actions {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
		align-items: center;
	}
	.fresh {
		font-size: 0.85rem;
		color: var(--muted);
	}
	button {
		font: 600 0.88rem var(--font);
		padding: 0.4rem 0.85rem;
		border-radius: 6px;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--ink);
		cursor: pointer;
	}
	button:hover:not(:disabled) {
		border-color: var(--accent);
	}
	button:disabled {
		opacity: 0.55;
		cursor: default;
	}
	button.primary {
		background: var(--accent-fill);
		border-color: var(--accent-fill);
		color: var(--accent-ink);
	}
	button.primary small {
		font-weight: 400;
		margin-left: 0.35rem;
	}
	.output {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.output:empty {
		display: none;
	}
	.output p {
		margin: 0;
	}
	.info,
	.timing {
		color: var(--muted);
		font-size: 0.88rem;
	}
	.note {
		font-size: 0.9rem;
		padding: 0.4rem 0.7rem;
		border-left: 3px solid var(--series-2);
		background: color-mix(in srgb, var(--series-2) 8%, transparent);
	}
	.done {
		font: 0.9rem var(--mono);
	}
	.tx {
		font-size: 0.9rem;
		padding: 0.4rem 0.7rem;
		border-left: 3px solid var(--series-3);
		background: color-mix(in srgb, var(--series-3) 10%, transparent);
	}
	.error {
		border-left: 3px solid var(--critical);
		background: color-mix(in srgb, var(--critical) 8%, transparent);
		padding: 0.5rem 0.75rem;
	}
	.error pre {
		margin: 0.3rem 0 0;
		white-space: pre-wrap;
		font: 0.88rem var(--mono);
	}
	.compare summary {
		cursor: pointer;
		font-weight: 600;
		font-size: 0.9rem;
		color: var(--accent);
	}
	dl {
		display: grid;
		gap: 0.4rem;
		margin: 0.5rem 0;
	}
	dl div {
		display: grid;
		grid-template-columns: 7rem 1fr;
		gap: 0.5rem;
		align-items: baseline;
		padding: 0.25rem 0.5rem;
		border-radius: 6px;
	}
	dl div.current {
		background: color-mix(in srgb, var(--accent) 10%, transparent);
	}
	dt {
		font-weight: 700;
		font-size: 0.85rem;
	}
	dd {
		margin: 0;
	}
	dd pre {
		margin: 0;
		white-space: pre-wrap;
		font: 0.85rem var(--mono);
	}
	.feature {
		font-size: 0.9rem;
		margin: 0.4rem 0 0;
	}
</style>
