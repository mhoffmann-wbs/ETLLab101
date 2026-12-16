// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { snapshotIndex } from '#lib/etl/testing.ts';
import { TEAMS, URLS, crawl, pageUses, perSecond, seconds } from './example.ts';
import { python } from './python.ts';

const delays = [0, 100, 1000];

describe('polite-scraping example', () => {
	it('the 32 team names are those of the latest snapshot day', () => {
		expect(TEAMS).toEqual(snapshotIndex.days.at(-1)!.teams);
		expect(URLS).toHaveLength(33);
	});

	it('without a cache, every team page is requested 3 times: 97 requests for 33 pages', async () => {
		const d = await crawl({ cache: false, delayMs: 0 });
		expect(d.sent).toBe(97);
		const uses = pageUses(d);
		expect(uses[0].sent).toBe(1);
		for (const u of uses.slice(1)) expect([u.sent, u.cached]).toEqual([3, 0]);
	});

	it('with a cache, every page goes out once and the repeats are cache hits: 33 requests', async () => {
		const d = await crawl({ cache: true, delayMs: 0 });
		expect(d.sent).toBe(33);
		expect(d.requests).toHaveLength(97);
		for (const u of pageUses(d).slice(1)) expect([u.sent, u.cached]).toEqual([1, 2]);
	});

	it('simulated run times (s) and requests per second for 3 delays × cache on/off', async () => {
		const got: Record<string, [number, number]> = {};
		for (const cache of [false, true]) {
			for (const delayMs of delays) {
				const d = await crawl({ cache, delayMs });
				got[`${cache}/${delayMs}`] = [
					Number(seconds(d).toFixed(1)),
					Number(perSecond(d).toFixed(1))
				];
			}
		}
		expect(got).toEqual({
			'false/0': [26.8, 3.6],
			'false/100': [36.5, 2.7],
			'false/1000': [123.8, 0.8],
			'true/0': [9.1, 3.6],
			'true/100': [12.4, 2.7],
			'true/1000': [42.1, 0.8]
		});
	});

	it('comparisons from the tasks: 1 s with cache is slower than no delay without; 100 ms with cache is faster', async () => {
		const noDelayNoCache = seconds(await crawl({ cache: false, delayMs: 0 }));
		const politeCache = seconds(await crawl({ cache: true, delayMs: 1000 }));
		const shortCache = seconds(await crawl({ cache: true, delayMs: 100 }));
		expect(politeCache).toBeGreaterThan(noDelayNoCache);
		expect(shortCache).toBeLessThan(noDelayNoCache);
		expect(97 - 33).toBe(64);
	});
});

describe.skipIf(!hasVenvPython())('polite-scraping python', () => {
	it('crawls the NFL page and 4 teams: 13 requests without a cache, 5 with', () => {
		expect(runSnippet(python({ cache: false })).trim()).toBe('requests sent: 13');
		expect(runSnippet(python({ cache: true })).trim()).toBe('requests sent: 5');
	});
});
