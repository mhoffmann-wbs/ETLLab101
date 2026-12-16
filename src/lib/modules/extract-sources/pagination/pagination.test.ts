// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { wikiApi } from '#lib/etl/testing.ts';
import {
	baseParams,
	collect,
	nextParams,
	shortToken,
	verdict,
	type Answer,
	type Params
} from './example.ts';
import { python } from './python.ts';

const ask = (p: Params) => wikiApi('', p) as Promise<Answer>;

async function crawl(pageSize: 10 | 500, follow: boolean) {
	const answers: Answer[] = [];
	let params: Params | null = baseParams(pageSize);
	const sent: (string | null)[] = [];
	while (params) {
		sent.push(params.cmcontinue ?? null);
		const answer: Answer = await ask(params);
		answers.push(answer);
		params = follow ? nextParams(params, answer) : null;
	}
	return { answers, sent };
}

describe('pagination example', () => {
	it('cmlimit 10: 10 members and a continue block', async () => {
		const a = await ask(baseParams(10));
		expect(a.query!.categorymembers).toHaveLength(10);
		expect(a.continue!.cmcontinue).toBeTruthy();
		expect(a.continue!.continue).toBe('-||');
	});

	it('following the chain takes 7 answers: 69 members, 32 articles, 37 categories', async () => {
		const { answers, sent } = await crawl(10, true);
		expect(answers).toHaveLength(7);
		expect(sent[0]).toBeNull();
		expect(sent.slice(1).every(Boolean)).toBe(true);
		expect(answers.slice(0, -1).every((a) => a.continue)).toBe(true);
		expect(answers.at(-1)!.continue).toBeUndefined();
		const all = collect(answers, false);
		expect(all).toHaveLength(69);
		expect(all.filter((m) => m.ns === 0)).toHaveLength(32);
		expect(all.filter((m) => m.ns === 14)).toHaveLength(37);
		expect(all.filter((m) => m.ns === 14).every((m) => m.title.startsWith('Category:'))).toBe(true);
		expect(collect(answers, true)).toHaveLength(32);
	});

	it('cmlimit 500: all 69 in one answer, no continue', async () => {
		const { answers } = await crawl(500, true);
		expect(answers).toHaveLength(1);
		expect(answers[0].continue).toBeUndefined();
		expect(collect(answers, false)).toHaveLength(69);
	});

	it('cmnamespace is not saved (the lesson filters by ns in code)', async () => {
		expect((await ask({ ...baseParams(10), cmnamespace: '0' })).error).toBeTruthy();
	});

	it('without following: 1 request, 10 members', async () => {
		const { answers } = await crawl(10, false);
		expect(answers).toHaveLength(1);
		expect(collect(answers, true)).toHaveLength(10);
	});

	it('verdicts', async () => {
		const first = await crawl(10, false);
		const all = await crawl(10, true);
		expect(verdict(collect(first.answers, true), true)).toEqual({
			kind: 'incomplete',
			members: 10
		});
		expect(verdict(collect(all.answers, false), true)).toEqual({
			kind: 'categories',
			members: 69,
			categories: 37
		});
		expect(verdict(collect(all.answers, true), true)).toEqual({ kind: 'ok', teams: 32 });
		expect(verdict([], false)).toBeNull();
	});

	it('shortToken shortens long tokens only', async () => {
		const token = (await ask(baseParams(10))).continue!.cmcontinue;
		expect(token.length).toBeGreaterThan(22);
		expect(shortToken(token)).toBe('page|30325…c08|8577');
		expect(shortToken('abc')).toBe('abc');
	});
});

describe.skipIf(!hasVenvPython())('pagination python', () => {
	const run = (follow: boolean, onlyArticles: boolean) =>
		runSnippet(python({ follow, onlyArticles })).trim();
	const first3 = "['Arizona Cardinals', 'Atlanta Falcons', 'Baltimore Ravens']";

	it('follow + only articles: 7 requests, 32 members', () => {
		expect(run(true, true)).toBe(`requests: 7 | members: 32\n${first3}`);
	});
	it('follow, all members: 7 requests, 69 members', () => {
		expect(run(true, false)).toBe(`requests: 7 | members: 69\n${first3}`);
	});
	it('no follow, only articles: 1 request, 10 members', () => {
		expect(run(false, true)).toBe(`requests: 1 | members: 10\n${first3}`);
	});
	it('no follow, all members: 1 request, 10 members', () => {
		expect(run(false, false)).toBe(`requests: 1 | members: 10\n${first3}`);
	});
});
