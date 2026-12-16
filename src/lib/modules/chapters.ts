import type { Localized } from '#lib/i18n/langs.ts';

export interface Chapter {
	id: string;
	number: number;
	title: Localized;
	summary: Localized;
}

/** Chapter order here is the order in navigation and on the start page. */
export const chapters: Chapter[] = [
	{
		id: 'pipelines',
		number: 0,
		title: { en: 'Pipelines 101', de: 'Pipelines 101' },
		summary: {
			en: 'What ETL is: extract, transform and load as three steps you can run again and again.',
			de: 'Was ETL ist: Extrahieren, Transformieren und Laden als drei Schritte, die du immer wieder ausführen kannst.'
		}
	},
	{
		id: 'extract-web',
		number: 1,
		title: { en: 'Extract: the web', de: 'Extrahieren: das Web' },
		summary: {
			en: 'Fetch pages politely, find tables and infoboxes in the HTML and read their text without losing anything.',
			de: 'Seiten höflich abrufen, Tabellen und Infoboxen im HTML finden und ihren Text lesen, ohne etwas zu verlieren.'
		}
	},
	{
		id: 'extract-sources',
		number: 2,
		title: { en: 'Extract: other sources', de: 'Extrahieren: andere Quellen' },
		summary: {
			en: 'APIs and JSON, pages of results, CSV files and their encodings.',
			de: 'APIs und JSON, Ergebnisse über mehrere Seiten, CSV-Dateien und ihre Kodierungen.'
		}
	},
	{
		id: 'cleaning',
		number: 3,
		title: { en: 'Transform: cleaning', de: 'Transformieren: bereinigen' },
		summary: {
			en: 'Strip footnotes, turn text into numbers and dates, handle missing values and names that change.',
			de: 'Fußnoten entfernen, Text in Zahlen und Datumswerte verwandeln, fehlende Werte und wechselnde Namen behandeln.'
		}
	},
	{
		id: 'shaping',
		number: 4,
		title: { en: 'Transform: shaping', de: 'Transformieren: umformen' },
		summary: {
			en: 'Split one wide table into related tables, choose keys, merge without losing rows, remove duplicates.',
			de: 'Eine breite Tabelle in verbundene Tabellen aufteilen, Schlüssel wählen, ohne Zeilenverlust zusammenführen, Duplikate entfernen.'
		}
	},
	{
		id: 'load',
		number: 5,
		title: { en: 'Load', de: 'Laden' },
		summary: {
			en: 'Replace, append or upsert, keep history, load in the right order and all or nothing.',
			de: 'Ersetzen, anhängen oder upserten, Historie behalten, in der richtigen Reihenfolge und ganz oder gar nicht laden.'
		}
	},
	{
		id: 'quality',
		number: 6,
		title: { en: 'Data quality', de: 'Datenqualität' },
		summary: {
			en: 'Check data before it lands, notice when a source changes shape, and set bad rows aside.',
			de: 'Daten prüfen, bevor sie ankommen, merken, wenn eine Quelle ihre Form ändert, und fehlerhafte Zeilen beiseitelegen.'
		}
	},
	{
		id: 'operations',
		number: 7,
		title: { en: 'Running pipelines', de: 'Pipelines betreiben' },
		summary: {
			en: 'Load only what changed, retry what failed, log every run, schedule steps that depend on each other.',
			de: 'Nur Geändertes laden, Fehlgeschlagenes wiederholen, jeden Lauf protokollieren, abhängige Schritte planen.'
		}
	}
];
