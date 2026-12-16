import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: {
		en: 'Polite scraping: delays, caching and rules',
		de: 'Höflich scrapen: Pausen, Cache und Regeln'
	},
	summary: {
		en: 'A crawl that needs 33 Wikipedia pages sends 97 requests. See how a cache removes the repeats and what a polite pause between requests costs in run time.',
		de: 'Ein Crawl, der 33 Wikipedia-Seiten braucht, sendet 97 Anfragen. Sieh, wie ein Cache die Wiederholungen entfernt und was eine höfliche Pause zwischen den Anfragen an Laufzeit kostet.'
	},
	related: ['extract-web/http-requests', 'pipelines/batch-vs-streaming']
} satisfies ModuleMetaInput;
