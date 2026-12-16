import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: {
		en: 'Finding the table: selectors that survive change',
		de: 'Die Tabelle finden: Selektoren, die Änderungen überstehen'
	},
	summary: {
		en: 'Before you can read the teams table, you have to find it. Try three ways to find it on five snapshots of the page, and see which one still works after years of edits.',
		de: 'Bevor du die Teams-Tabelle lesen kannst, musst du sie finden. Probiere drei Wege, sie auf fünf Snapshots der Seite zu finden, und sieh, welcher nach Jahren voller Änderungen noch funktioniert.'
	}
} satisfies ModuleMetaInput;
