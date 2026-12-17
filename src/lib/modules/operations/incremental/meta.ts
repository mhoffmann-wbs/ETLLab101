import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 10,
	title: {
		en: 'Incremental loads: only what changed',
		de: 'Inkrementelle Loads: nur, was sich geändert hat'
	},
	summary: {
		en: 'A run that reloads everything writes 128 rows. A watermark on page revisions and a hash of each row find what changed in two different ways. Compare what each one downloads and writes between the snapshot days.',
		de: 'Ein Lauf, der alles neu lädt, schreibt 128 Zeilen. Ein Watermark auf Seitenrevisionen und ein Hash jeder Zeile finden auf zwei Arten, was sich geändert hat. Vergleiche, was jeder zwischen den Snapshot-Tagen herunterlädt und schreibt.'
	},
	related: ['pipelines/idempotency', 'load/history']
} satisfies ModuleMetaInput;
