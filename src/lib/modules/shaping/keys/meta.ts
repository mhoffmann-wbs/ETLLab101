import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: {
		en: 'Keys: what identifies a team',
		de: 'Schlüssel: woran man ein Team erkennt'
	},
	summary: {
		en: 'A natural key comes from the source and is only as stable as the source keeps it. A surrogate key comes from the database and is only as stable as the load keeps it. Compare both over five days.',
		de: 'Ein natürlicher Schlüssel kommt aus der Quelle und ist nur so stabil, wie die Quelle ihn hält. Ein Ersatzschlüssel kommt aus der Datenbank und ist nur so stabil, wie das Laden ihn hält. Vergleiche beide über fünf Tage.'
	},
	related: ['cleaning/renames', 'shaping/merges']
} satisfies ModuleMetaInput;
