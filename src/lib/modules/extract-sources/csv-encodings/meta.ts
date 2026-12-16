import type { ModuleMetaInput } from '#lib/modules/registry.ts';

export default {
	order: 40,
	title: {
		en: 'CSV files and encodings',
		de: 'CSV-Dateien und Kodierungen'
	},
	summary: {
		en: 'A CSV file is bytes, not text. Save the 32 teams in one encoding, read them in another, and see why exactly one row turns into mojibake while the other 31 look fine.',
		de: 'Eine CSV-Datei besteht aus Bytes, nicht aus Text. Speichere die 32 Teams in einer Kodierung, lies sie in einer anderen und sieh, warum genau eine Zeile zu Mojibake wird, während die anderen 31 gut aussehen.'
	},
	related: ['extract-web/text-pitfalls', 'extract-sources/json-flatten']
} satisfies ModuleMetaInput;
