import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 40,
	title: {
		en: 'Backfills: running a past day late',
		de: 'Backfills: einen vergangenen Tag nachholen'
	},
	summary: {
		en: 'The run of one day failed. Skip it, run it late, run it late and then the last day again, or rebuild everything: what each plan leaves in the tables, and why a late run can overwrite newer data with older.',
		de: 'Der Lauf eines Tages schlug fehl. Auslassen, nachholen, nachholen und dann den letzten Tag wiederholen oder alles neu aufbauen: Was jeder Plan in den Tabellen hinterlässt, und warum ein nachgeholter Lauf neuere Daten mit älteren überschreiben kann.'
	},
	related: ['load/history', 'operations/dags', 'pipelines/idempotency']
} satisfies ModuleMetaInput;
