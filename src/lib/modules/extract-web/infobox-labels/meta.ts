import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 50,
	title: {
		en: 'Infoboxes: from labels to fields',
		de: 'Infoboxen: von Labels zu Feldern'
	},
	summary: {
		en: 'An infobox is a list of label and value rows. Map the labels to fields, watch an old page return None because a label was renamed, and fix it with an alias list and a drift warning.',
		de: 'Eine Infobox ist eine Liste aus Label-Wert-Zeilen. Ordne die Labels Feldern zu, sieh, wie eine alte Seite None liefert, weil ein Label umbenannt wurde, und behebe es mit einer Alias-Liste und einer Drift-Warnung.'
	},
	related: ['extract-sources/api-vs-scraping', 'pipelines/etl-vs-elt', 'extract-web/text-pitfalls']
} satisfies ModuleMetaInput;
