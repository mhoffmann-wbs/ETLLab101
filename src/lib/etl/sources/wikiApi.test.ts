// The saved Wikipedia API: what it answers, and that the Python shim answers exactly the same.
import { describe, expect, it } from 'vitest';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { apiIndex, snapshotIndex, wikiApi } from '../testing.ts';
import { apiParams, API_URL } from './wikiApi.ts';

const base = { action: 'query', format: 'json', formatversion: '2' };
const revisions = (titles: string) => ({
	...base,
	prop: 'revisions',
	titles,
	rvprop: 'ids|timestamp|content',
	rvslots: 'main'
});
const members = (cmlimit: string, cmcontinue?: string) => ({
	...base,
	list: 'categorymembers',
	cmtitle: 'Category:NFL teams',
	cmlimit,
	...(cmcontinue ? { cmcontinue } : {})
});

type Page = {
	pageid?: number;
	title: string;
	missing?: boolean;
	revisions?: { revid: number; slots: { main: { content: string } } }[];
};
const pagesOf = (r: Record<string, unknown>) => (r.query as { pages: Page[] }).pages;

describe('saved Wikipedia API', () => {
	it('has every team page of every snapshot day, at the snapshot revision', () => {
		for (const day of snapshotIndex.days) {
			const files = apiIndex.revisions[day.day];
			for (const [url, page] of Object.entries(day.pages)) {
				if (url.endsWith('/National_Football_League')) continue;
				expect(files[page.title], `${day.day} ${page.title}`).toBeDefined();
			}
		}
	});

	it('serves that day’s revision, with the title of that day', async () => {
		const r = await wikiApi('2019-09-01', revisions('Oakland Raiders|New England Patriots'));
		const pages = pagesOf(r);
		expect(pages.map((p) => p.title)).toEqual(['New England Patriots', 'Oakland Raiders']);
		expect(pages[0].revisions![0].revid).toBe(913571556);
		expect(pages[0].revisions![0].slots.main.content).toMatch(/^\{\{Infobox NFL team\n/);
	});

	it('normalizes underscores and marks unknown titles as missing', async () => {
		const r = await wikiApi('2026-12-01', revisions('New_England_Patriots|Nope'));
		expect((r.query as { normalized: unknown[] }).normalized).toEqual([
			{ fromencoded: false, from: 'New_England_Patriots', to: 'New England Patriots' }
		]);
		expect(pagesOf(r).at(-1)).toEqual({ ns: 0, title: 'Nope', missing: true });
	});

	it('pages the category: 7 answers of 10, 69 members, 32 of them articles', async () => {
		const all: { ns: number; title: string }[] = [];
		let cont: string | undefined;
		let answers = 0;
		do {
			const r = await wikiApi('', members('10', cont));
			answers++;
			all.push(
				...(r.query as { categorymembers: { ns: number; title: string }[] }).categorymembers
			);
			cont = (r.continue as { cmcontinue?: string } | undefined)?.cmcontinue;
		} while (cont);
		expect(answers).toBe(7);
		expect(all).toHaveLength(69);
		expect(all.filter((m) => m.ns === 0)).toHaveLength(32);
		const one = await wikiApi('', members('500'));
		expect(one.continue).toBeUndefined();
	});

	it('answers anything else with an error, not made-up data', async () => {
		const r = await wikiApi('2026-12-01', {
			...base,
			action: 'parse',
			page: 'New England Patriots'
		});
		expect((r.error as { code: string }).code).toBe('etllab101-unsupported');
		expect((await wikiApi('', members('20'))).error).toBeDefined();
		// A filter the saved answers don't reflect must not be ignored silently
		expect((await wikiApi('', { ...members('10'), cmnamespace: '0' })).error).toBeDefined();
	});

	it('reads parameters from the URL and from params, like requests', () => {
		expect(apiParams(`${API_URL}?action=query&format=json`, { formatversion: '2' })).toEqual({
			action: 'query',
			format: 'json',
			formatversion: '2'
		});
	});
});

describe.skipIf(!hasVenvPython())('the Python shim answers the same', () => {
	const cases: [string, Record<string, string>][] = [
		['2019-09-01', revisions('Oakland Raiders|New England Patriots')],
		['2024-09-01', revisions('New_York_Jets|Buffalo Bills|Miami Dolphins|Nope')],
		['', members('10')],
		['', members('500')],
		['2026-12-01', { ...base, action: 'parse', page: 'X' }],
		['', { ...members('10'), cmtype: 'page' }]
	];
	it.each(cases)('day %s %o', async (day, params) => {
		const code = `import json, requests
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project)'}
r = requests.get('${API_URL}', params=json.loads(${JSON.stringify(JSON.stringify(params))}), headers=HEADERS)
print(json.dumps(r.json()))`;
		expect(JSON.parse(runSnippet(code, day))).toEqual(await wikiApi(day, params));
	});

	it('follows a continue chain from the answer', () => {
		const code = `import requests
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project)'}
params = {'action': 'query', 'list': 'categorymembers', 'cmtitle': 'Category:NFL teams',
          'cmlimit': 10, 'format': 'json', 'formatversion': 2}
n = 0
while True:
    data = requests.get('${API_URL}', params=params, headers=HEADERS).json()
    n += len(data['query']['categorymembers'])
    if 'continue' not in data:
        break
    params.update(data['continue'])
print(n)`;
		expect(runSnippet(code).trim()).toBe('69');
	});
});
