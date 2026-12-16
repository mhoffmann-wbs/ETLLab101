// The crawl of the notebook: the NFL page plus the 32 team pages, as the teams table listed them on
// 2026-12-01 (static/snapshots/2026-12-01/National_Football_League.html). Wikipedia, CC BY-SA 4.0.
// The lesson counts requests and simulated time, not page contents, so the World below serves
// 33 empty pages: the loader returns '' for every file.

import { Fetcher, NFL_URL } from '#lib/etl/pipeline.ts';
import { teamUrl } from '#lib/etl/extract/team.ts';
import { createWorld } from '#lib/etl/sources/world.ts';
import type { PageEntry, SnapshotIndex } from '#lib/etl/sources/world.ts';
import type { FetchDetail, HttpConfig } from '#lib/etl/types.ts';

export const TEAMS = [
	'Buffalo Bills',
	'Miami Dolphins',
	'New England Patriots',
	'New York Jets',
	'Baltimore Ravens',
	'Cincinnati Bengals',
	'Cleveland Browns',
	'Pittsburgh Steelers',
	'Houston Texans',
	'Indianapolis Colts',
	'Jacksonville Jaguars',
	'Tennessee Titans',
	'Denver Broncos',
	'Kansas City Chiefs',
	'Las Vegas Raiders',
	'Los Angeles Chargers',
	'Dallas Cowboys',
	'New York Giants',
	'Philadelphia Eagles',
	'Washington Commanders',
	'Chicago Bears',
	'Detroit Lions',
	'Green Bay Packers',
	'Minnesota Vikings',
	'Atlanta Falcons',
	'Carolina Panthers',
	'New Orleans Saints',
	'Tampa Bay Buccaneers',
	'Arizona Cardinals',
	'Los Angeles Rams',
	'San Francisco 49ers',
	'Seattle Seahawks'
];

/** The 33 URLs of the crawl: the NFL page first, then the teams. */
export const URLS = [NFL_URL, ...TEAMS.map(teamUrl)];

/** How many times each team page is requested by the notebook's three team functions. */
export const USES_PER_TEAM = 3;

const DAY = '2026-12-01';

const entry = (url: string): PageEntry => ({
	file: '',
	title: url,
	revision: null,
	captured: DAY
});

const index: SnapshotIndex = {
	source: 'Wikipedia, CC BY-SA 4.0',
	days: [{ day: DAY, teams: TEAMS, pages: Object.fromEntries(URLS.map((u) => [u, entry(u)])) }]
};

const world = createWorld(index, async () => '');

export interface CrawlOptions {
	/** Keep each page after the first fetch (the notebook's fetch_soup dict). */
	cache: boolean;
	/** Polite pause before every request sent. */
	delayMs: number;
}

/** The notebook's crawl: the NFL page, then three functions that each fetch the team page again. */
export async function crawl({ cache, delayMs }: CrawlOptions): Promise<FetchDetail> {
	const http: HttpConfig = {
		userAgent: true,
		timeoutMs: 15000,
		retries: 3,
		backoff: 'exponential',
		delayMs,
		cache
	};
	const fetcher = new Fetcher(world, DAY, http);
	await fetcher.get(NFL_URL);
	for (const team of TEAMS) {
		for (let use = 0; use < USES_PER_TEAM; use++) await fetcher.get(teamUrl(team));
	}
	return fetcher.detail();
}

export interface PageUse {
	url: string;
	/** Requests that went out for this page. */
	sent: number;
	/** Uses served from the cache. */
	cached: number;
	/** Position of each use in the request order (0-based), with whether it was a cache hit. */
	order: { n: number; cached: boolean }[];
}

/** Per page of the crawl, how its uses split into sent requests and cache hits. */
export function pageUses(detail: FetchDetail): PageUse[] {
	return URLS.map((url) => {
		const order = detail.requests
			.map((r, n) => ({ r, n }))
			.filter(({ r }) => r.url === url)
			.map(({ r, n }) => ({ n, cached: r.cached }));
		return {
			url,
			sent: detail.requests.filter((r) => r.url === url && !r.cached).length,
			cached: order.filter((o) => o.cached).length,
			order
		};
	});
}

/** Simulated run time in seconds. */
export const seconds = (detail: FetchDetail) => detail.ms / 1000;

/** Requests sent per simulated second. */
export const perSecond = (detail: FetchDetail) => detail.sent / seconds(detail);
