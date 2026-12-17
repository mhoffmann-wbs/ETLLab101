import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: {
		en: 'Validation rules: checks before the load',
		de: 'Validierungsregeln: Prüfungen vor dem Load'
	},
	summary: {
		en: 'Five real extract bugs, none of which crashes the run. Run five checks on the rows each one would load and see which check catches which bug, and which bug only one of them sees.',
		de: 'Fünf echte Extraktionsfehler, von denen keiner den Lauf abstürzen lässt. Lass fünf Prüfungen auf die Zeilen laufen, die jeder laden würde, und sieh, welche Prüfung welchen Fehler findet und welchen Fehler nur eine von ihnen sieht.'
	},
	related: ['cleaning/missing-values', 'extract-web/text-pitfalls']
} satisfies ModuleMetaInput;
