import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 60,
	title: {
		en: 'Getting the text out: the 62001 bug',
		de: 'Text herausholen: der 62001-Fehler'
	},
	summary: {
		en: 'Read the Patriots’ Super Bowl count with the obvious code and you get 62001. Two text pieces from the HTML were glued together. See where, and choose the separator on purpose.',
		de: 'Lies die Zahl der Super-Bowl-Siege der Patriots mit dem naheliegenden Code und du bekommst 62001. Zwei Textstücke aus dem HTML wurden zusammengeklebt. Sieh, wo, und wähle das Trennzeichen mit Absicht.'
	},
	related: ['extract-web/infobox-labels', 'extract-sources/csv-encodings']
} satisfies ModuleMetaInput;
