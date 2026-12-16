// Node-only helpers for the ETL tests: snapshots from disk, jsdom as the HTML parser (it follows the
// HTML spec like the browser's DOMParser). Never import this from app code.

import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import type { SnapshotIndex } from './sources/world.ts';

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
