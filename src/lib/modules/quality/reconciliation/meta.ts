import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 40,
	title: {
		en: 'Reconciliation: count what arrived',
		de: 'Abgleich: zählen, was angekommen ist'
	},
	summary: {
		en: 'Every batch has 32 valid rows, and still the target ends up with 35 teams. Run three pipelines over five days, compare counts and keys with the source after each day, and find the rows that should not be there.',
		de: 'Jeder Batch hat 32 gültige Zeilen, und trotzdem stehen am Ende 35 Teams im Ziel. Lass drei Pipelines über fünf Tage laufen, vergleiche nach jedem Tag Zahlen und Schlüssel mit der Quelle und finde die Zeilen, die nicht da sein sollten.'
	},
	related: ['cleaning/renames', 'shaping/keys']
} satisfies ModuleMetaInput;
