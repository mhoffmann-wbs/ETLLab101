import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 40,
	title: {
		en: 'Run it again: idempotent pipelines',
		de: 'Noch einmal ausführen: idempotente Pipelines'
	},
	summary: {
		en: 'Pipelines run again and again: every day, after a crash, by accident twice. Run a pipeline that fills four tables from 33 Wikipedia pages several times on the same day and see which load strategies leave the tables as they were.',
		de: 'Pipelines laufen immer wieder: jeden Tag, nach einem Absturz, versehentlich doppelt. Lass eine Pipeline, die vier Tabellen aus 33 Wikipedia-Seiten füllt, mehrmals am selben Tag laufen und sieh, welche Ladestrategien die Tabellen unverändert lassen.'
	},
	related: ['pipelines/what-is-etl', 'extract-web/http-requests']
} satisfies ModuleMetaInput;
