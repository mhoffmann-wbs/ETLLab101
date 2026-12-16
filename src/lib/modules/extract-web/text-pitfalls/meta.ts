import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 60,
	title: {
		en: 'Getting the text out: the 62001 bug',
		de: 'Text herausholen: der 62001-Fehler'
	},
	summary: {
		en: 'The notebook first reported the Patriots with 62001 championships. Two text pieces from the HTML were glued together. See where, and choose the separator on purpose.',
		de: 'Das Notebook meldete die Patriots zuerst mit 62001 Meisterschaften. Zwei Textstücke aus dem HTML wurden zusammengeklebt. Sieh, wo, und wähle das Trennzeichen mit Absicht.'
	}
} satisfies ModuleMetaInput;
