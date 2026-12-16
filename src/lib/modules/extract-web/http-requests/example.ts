// One request to the page of the New England Patriots as the engine's Fetcher sends it on 2026-12-01.
// The page itself is a real Wikipedia snapshot (CC BY-SA 4.0, static/snapshots/2026-12-01/); this lesson
// only shows the statuses and the timing, so the loader returns '' instead of the body. The failures
// (429, 503, timeouts) are synthetic WorldEvents: the saved pages never fail.

import { Fetcher } from '#lib/etl/pipeline.ts';
import { teamUrl } from '#lib/etl/extract/team.ts';
import { createWorld, HANG_MS, type WorldEvent } from '#lib/etl/sources/world.ts';
import type { Attempt, HttpConfig } from '#lib/etl/types.ts';

export const DAY = '2026-12-01';
export const URL = teamUrl('New England Patriots');
export { HANG_MS };

export type Server = 'normal' | 'busy' | 'polite' | 'down' | 'slow';
export const SERVERS: Server[] = ['normal', 'busy', 'polite', 'down', 'slow'];

export interface Controls {
	userAgent: boolean;
	server: Server;
	retries: number;
	backoff: HttpConfig['backoff'];
	timeoutMs: number | null;
}

/** The synthetic behaviour of "the server" for this URL. */
export function eventsFor(server: Server): WorldEvent[] {
	const base = { day: DAY, match: URL };
	switch (server) {
		case 'normal':
			return [];
		case 'busy':
			return [{ ...base, kind: 'status', status: 429, failures: 2 }];
		case 'polite':
			return [{ ...base, kind: 'status', status: 429, failures: 2, retryAfterMs: 5000 }];
		case 'down':
			return [{ ...base, kind: 'status', status: 503 }];
		case 'slow':
			return [{ ...base, kind: 'timeout', failures: 1 }];
	}
}

export type StatusKey = 'ok' | '403' | '404' | '429' | '5xx' | 'timeout';

/** The row of the status table an attempt belongs to (a hang counts as a timeout). */
export function statusKey(a: Attempt): StatusKey {
	if (a.error) return 'timeout';
	const s = a.status;
	if (s === 200) return 'ok';
	if (s === 403 || s === 404 || s === 429) return String(s) as StatusKey;
	return '5xx';
}

/** The label of an attempt: 200, 403, 429, 503, timeout, hang. */
export function statusLabel(a: Attempt): string {
	return a.error ?? String(a.status);
}

export interface Result {
	ok: boolean;
	attempts: Attempt[];
	ms: number;
	hung: boolean;
}

export async function fetchPage(c: Controls): Promise<Result> {
	// A minimal snapshot index with the one page; the body is not needed here.
	const index = {
		source: 'wikipedia',
		days: [
			{
				day: DAY,
				teams: ['New England Patriots'],
				pages: {
					[URL]: {
						file: `${DAY}/New_England_Patriots.html`,
						title: 'New England Patriots',
						revision: null,
						captured: DAY
					}
				}
			}
		]
	};
	const world = createWorld(index, async () => '', eventsFor(c.server));
	const f = new Fetcher(world, DAY, {
		userAgent: c.userAgent,
		timeoutMs: c.timeoutMs,
		retries: c.retries,
		backoff: c.backoff,
		delayMs: 100,
		cache: true
	});
	const html = await f.get(URL);
	const request = f.detail().requests[0];
	return { ok: html !== null, attempts: request.attempts, ms: f.ms, hung: f.hung };
}

/** 4218 → "4.2 s"; the 10 minute hang → "10 min". */
export function seconds(ms: number, decimal = '.'): string {
	if (ms >= HANG_MS) return `${Math.round(ms / 60_000)} min`;
	return `${(ms / 1000).toFixed(1).replace('.', decimal)} s`;
}

/** Statuses after which a retry makes sense. */
/** The rows of the status table, in reading order (object keys like '403' would sort first). */
export const STATUS_KEYS: StatusKey[] = ['ok', '403', '404', '429', '5xx', 'timeout'];

export const RETRYABLE: StatusKey[] = ['429', '5xx', 'timeout'];
