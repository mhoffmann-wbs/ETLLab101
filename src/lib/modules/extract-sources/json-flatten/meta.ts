import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: {
		en: 'JSON: flattening nested data',
		de: 'JSON: verschachtelte Daten flach machen'
	},
	summary: {
		en: 'An API answers in nested JSON, a table wants rows and columns. Choose what one row is and which parent fields to repeat, and see when you get a flat table and when a list stays stuck in one cell.',
		de: 'Eine API antwortet in verschachteltem JSON, eine Tabelle will Zeilen und Spalten. Wähle, was eine Zeile ist und welche Felder des Elternobjekts sich wiederholen, und sieh, wann eine flache Tabelle entsteht und wann eine Liste in einer Zelle stecken bleibt.'
	},
	related: ['extract-sources/api-vs-scraping', 'extract-sources/pagination']
} satisfies ModuleMetaInput;
