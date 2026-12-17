import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: {
		en: 'Warn, quarantine or stop',
		de: 'Warnen, Quarantäne oder stoppen'
	},
	summary: {
		en: 'Ten championship counts like 62001 fail the range check. Load them anyway, hold them in a dead-letter list or stop the run, and see what the target holds: wrong, incomplete, out of date or nothing new.',
		de: 'Zehn Meisterschaftszahlen wie 62001 fallen durch die Bereichsprüfung. Lade sie trotzdem, halte sie in einer Dead-Letter-Liste fest oder stoppe den Lauf, und sieh, was im Ziel steht: falsch, unvollständig, veraltet oder nichts Neues.'
	},
	related: ['quality/rules', 'pipelines/idempotency']
} satisfies ModuleMetaInput;
