import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 50,
	title: {
		en: 'Row by row or in bulk',
		de: 'Zeile für Zeile oder im Block'
	},
	summary: {
		en: 'The same 128 rows as 128 statements or as 4. Count the round trips to the database, then see what one bad row does to the batch it travels in.',
		de: 'Dieselben 128 Zeilen als 128 Statements oder als 4. Zähle die Round Trips zur Datenbank und sieh dann, was eine schlechte Zeile mit dem Block macht, in dem sie steckt.'
	},
	related: ['load/transactions', 'extract-web/text-pitfalls']
} satisfies ModuleMetaInput;
