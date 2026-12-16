import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 40,
	title: {
		en: 'What counts as a duplicate',
		de: 'Was ein Duplikat ist'
	},
	summary: {
		en: 'Run the same pipeline again and rows pile up. Pick which columns make two rows the same and watch what drop_duplicates keeps.',
		de: 'Lässt du dieselbe Pipeline noch einmal laufen, häufen sich Zeilen. Wähle, welche Spalten zwei Zeilen gleich machen, und sieh, was drop_duplicates behält.'
	},
	related: ['pipelines/idempotency', 'shaping/normalise']
} satisfies ModuleMetaInput;
