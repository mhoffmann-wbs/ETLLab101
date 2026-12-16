import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 30,
	title: {
		en: 'Batch or streaming: when rows arrive',
		de: 'Batch oder Streaming: wann Zeilen ankommen'
	},
	summary: {
		en: 'Load everything once at the end, or each row the moment it arrives? Slide through the 32-page crawl and compare what two target tables show at every moment.',
		de: 'Alles einmal am Ende laden oder jede Zeile in dem Moment, in dem sie ankommt? Schiebe durch den Crawl der 32 Seiten und vergleiche, was zwei Zieltabellen in jedem Moment zeigen.'
	}
} satisfies ModuleMetaInput;
