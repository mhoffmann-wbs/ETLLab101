import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 40,
	title: {
		en: 'Names that change: one team, three rows',
		de: 'Namen, die sich ändern: ein Team, drei Zeilen'
	},
	summary: {
		en: 'Two franchises were renamed between the snapshots. Keyed by name, each new name becomes a new team and the old rows stay behind. Map old names to today’s name and the history stays in one row.',
		de: 'Zwei Franchises wurden zwischen den Snapshots umbenannt. Mit dem Namen als Schlüssel wird jeder neue Name ein neues Team, und die alten Zeilen bleiben zurück. Bilde alte Namen auf den heutigen ab, und die Geschichte bleibt in einer Zeile.'
	},
	related: ['cleaning/missing-values', 'pipelines/idempotency']
} satisfies ModuleMetaInput;
