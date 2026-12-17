import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 50,
	title: {
		en: 'Testing a pipeline',
		de: 'Eine Pipeline testen'
	},
	summary: {
		en: 'Unit tests on small pieces of HTML, golden tests on saved pages, data tests on the run in production. Six real bugs: which kind of test catches which one, and what none of them can see.',
		de: 'Unit-Tests auf kleinen HTML-Stücken, Golden-Tests auf gespeicherten Seiten, Datentests auf dem Lauf in Produktion. Sechs echte Fehler: Welche Art Test fängt welchen, und was keine von ihnen sehen kann.'
	},
	related: ['quality/rules', 'quality/schema-drift', 'operations/backfill']
} satisfies ModuleMetaInput;
