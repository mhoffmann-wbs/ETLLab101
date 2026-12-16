<!--
	The paging loop: request after request against the saved Wikipedia API. Every request is a row in the
	log (the token it sent, the members it got, whether the answer had a continue block); the collected
	members are tiles; the verdict says what the list is worth. Controls: follow continue, keep, page size.
-->
<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';
	import { wikiApi } from '#lib/etl/browser.ts';
	import Button from '#lib/ui/Button.svelte';
	import SegmentedControl from '#lib/ui/SegmentedControl.svelte';
	import PythonPanel from '#lib/python/PythonPanel.svelte';
	import {
		baseParams,
		collect,
		membersOf,
		nextParams,
		shortToken,
		verdict,
		type Answer,
		type Params
	} from './example.ts';
	import { python } from './python.ts';

	const text = {
		en: {
			follow: 'Follow continue',
			yes: 'yes',
			no: 'no',
			keep: 'Keep',
			allMembers: 'all members',
			articles: 'only articles (ns 0)',
			pageSize: 'Page size (cmlimit)',
			next: 'Next request',
			all: 'All requests',
			reset: 'Start over',
			log: 'Request log',
			nr: '#',
			sent: 'cmcontinue sent',
			got: 'Members received',
			cont: 'continue?',
			none: 'none',
			yesCont: '✓ yes',
			noCont: '✗ no (last page)',
			empty: 'No request yet.',
			collected: 'Collected list',
			category: 'category',
			emptyList: 'Nothing collected yet.',
			start: 'Press “Next request” to send the first request.',
			running: '{requests} requests so far, {n} collected.',
			okV: '{teams} teams ✓',
			incompleteV:
				'{members} members, but the category has 69 ✗. The answer had a continue block, and nobody followed it.',
			categoriesV: '{members} members: {categories} are categories, not teams ✗',
			stopped: 'Stopped after {requests} request(s). ',
			pyNote: 'The Python code uses a page size of 10.',
			loading: 'Loading …'
		},
		de: {
			follow: 'continue folgen',
			yes: 'ja',
			no: 'nein',
			keep: 'Behalten',
			allMembers: 'alle Einträge',
			articles: 'nur Artikel (ns 0)',
			pageSize: 'Seitengröße (cmlimit)',
			next: 'Nächste Anfrage',
			all: 'Alle Anfragen',
			reset: 'Neu starten',
			log: 'Anfrageprotokoll',
			nr: '#',
			sent: 'gesendetes cmcontinue',
			got: 'Erhaltene Einträge',
			cont: 'continue?',
			none: 'keins',
			yesCont: '✓ ja',
			noCont: '✗ nein (letzte Seite)',
			empty: 'Noch keine Anfrage.',
			collected: 'Gesammelte Liste',
			category: 'Kategorie',
			emptyList: 'Noch nichts gesammelt.',
			start: 'Klicke auf „Nächste Anfrage“, um die erste Anfrage zu senden.',
			running: 'Bisher {requests} Anfragen, {n} gesammelt.',
			okV: '{teams} Teams ✓',
			incompleteV:
				'{members} Einträge, aber die Kategorie hat 69 ✗. Die Antwort hatte einen continue-Block, dem niemand gefolgt ist.',
			categoriesV: '{members} Einträge: {categories} sind Kategorien, keine Teams ✗',
			stopped: 'Gestoppt nach {requests} Anfrage(n). ',
			pyNote: 'Der Python-Code nutzt eine Seitengröße von 10.',
			loading: 'Lädt …'
		}
	};

	const lang = $derived(currentLang());
	const L = $derived(text[lang]);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

	let follow = $state<'yes' | 'no'>('yes');
	let keep = $state<'all' | 'articles'>('all');
	let pageSize = $state<'10' | '500'>('10');

	interface Row {
		sent: string | null;
		count: number;
		hasContinue: boolean;
	}
	let answers = $state<Answer[]>([]);
	let log = $state<Row[]>([]);
	let pending = $state<Params | null>(null);
	let finished = $state(false);
	let busy = $state(false);
	/** Bumped by a reset, so an answer still on its way is dropped. */
	let generation = 0;

	function reset() {
		generation++;
		answers = [];
		log = [];
		pending = null;
		finished = false;
		busy = false;
	}

	// Changing a setting starts over.
	$effect(() => {
		void [follow, keep, pageSize];
		reset();
	});

	async function request() {
		if (finished || busy) return;
		const gen = generation;
		busy = true;
		const params = pending ?? baseParams(pageSize === '500' ? 500 : 10);
		const answer = (await wikiApi('', params)) as Answer;
		if (gen !== generation) return;
		answers.push(answer);
		log.push({
			sent: params.cmcontinue ?? null,
			count: membersOf(answer).length,
			hasContinue: !!answer.continue
		});
		pending = follow === 'yes' ? nextParams(params, answer) : null;
		finished = pending === null;
		busy = false;
	}

	async function requestAll() {
		while (!finished) {
			const before = log.length;
			await request();
			if (log.length === before) break;
		}
	}

	const members = $derived(collect(answers, keep === 'articles'));
	const result = $derived(verdict(members, finished));
	const status = $derived.by(() => {
		if (!log.length) return L.start;
		if (!result) return fill(L.running, { requests: log.length, n: members.length });
		const stop = follow === 'no' ? fill(L.stopped, { requests: log.length }) : '';
		if (result.kind === 'ok') return stop + fill(L.okV, { teams: result.teams });
		if (result.kind === 'incomplete')
			return stop + fill(L.incompleteV, { members: result.members });
		return stop + fill(L.categoriesV, { members: result.members, categories: result.categories });
	});

	const code = $derived(python({ follow: follow === 'yes', onlyArticles: keep === 'articles' }));
