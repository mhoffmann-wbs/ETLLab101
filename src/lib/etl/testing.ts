// Node-only helpers for the ETL tests: snapshots from disk, jsdom as the HTML parser (it follows the
// HTML spec like the browser's DOMParser). Never import this from app code.

import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { datasetScript } from '#lib/sql/dataset/index.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Runnable } from '#lib/sql/types.ts';
import type { RunContext } from './pipeline.ts';
import { createWorld, type SnapshotIndex, type WorldEvent } from './sources/world.ts';
import { apiResponse, type ApiIndex } from './sources/wikiApi.ts';

export const snapshotIndex: SnapshotIndex = JSON.parse(
	readFileSync('static/snapshots/index.json', 'utf8')
);

const parsed = new Map<string, Document>();

/** Parses once per distinct page: the extractors never change a document. */
export function parseHtml(html: string): Document {
	let doc = parsed.get(html);
	if (!doc) {
		doc = new JSDOM(html).window.document;
		parsed.set(html, doc);
	}
	return doc;
}

export function loadFile(file: string): Promise<string> {
	return Promise.resolve(readFileSync(`static/snapshots/${file}`, 'utf8'));
}

/** Every page of one snapshot day, by URL. */
export function loadDay(day: string): { pages: Record<string, string> } {
	const entry = snapshotIndex.days.find((d) => d.day === day);
	if (!entry) throw new Error(`no snapshot day ${day}`);
	const pages: Record<string, string> = {};
	for (const [url, page] of Object.entries(entry.pages)) {
		pages[url] = readFileSync(`static/snapshots/${page.file}`, 'utf8');
	}
	return { pages };
}

/** The Node twin of browser.ts' snapshotPage: one page of a day, parsed with jsdom. */
export function snapshotPage(day: string, url: string): Document | null {
	const entry = snapshotIndex.days.find((d) => d.day === day)?.pages[url];
	return entry ? parseHtml(readFileSync(`static/snapshots/${entry.file}`, 'utf8')) : null;
}

/**
 * A pipeline context on a real Node SQL engine (PGlite or sql.js) over the snapshots, for module
 * tests that run the pipeline. Close it in afterAll.
 */
export async function nodeContext(
	dialect: Runnable,
	events: WorldEvent[] = []
): Promise<RunContext & { close: () => Promise<void> }> {
	const engine = await createNodeEngine(dialect);
	return {
		world: createWorld(snapshotIndex, loadFile, events, wikiApi),
		parse: parseHtml,
		dialect,
		db: {
			exec: (sql) => engine.exec(sql),
			reset: (schema) => engine.reset(datasetScript(dialect, schema))
		},
		close: () => engine.close()
	};
}

export const apiIndex: ApiIndex = JSON.parse(
	readFileSync('static/snapshots/api/index.json', 'utf8')
);

/** The Node twin of browser.ts' wikiApi: the saved API answer, files read from disk. */
export function wikiApi(day: string, params: Record<string, string>) {
	const loadJson = (file: string) =>
		Promise.resolve(JSON.parse(readFileSync(`static/snapshots/${file}`, 'utf8')) as unknown);
	return apiResponse(apiIndex, loadJson, day, params);
}
