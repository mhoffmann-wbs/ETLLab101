import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: {
		en: 'Footnote markers in text: [ 8 ] is not [8]',
		de: 'Fußnotenmarker im Text: [ 8 ] ist nicht [8]'
	},
	summary: {
		en: 'The owner cells of 18 teams carry footnote markers. The regex you write from what you see in the browser finds none of them. Find out why, and why a clean-looking result can still hold a trailing space.',
		de: 'Die Owner-Zellen von 18 Teams enthalten Fußnotenmarker. Der Regex, den du nach dem Browserbild schreibst, findet keinen davon. Finde heraus, warum, und warum ein sauber aussehendes Ergebnis trotzdem ein Leerzeichen am Ende haben kann.'
	},
	related: ['extract-web/text-pitfalls', 'cleaning/type-coercion']
} satisfies ModuleMetaInput;
