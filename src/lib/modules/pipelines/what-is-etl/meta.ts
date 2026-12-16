import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: {
		en: 'What ETL is: one team’s journey',
		de: 'Was ETL ist: die Reise eines Teams'
	},
	summary: {
		en: 'ETL is three steps you run again and again: extract, transform, load. Follow the New England Patriots from two Wikipedia pages to four rows of SQL and see what each step takes in and hands on.',
		de: 'ETL sind drei Schritte, die du immer wieder ausführst: extract, transform, load. Begleite die New England Patriots von zwei Wikipedia-Seiten bis zu vier SQL-Zeilen und sieh, was jeder Schritt bekommt und weitergibt.'
	}
} satisfies ModuleMetaInput;
