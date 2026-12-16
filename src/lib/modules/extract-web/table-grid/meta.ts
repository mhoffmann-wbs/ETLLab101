import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 40,
	title: {
		en: 'Table grids: rowspan and colspan',
		de: 'Tabellenraster: rowspan und colspan'
	},
	summary: {
		en: 'One cell in the HTML can cover several rows on the screen. Rebuild the grid the browser draws, cell by cell, so every team lands next to its conference and division.',
		de: 'Eine Zelle im HTML kann auf dem Bildschirm mehrere Zeilen bedecken. Baue das Raster, das der Browser zeichnet, Zelle für Zelle nach, damit jedes Team neben seiner Conference und Division landet.'
	},
	related: ['extract-web/html-selectors', 'extract-web/text-pitfalls']
} satisfies ModuleMetaInput;
