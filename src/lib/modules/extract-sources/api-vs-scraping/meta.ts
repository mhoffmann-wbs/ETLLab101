import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: {
		en: 'API or scraping: the same infobox twice',
		de: 'API oder Scraping: dieselbe Infobox zweimal'
	},
	summary: {
		en: 'Read the Patriots infobox from the rendered HTML and from the API’s wikitext. Compare which names changed between 2019, 2024 and 2026, and what the raw API values cost you to clean.',
		de: 'Lies die Patriots-Infobox aus dem gerenderten HTML und aus dem Wikitext der API. Vergleiche, welche Namen sich zwischen 2019, 2024 und 2026 geändert haben und was dich das Bereinigen der rohen API-Werte kostet.'
	},
	related: ['extract-web/infobox-labels', 'extract-sources/json-flatten']
} satisfies ModuleMetaInput;
