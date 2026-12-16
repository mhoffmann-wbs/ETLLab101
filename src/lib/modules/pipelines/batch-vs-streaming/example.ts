// The crawl of the notebook, seen in time: the NFL page, then the 32 team pages one after another, each
// arriving at a simulated moment. The teams are those of the 2026-12-01 snapshot
// (static/snapshots/2026-12-01/National_Football_League.html). Wikipedia, CC BY-SA 4.0.
// The lesson counts rows over time, not page contents, so the World serves 33 empty pages.

import { TEAMS, URLS } from '../../extract-web/polite-scraping/example.ts';
import { Fetcher, NFL_URL } from '#lib/etl/pipeline.ts';
import { teamUrl } from '#lib/etl/extract/team.ts';
import { createWorld } from '#lib/etl/sources/world.ts';
import type { PageEntry, SnapshotIndex } from '#lib/etl/sources/world.ts';
import type { HttpConfig } from '#lib/etl/types.ts';

export { TEAMS };

const DAY = '2026-12-01';

const entry = (url: string): PageEntry => ({ file: '', title: url, revision: null, captured: DAY });

const index: SnapshotIndex = {
	source: 'Wikipedia, CC BY-SA 4.0',
	days: [{ day: DAY, teams: TEAMS, pages: Object.fromEntries(URLS.map((u) => [u, entry(u)])) }]
};

const world = createWorld(index, async () => '');

const HTTP: HttpConfig = {
	userAgent: true,
	timeoutMs: 15000,
	retries: 3,
	backoff: 'exponential',
	delayMs: 100,
	cache: true
};

export interface Arrival {
	team: string;
	/** Simulated time in ms at which this team's page has arrived. */
	at: number;
}

export interface Timeline {
	/** In crawl order. */
	arrivals: Arrival[];
	/** The moment the last page has arrived (ms). */
	end: number;
}

/** The crawl: the NFL page, then each team page once. Arrival = cumulative simulated time. */
export async function crawlTimeline(): Promise<Timeline> {
	const fetcher = new Fetcher(world, DAY, HTTP);
	await fetcher.get(NFL_URL);
	const arrivals: Arrival[] = [];
	for (const team of TEAMS) {
		await fetcher.get(teamUrl(team));
		arrivals.push({ team, at: fetcher.ms });
	}
	return { arrivals, end: fetcher.ms };
}

/** Rows in the streaming table at time t (ms): every page that has arrived. */
export const streamingRows = (tl: Timeline, t: number): string[] =>
	tl.arrivals.filter((a) => a.at <= t).map((a) => a.team);

/** Rows in the batch table at time t (ms): nothing until the last page, then all of them. */
export const batchRows = (tl: Timeline, t: number): string[] =>
	t >= tl.end ? tl.arrivals.map((a) => a.team) : [];

/** Format ms as "6.2 s" ("6,2 s" in German). */
export const fmtSeconds = (ms: number, lang: 'en' | 'de' = 'en') => {
	const s = `${(ms / 1000).toFixed(1)} s`;
	return lang === 'de' ? s.replace('.', ',') : s;
};
