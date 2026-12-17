// The sources as they were on each snapshot day. Real: the saved pages, and 403 for requests without
// a User-Agent (Wikipedia blocks python-requests' default). Any page that was not saved answers 404,
// whether or not it existed on Wikipedia that day (only the pages the pipeline needs were saved).
// API URLs (/w/api.php) are answered from the saved API responses (sources/wikiApi.ts).

import { API_URL, apiParams } from './wikiApi.ts';
// Synthetic, and marked as such: the events below (429, 5xx, timeouts, a dropped DB connection).

export interface PageEntry {
	file: string;
	title: string;
	revision: number | null;
	captured: string;
}

export interface SnapshotDay {
	day: string;
	teams: string[];
	pages: Record<string, PageEntry>;
}

export interface SnapshotIndex {
	source: string;
	days: SnapshotDay[];
}

/**
 * A synthetic failure on one day. `match` is '*' or a piece of the URL ("Patriots"). `failures`
 * is how many attempts of each request fail before the real page comes through (default: all).
 */
export type WorldEvent =
	| {
			kind: 'status';
			day: string;
			match: string;
			status: 429 | 500 | 502 | 503;
			failures?: number;
			retryAfterMs?: number;
	  }
	| { kind: 'timeout'; day: string; match: string; failures?: number }
	| { kind: 'db-drop'; day: string; afterStatements: number };

export interface WorldResponse {
	/** null: no answer at all. */
	status: number | null;
	html?: string;
	ms: number;
	error?: 'timeout' | 'hang';
	synthetic?: boolean;
	retryAfterMs?: number;
}

export interface RequestOptions {
	userAgent: boolean;
	timeoutMs: number | null;
	/** 0 for the first attempt of a request, 1 for the first retry … */
	attempt: number;
}

/** How long a request to a hanging server waits when there is no timeout: the run gives up. */
export const HANG_MS = 10 * 60_000;

/** Loads a snapshot file (its path relative to static/snapshots/). */
export type LoadFile = (file: string) => Promise<string>;

/** The saved API's answer for these parameters on a day (`wikiApi` in browser.ts and testing.ts). */
export type Api = (day: string, params: Record<string, string>) => Promise<Record<string, unknown>>;

export interface World {
	index: SnapshotIndex;
	days: string[];
	events: WorldEvent[];
	request(day: string, url: string, options: RequestOptions): Promise<WorldResponse>;
	/** After how many load statements the DB connection drops on this day, or null. */
	dbDropAfter(day: string): number | null;
}

/** A stable pseudo-latency per URL, 150–399 ms. */
function latency(url: string): number {
	let h = 0;
	for (const ch of url) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
	return 150 + (h % 250);
}

function matches(match: string, url: string): boolean {
	return match === '*' || url.includes(match);
}

export function createWorld(
	index: SnapshotIndex,
	load: LoadFile,
	events: WorldEvent[] = [],
	api?: Api
): World {
	const files = new Map<string, Promise<string>>();
	const read = (file: string) => {
		let text = files.get(file);
		if (!text) {
			text = load(file);
			files.set(file, text);
			text.catch(() => files.delete(file));
		}
		return text;
	};

	return {
		index,
		days: index.days.map((d) => d.day),
		events,

		async request(day, url, { userAgent, timeoutMs, attempt }) {
			const ms = latency(url);
			if (!userAgent) return { status: 403, ms: Math.round(ms / 3) };
			for (const event of events) {
				if (event.kind === 'db-drop' || event.day !== day || !matches(event.match, url)) continue;
				if (event.failures !== undefined && attempt >= event.failures) continue;
				if (event.kind === 'timeout') {
					return timeoutMs === null
						? { status: null, error: 'hang', ms: HANG_MS, synthetic: true }
						: { status: null, error: 'timeout', ms: timeoutMs, synthetic: true };
				}
				return { status: event.status, ms, synthetic: true, retryAfterMs: event.retryAfterMs };
			}
			if (api && url.startsWith(`${API_URL}?`)) {
				return { status: 200, html: JSON.stringify(await api(day, apiParams(url))), ms };
			}
			const entry = index.days.find((d) => d.day === day)?.pages[url];
			if (!entry) return { status: 404, ms };
			return { status: 200, html: await read(entry.file), ms };
		},

		dbDropAfter(day) {
			for (const event of events) {
				if (event.kind === 'db-drop' && event.day === day) return event.afterStatements;
			}
			return null;
		}
	};
}
