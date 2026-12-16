import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: {
		en: 'Type coercion: text to a number',
		de: 'Typumwandlung: aus Text eine Zahl machen'
	},
	summary: {
		en: 'Five pandas calls turn the “Founded” text into a year. One fails loudly, one silently empties the column, one returns the day of the month. See what each really does.',
		de: 'Fünf pandas-Aufrufe machen aus dem Text „Founded“ ein Jahr. Einer scheitert laut, einer leert die Spalte still, einer liefert den Tag des Monats. Sieh, was jeder wirklich tut.'
	},
	related: ['cleaning/footnotes', 'cleaning/missing-values']
} satisfies ModuleMetaInput;
