import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: {
		en: 'Load order: parents first',
		de: 'Ladereihenfolge: Eltern zuerst'
	},
	summary: {
		en: 'Foreign keys make the order matter. Load the four tables in any order, see what fails and what is lost without an error, and how a child row finds its team_id.',
		de: 'Fremdschlüssel machen die Reihenfolge wichtig. Lade die vier Tabellen in beliebiger Reihenfolge, sieh, was fehlschlägt und was ohne Fehler verloren geht, und wie eine Kindzeile ihre team_id findet.'
	},
	related: ['shaping/normalise', 'shaping/keys']
} satisfies ModuleMetaInput;
