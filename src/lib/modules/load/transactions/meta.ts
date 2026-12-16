import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 40,
	title: {
		en: 'All or nothing: transactions',
		de: 'Ganz oder gar nicht: Transaktionen'
	},
	summary: {
		en: 'The connection drops half-way through a load of 124 statements. Without a transaction the tables end up half old, half new; with one they stay exactly as they were. Drop it at any statement and see.',
		de: 'Mitten in einem Load mit 124 Statements bricht die Verbindung ab. Ohne Transaktion sind die Tabellen halb alt, halb neu; mit Transaktion bleiben sie genau, wie sie waren. Lass sie an beliebiger Stelle abbrechen und sieh nach.'
	},
	related: ['pipelines/idempotency', 'load/upsert']
} satisfies ModuleMetaInput;
