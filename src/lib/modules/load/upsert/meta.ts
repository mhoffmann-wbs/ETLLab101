import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: {
		en: 'Upsert: insert or update',
		de: 'Upsert: einfügen oder aktualisieren'
	},
	summary: {
		en: 'The row is already there. Try insert, ignore, update and replace on one team and see which values survive, which id it gets and when the database stops you.',
		de: 'Die Zeile gibt es schon. Probiere Insert, Ignore, Update und Replace an einem Team aus und sieh, welche Werte bleiben, welche ID es bekommt und wann die Datenbank dich stoppt.'
	},
	related: ['pipelines/idempotency', 'shaping/keys']
} satisfies ModuleMetaInput;
