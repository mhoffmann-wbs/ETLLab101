// Where to learn more about each piece: modules ('chapter/slug') or whole chapters ('chapter').
// links.test.ts checks every target exists.

import type { NodeId } from './layout.ts';

const TABLES = ['pipelines/what-is-etl', 'pipelines/etl-vs-elt'];

export const LINKS: Record<NodeId, string[]> = {
	source: ['extract-sources/api-vs-scraping', 'extract-web/polite-scraping'],
	fetch: ['extract-web/http-requests', 'extract-web/polite-scraping'],
	extract: [
		'extract-web/table-grid',
		'extract-web/html-selectors',
		'extract-web/infobox-labels',
		'extract-web/text-pitfalls'
	],
	transform: [
		'cleaning/footnotes',
		'cleaning/type-coercion',
		'cleaning/missing-values',
		'cleaning/renames',
		'shaping'
	],
	validate: ['quality'],
	quarantine: ['quality'],
	load: ['pipelines/idempotency', 'cleaning/renames', 'load'],
	teams: TABLES,
	conferences: TABLES,
	personnel: TABLES,
	championships: TABLES
};
