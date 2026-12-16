// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { snapshotIndex } from '#lib/etl/testing.ts';
import { URLS } from '../../extract-web/polite-scraping/example.ts';
import { TEAMS, batchRows, crawlTimeline, fmtSeconds, streamingRows } from './example.ts';
import { python } from './python.ts';

describe('batch-vs-streaming example', () => {
	it('the 32 teams are those of the latest snapshot day, crawled after the NFL page', () => {
		expect(TEAMS).toEqual(snapshotIndex.days.at(-1)!.teams);
		expect(URLS).toHaveLength(33);
	});

	it('the crawl is over after 12.4 s; the first team arrives at 0.6 s, the last at the end', async () => {
		const tl = await crawlTimeline();
		expect(tl.arrivals).toHaveLength(32);
		expect(tl.end).toBe(12370);
		expect(fmtSeconds(tl.end)).toBe('12.4 s');
		expect(fmtSeconds(tl.end, 'de')).toBe('12,4 s');
		expect(tl.arrivals[0]).toEqual({ team: 'Buffalo Bills', at: 554 });
		expect(tl.arrivals.at(-1)).toEqual({ team: 'Seattle Seahawks', at: 12370 });
		const times = tl.arrivals.map((a) => a.at);
		expect(times).toEqual([...times].sort((a, b) => a - b));
	});

	it('row counts: streaming 15 of 32 at 6.2 s and 23 at 9 s, batch 0 until the end', async () => {
		const tl = await crawlTimeline();
		for (const [t, n] of [
			[0, 0],
			[6200, 15],
			[9000, 23]
		]) {
			expect(streamingRows(tl, t)).toHaveLength(n);
			expect(batchRows(tl, t)).toHaveLength(0);
		}
		expect(streamingRows(tl, tl.end - 1)).toHaveLength(31);
		expect(batchRows(tl, tl.end - 1)).toHaveLength(0);
		expect(streamingRows(tl, tl.end)).toHaveLength(32);
		expect(batchRows(tl, tl.end)).toEqual(streamingRows(tl, tl.end));
	});

	it('the Patriots arrive at 1.3 s in the stream and show in the batch table only at the end', async () => {
		const tl = await crawlTimeline();
		const at = tl.arrivals.find((a) => a.team === 'New England Patriots')!.at;
		expect(fmtSeconds(at)).toBe('1.3 s');
		expect(streamingRows(tl, at)).toContain('New England Patriots');
		expect(batchRows(tl, at)).toHaveLength(0);
		expect(batchRows(tl, tl.end)).toContain('New England Patriots');
	});
});

describe.skipIf(!hasVenvPython())('batch-vs-streaming python', () => {
	it('streams 4 rows one by one, then loads 4 rows once', () => {
		expect(runSnippet(python()).trim().split('\n')).toEqual([
			'stream: loaded Buffalo Bills',
			'stream: loaded Miami Dolphins',
			'stream: loaded New England Patriots',
			'stream: loaded New York Jets',
			'batch: loaded 4 rows'
		]);
	});
});
