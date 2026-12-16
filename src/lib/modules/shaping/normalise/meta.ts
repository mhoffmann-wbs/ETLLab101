import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: {
		en: 'One wide table or four small ones',
		de: 'Eine breite Tabelle oder vier kleine'
	},
	summary: {
		en: 'Stored as one wide table, every run repeats what the run before already said. Split by what changes how often, each fact lives in one place and history is kept only where something changed.',
		de: 'In einer breiten Tabelle wiederholt jeder Lauf, was der Lauf davor schon gesagt hat. Nach der Änderungshäufigkeit aufgeteilt, steht jede Tatsache an einer Stelle, und Geschichte gibt es nur dort, wo sich etwas geändert hat.'
	},
	related: ['shaping/keys', 'pipelines/idempotency']
} satisfies ModuleMetaInput;
