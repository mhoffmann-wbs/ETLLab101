import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: {
		en: 'Polite scraping: delays, caching and rules',
		de: 'Höflich scrapen: Pausen, Cache und Regeln'
	},
	summary: {
		en: 'The notebook needs 33 pages but would send 97 requests. See how a cache removes the repeats and what a polite pause between requests costs in run time.',
		de: 'Das Notebook braucht 33 Seiten, würde aber 97 Anfragen senden. Sieh, wie ein Cache die Wiederholungen entfernt und was eine höfliche Pause zwischen den Anfragen an Laufzeit kostet.'
	}
} satisfies ModuleMetaInput;
