import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: {
		en: 'Merges that lose rows',
		de: 'Merges, die Zeilen verlieren'
	},
	summary: {
		en: 'Join the page table to the loaded teams. Ten names carry footnote marks, so the default merge drops ten teams and says nothing.',
		de: 'Verbinde die Seitentabelle mit den geladenen Teams. Zehn Namen tragen Fußnotenzeichen, also verliert der Standard-Merge zehn Teams und sagt nichts.'
	},
	related: ['cleaning/footnotes', 'shaping/dedupe']
} satisfies ModuleMetaInput;
