import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: {
		en: 'Keeping history: valid from, valid to',
		de: 'Historie behalten: gültig von, gültig bis'
	},
	summary: {
		en: 'Load a row only when something changed and every row becomes a version. Pick a day and ask who the head coach was then.',
		de: 'Lade eine Zeile nur bei einer Änderung, dann ist jede Zeile eine Version. Wähle einen Tag und frage, wer damals Head Coach war.'
	},
	related: ['shaping/dedupe', 'pipelines/idempotency']
} satisfies ModuleMetaInput;
