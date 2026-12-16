import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: {
		en: 'ETL or ELT: where the transform happens',
		de: 'ETL oder ELT: wo die Transformation passiert'
	},
	summary: {
		en: 'Transform before you load, or load the raw rows and transform inside the database? Fix a wrong label list both ways and count the requests each fix costs.',
		de: 'Vor dem Laden transformieren, oder die Rohzeilen laden und in der Datenbank transformieren? Behebe eine falsche Label-Liste auf beiden Wegen und zähle die Requests, die jede Korrektur kostet.'
	},
	related: ['extract-web/infobox-labels', 'extract-sources/api-vs-scraping']
} satisfies ModuleMetaInput;
