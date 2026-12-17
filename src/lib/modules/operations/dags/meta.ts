import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: {
		en: 'Tasks and dependencies: the pipeline as a DAG',
		de: 'Aufgaben und Abhängigkeiten: die Pipeline als DAG'
	},
	summary: {
		en: 'A scheduler sees the pipeline as ten tasks, each waiting for the ones it needs. Make tasks fail, see what is skipped, and compare rerunning everything with rerunning only what did not succeed.',
		de: 'Ein Scheduler sieht die Pipeline als zehn Aufgaben, von denen jede auf die wartet, die sie braucht. Lass Aufgaben fehlschlagen, sieh, was übersprungen wird, und vergleiche, alles zu wiederholen oder nur das, was nicht gelang.'
	},
	related: ['load/load-order', 'pipelines/idempotency']
} satisfies ModuleMetaInput;
