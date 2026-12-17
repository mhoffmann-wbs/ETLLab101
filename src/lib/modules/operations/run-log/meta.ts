import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 20,
	title: {
		en: 'Run logs and alerts',
		de: 'Lauf-Logs und Alarme'
	},
	summary: {
		en: 'Log a few numbers about every run, about the run itself and about the data it loaded, and write alerts on that log. Four weeks, four incidents: which alert notices which one?',
		de: 'Halte zu jedem Lauf ein paar Zahlen fest, über den Lauf selbst und über die geladenen Daten, und schreibe Alarme auf dieses Log. Vier Wochen, vier Vorfälle: Welcher Alarm bemerkt welchen?'
	},
	related: ['quality/rules', 'quality/reconciliation']
} satisfies ModuleMetaInput;
