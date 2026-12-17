// The ETL engine in the browser: DOMParser for HTML, snapshots fetched from static/, and one of the
// named databases of the SQL worker. Call these from $effect/onMount or event handlers only.

import { asset } from '$app/paths';
import { resetDatabase, runSql } from '#lib/sql/engines/client.ts';
import type { DbName, Dialect } from '#lib/sql/types.ts';
import type { RunContext } from './pipeline.ts';
import { createWorld, type SnapshotIndex, type World, type WorldEvent } from './sources/world.ts';
import { apiResponse, type ApiIndex } from './sources/wikiApi.ts';
import type { Db } from './types.ts';

function snapshotUrl(file: string): string {
	return asset(`snapshots/${file}` as Parameters<typeof asset>[0]);
}

async function loadText(file: string): Promise<string> {
	const response = await fetch(snapshotUrl(file));
	if (!response.ok) throw new Error(`${response.status} for snapshots/${file}`);
	return response.text();
}

let index: Promise<SnapshotIndex> | null = null;

/** The snapshot index (loaded once). */
export function loadSnapshotIndex(): Promise<SnapshotIndex> {
	index ??= loadText('index.json').then((text) => JSON.parse(text) as SnapshotIndex);
	index.catch(() => (index = null));
	return index;
}

export async function browserWorld(events: WorldEvent[] = []): Promise<World> {
	return createWorld(await loadSnapshotIndex(), loadText, events, wikiApi);
}

export function parseHtml(html: string): Document {
	return new DOMParser().parseFromString(html, 'text/html');
}

/** One page as it was on a snapshot day, parsed; null if the page is not in that day's snapshot. */
export async function snapshotPage(day: string, url: string): Promise<Document | null> {
	const entry = (await loadSnapshotIndex()).days.find((d) => d.day === day)?.pages[url];
	return entry ? parseHtml(await loadText(entry.file)) : null;
}

/** A database of the SQL worker; MySQL (notes mode) runs on PostgreSQL. */
export function browserDb(dialect: Dialect, db: DbName = 'explorer'): Db {
	const runnable = dialect === 'sqlite' ? 'sqlite' : 'postgres';
	return {
		exec: (sql) => runSql(runnable, sql, db),
		reset: (schema) => resetDatabase(runnable, db, schema)
	};
}

export async function browserContext(
	dialect: Dialect,
	events: WorldEvent[] = [],
	db: DbName = 'explorer'
): Promise<RunContext> {
	return {
		world: await browserWorld(events),
		parse: parseHtml,
		db: browserDb(dialect, db),
		dialect
	};
}

let apiIndex: Promise<ApiIndex> | null = null;

/** The saved Wikipedia API answer for these parameters on a snapshot day (see sources/wikiApi.ts). */
export async function wikiApi(
	day: string,
	params: Record<string, string>
): Promise<Record<string, unknown>> {
	apiIndex ??= loadText('api/index.json').then((text) => JSON.parse(text) as ApiIndex);
	apiIndex.catch(() => (apiIndex = null));
	const loadJson = async (file: string) => JSON.parse(await loadText(file)) as unknown;
	return apiResponse(await apiIndex, loadJson, day, params);
}