</script>

<div class="lesson panel">
	<div class="controls">
		<SegmentedControl
			label={L.follow}
			bind:value={follow}
			options={[
				{ value: 'yes', label: L.yes },
				{ value: 'no', label: L.no }
			]}
		/>
		<SegmentedControl
			label={L.keep}
			bind:value={keep}
			options={[
				{ value: 'all', label: L.allMembers },
				{ value: 'articles', label: L.articles }
			]}
		/>
		<SegmentedControl
			label={L.pageSize}
			bind:value={pageSize}
			options={[
				{ value: '10', label: '10' },
				{ value: '500', label: '500' }
			]}
		/>
	</div>

	<div class="player">
		<Button variant="primary" onclick={request} disabled={finished || busy}>{L.next} →</Button>
		<Button onclick={requestAll} disabled={finished || busy}>{L.all}</Button>
		<Button onclick={reset} disabled={!log.length}>{L.reset}</Button>
	</div>

	<p
		class="status"
		class:bad={result && result.kind !== 'ok'}
		class:good={result?.kind === 'ok'}
		aria-live="polite"
	>
		{status}
	</p>

	<div class="views">
		<section>
			<h3>{L.log}</h3>
			<table>
				<thead>
					<tr>
						<th scope="col">{L.nr}</th>
						<th scope="col">{L.sent}</th>
						<th scope="col">{L.got}</th>
						<th scope="col">{L.cont}</th>
					</tr>
				</thead>
				<tbody>
					{#each log as row, i (i)}
						<tr>
							<td class="num">{i + 1}</td>
							<td class="token">{row.sent ? shortToken(row.sent) : L.none}</td>
							<td class="num">{row.count}</td>
							<td>{row.hasContinue ? L.yesCont : L.noCont}</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="muted">{L.empty}</td></tr>
					{/each}
				</tbody>
			</table>
		</section>

		<section>
			<h3>{L.collected} ({members.length})</h3>
			{#if members.length}
				<ul class="tiles">
					{#each members as m (m.pageid)}
						<li class="tile" class:cat={m.ns !== 0}>
							{m.title}{#if m.ns !== 0}<span class="badge">{L.category}</span>{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="muted">{L.emptyList}</p>
			{/if}
		</section>
	</div>
	<p class="note">{L.pyNote}</p>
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
	.controls,
	.player {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem 1.2rem;
		align-items: flex-end;
	}
	.status {
		margin: 0;
		min-height: 3em;
		color: var(--ink);
		font-weight: 600;
	}
	.status.bad {
		color: var(--critical);
	}
	.status.good {
		color: var(--good);
	}
	.views {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1rem;
	}
	@media (max-width: 760px) {
		.views {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	table {
		border-collapse: collapse;
		font-size: 0.82rem;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		padding: 0.25rem 0.4rem;
		border-bottom: 1px solid var(--grid);
		color: var(--ink);
	}
	th {
		color: var(--ink-2);
		font-weight: 600;
		hyphens: manual;
	}
	.num {
		font-variant-numeric: tabular-nums;
	}
	.token {
		font-family: var(--mono);
		font-size: 0.75rem;
		overflow-wrap: anywhere;
	}
	.muted,
	.note {
		margin: 0;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.tiles {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.tile {
		font-size: 0.78rem;
		padding: 0.15rem 0.45rem;
		border-radius: 5px;
		border: 1px solid var(--border);
		background: color-mix(in srgb, var(--series-1) 14%, var(--surface));
		color: var(--ink);
		hyphens: manual;
	}
	.tile.cat {
		border: 1px dashed var(--critical);
		background: var(--surface-2);
	}
	.badge {
		margin-left: 0.35rem;
		font-size: 0.7rem;
		font-weight: 600;
		color: var(--ink);
		border: 1px solid var(--critical);
		border-radius: 4px;
		padding: 0 0.25rem;
	}
</style>
