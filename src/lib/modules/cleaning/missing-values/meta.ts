import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: {
		en: 'Missing is not the same as none',
		de: 'Fehlt ist nicht dasselbe wie keine'
	},
	summary: {
		en: 'A count the page does not show can mean zero or unknown. Pick the default for each case and watch the totals, the average and the Patriots change.',
		de: 'Eine Zahl, die die Seite nicht zeigt, kann null oder unbekannt heißen. Wähle den Standardwert und sieh, wie sich Summe, Durchschnitt und die Patriots verändern.'
	},
	related: ['cleaning/type-coercion', 'extract-web/text-pitfalls']
} satisfies ModuleMetaInput;
