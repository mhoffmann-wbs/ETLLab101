// Scenarios for the Explorer: a pipeline config, the World it runs in, the piece to look at first and
// what to notice. Every claim in `notice` is checked on both SQL engines in presets.test.ts.

import { cloneConfig, LABELS_TODAY, NOTEBOOK, ROBUST } from '#lib/etl/config.ts';
import type { WorldEvent } from '#lib/etl/sources/world.ts';
import type { PipelineConfig } from '#lib/etl/types.ts';
import type { Lang } from '#lib/i18n/langs.ts';
import type { NodeId } from './layout.ts';

/** The snapshot days, in order (presets.test.ts checks them against static/snapshots/index.json). */
export const DAYS = ['2019-09-01', '2020-09-15', '2022-09-01', '2024-09-01', '2026-12-01'] as const;

/** The stage where a preset's lesson sits: the picker groups the presets by it. */
export type PresetGroup = 'fetch' | 'extract' | 'load' | 'reference';
export const presetGroups: PresetGroup[] = ['fetch', 'extract', 'load', 'reference'];

export interface Preset {
	id: string;
	group: PresetGroup;
	config: PipelineConfig;
	events: WorldEvent[];
	/** The node the inspector opens on. */
	focus: NodeId;
	title: Record<Lang, string>;
	notice: Record<Lang, string>;
	tryThis: Record<Lang, string>;
}

function variant(
	change: (c: PipelineConfig) => void,
	base: PipelineConfig = NOTEBOOK
): PipelineConfig {
	const config = cloneConfig(base);
	change(config);
	return config;
}

/**
 * The reference: ROBUST, with a championship category that has no row counted as 0 (the
 * notebook's reading) instead of NULL, so no row is quarantined for it. It loads every day; the
 * scoreboard measures every pipeline against what it loads.
 */
export const REFERENCE: PipelineConfig = variant((c) => (c.extract.missingAsZero = true), ROBUST);

/** The reference with one thing changed: one lesson per preset. */
const robust = (change: (c: PipelineConfig) => void) => variant(change, REFERENCE);

/** Where the partial-failure preset's connection drops on the last day (of 130 load statements). */
export const DROP_AFTER = 82;

/** The busy server of "Too many requests": a 429 on the first attempt for the four pages with "New_". */
export const BUSY_429: WorldEvent[] = [
	{ kind: 'status', day: DAYS[4], match: 'New_', status: 429, failures: 1 }
];

/** "The hang": the first request for the Bears page on 2022-09-01 never gets an answer. */
export const HANG: WorldEvent[] = [
	{ kind: 'timeout', day: DAYS[2], match: 'Chicago_Bears', failures: 1 }
];

export const PRESETS: Preset[] = [
	{
		id: 'today',
		group: 'extract',
		config: cloneConfig(NOTEBOOK),
		events: [],
		focus: 'extract',
		title: { en: 'Built for today’s page', de: 'Für die heutige Seite gebaut' },
		notice: {
			en: 'The extractor finds the teams table by its caption, and only the page of 2026 has that caption. On the four earlier days Extract stops at “teams table not found”, nothing reaches the tables, and no step crashes: the run just ends with empty tables.',
			de: 'Der Extraktor findet die Teamtabelle über ihre Beschriftung, und nur die Seite von 2026 hat diese Beschriftung. An den vier Tagen davor bleibt Extract bei „Teamtabelle nicht gefunden“ stehen, nichts kommt in den Tabellen an, und kein Schritt stürzt ab: Der Lauf endet einfach mit leeren Tabellen.'
		},
		tryThis: {
			en: 'Open Extract and find the table by its header names instead. Run all days again: every day now loads rows, and new problems show up in Validate.',
			de: 'Öffne Extract und finde die Tabelle stattdessen über die Spaltennamen. Lass alle Tage noch einmal laufen: Jetzt lädt jeder Tag Zeilen, und in Validate tauchen neue Probleme auf.'
		}
	},
	{
		id: 'wall-403',
		group: 'fetch',
		config: variant((c) => (c.http.userAgent = false)),
		events: [],
		focus: 'fetch',
		title: { en: 'The 403 wall', de: 'Die 403-Wand' },
		notice: {
			en: 'Without a User-Agent, Wikipedia answers 403 Forbidden. The very first request fails, so the pipeline never learns which team pages exist: one request per day, and all four tables stay empty on every day.',
			de: 'Ohne User-Agent antwortet Wikipedia mit 403 Forbidden. Schon die erste Anfrage scheitert, also erfährt die Pipeline nie, welche Teamseiten es gibt: eine Anfrage pro Tag, und alle vier Tabellen bleiben an jedem Tag leer.'
		},
		tryThis: {
			en: 'Open Fetch and raise the retries first: the count stays at one request, because a 403 is never retried. Then switch the User-Agent on and run all days again.',
			de: 'Öffne Fetch und erhöhe zuerst die Wiederholungen: Es bleibt bei einer Anfrage, denn ein 403 wird nie wiederholt. Schalte dann den User-Agent ein und lass alle Tage noch einmal laufen.'
		}
	},
	{
		id: 'busy-429',
		group: 'fetch',
		config: robust((c) => (c.http.retries = 0)),
		events: BUSY_429,
		focus: 'fetch',
		title: { en: 'Too many requests', de: 'Zu viele Anfragen' },
		notice: {
			en: 'On 2026-12-01 the server is busy (synthetic): the first request for four team pages (the Patriots, Jets, Giants and Saints) gets 429 Too Many Requests, which means “slow down and try again”. This pipeline never retries, so the four pages count as failed, and their teams are extracted with every field empty. Validate only warns, and the upsert writes NULL over the values of 2024: the four teams lose their colors and website, and personnel gets a row without owner or head coach for each. Only championships keeps its numbers, because the range rule quarantines a missing count.',
			de: 'Am 2026-12-01 ist der Server überlastet (synthetisch): Die erste Anfrage für vier Teamseiten (Patriots, Jets, Giants und Saints) bekommt 429 Too Many Requests, also „mach langsamer und versuch es noch einmal“. Diese Pipeline wiederholt nie, also gelten die vier Seiten als gescheitert, und ihre Teams werden mit lauter leeren Feldern extrahiert. Validate warnt nur, und der Upsert schreibt NULL über die Werte von 2024: Die vier Teams verlieren Farben und Website, und personnel bekommt für jedes eine Zeile ohne Eigentümer und Head Coach. Nur championships behält seine Zahlen, weil die Bereichsregel eine fehlende Zahl in Quarantäne schickt.'
		},
		tryThis: {
			en: 'Open Fetch and allow one retry. Run all days again: each of the four pages comes through on the second attempt (37 requests instead of 33), and the tables keep every value.',
			de: 'Öffne Fetch und erlaube eine Wiederholung. Lass alle Tage noch einmal laufen: Jede der vier Seiten kommt beim zweiten Versuch durch (37 Anfragen statt 33), und die Tabellen behalten jeden Wert.'
		}
	},
	{
		id: 'hang',
		group: 'fetch',
		config: robust((c) => (c.http.timeoutMs = null)),
		events: HANG,
		focus: 'fetch',
		title: { en: 'The hang', de: 'Der Hänger' },
		notice: {
			en: 'On 2022-09-01 the server never answers the first request for the Chicago Bears page (synthetic). This pipeline has no timeout, so it waits: after 22 requests the run sits for 10 minutes and then gives up. Nothing after Fetch runs, and the tables stay as they were on 2020-09-15. The next runs load normally again, but the people who were only there in 2022 never reach personnel: 103 rows at the end instead of 121.',
			de: 'Am 2022-09-01 beantwortet der Server die erste Anfrage für die Seite der Chicago Bears nie (synthetisch). Diese Pipeline hat keinen Timeout, also wartet sie: Nach 22 Anfragen hängt der Lauf 10 Minuten und gibt dann auf. Nach Fetch läuft nichts mehr, und die Tabellen bleiben auf dem Stand vom 2020-09-15. Die nächsten Läufe laden wieder normal, aber die Leute, die nur 2022 da waren, kommen nie in personnel an: am Ende 103 Zeilen statt 121.'
		},
		tryThis: {
			en: 'Open Fetch and set a timeout of 15 s. Run all days again: the Bears page times out once and comes through on the retry. The day costs about 16 s more, and personnel ends with 121 rows.',
			de: 'Öffne Fetch und setz einen Timeout von 15 s. Lass alle Tage noch einmal laufen: Die Seite der Bears läuft einmal in den Timeout und kommt bei der Wiederholung durch. Der Tag dauert etwa 16 s länger, und personnel endet mit 121 Zeilen.'
		}
	},
	{
		id: 'columns-by-position',
		group: 'extract',
		config: robust((c) => (c.extract.columnMap = 'position')),
		events: [],
		focus: 'fetch',
		title: { en: 'Columns by position', de: 'Spalten nach Position' },
		notice: {
			en: 'This pipeline finds the teams table by its header names, but reads the team from the third column. Until 2022 the table has no Conference column, so the third column holds the city: the pipeline asks for pages like Orchard_Park,_New_York, 34 of them on 2019-09-01. Here each one comes back 404 Not Found, because this world only holds the saved team pages; the live site would send the town’s page, with no team in it. Either way every field is empty, Validate counts 34 teams instead of 32 and stops the load, and the tables stay empty until 2024.',
			de: 'Diese Pipeline findet die Teamtabelle über die Spaltennamen, liest das Team aber aus der dritten Spalte. Bis 2022 hat die Tabelle keine Spalte Conference, also steht in der dritten Spalte die Stadt: Die Pipeline fragt nach Seiten wie Orchard_Park,_New_York, am 2019-09-01 nach 34 davon. Hier kommt jede mit 404 Not Found zurück, weil diese Welt nur die gespeicherten Teamseiten kennt; die echte Seite würde die Seite des Orts schicken, in der kein Team steht. So oder so ist jedes Feld leer, Validate zählt 34 Teams statt 32 und stoppt das Laden, und die Tabellen bleiben bis 2024 leer.'
		},
		tryThis: {
			en: 'Open Extract and read the columns by their header names. Run all days again: every day asks for the 32 team pages and loads 32 teams.',
			de: 'Öffne Extract und lies die Spalten über ihre Namen. Lass alle Tage noch einmal laufen: Jeder Tag fragt nach den 32 Teamseiten und lädt 32 Teams.'
		}
	},
	{
		id: 'glued-62001',
		group: 'extract',
		config: variant((c) => (c.extract.textMode = 'glued')),
		events: [],
		focus: 'validate',
		title: { en: '62001 championships', de: '62001 Meisterschaften' },
		notice: {
			en: 'The championship cells are read as glued text, so “6 (2001, …)” becomes 62001. On 2026-12-01 the range rule catches 10 teams, but it is set to warn: the load goes ahead and the Patriots have 62001 league championships in the table.',
			de: 'Die Meisterschaftszellen werden als zusammengeklebter Text gelesen, also wird aus „6 (2001, …)“ die Zahl 62001. Am 2026-12-01 schlägt die Bereichsregel bei 10 Teams an, steht aber auf Warnen: Das Laden läuft weiter, und die Patriots haben 62001 Meisterschaften in der Tabelle.'
		},
		tryThis: {
			en: 'In Validate, set the championship range rule to quarantine: those 10 rows stay out of championships (22 instead of 32). Then fix the cause in Extract with spaced text.',
			de: 'Stell in Validate die Regel für den Meisterschaftsbereich auf Quarantäne: Diese 10 Zeilen bleiben aus championships draußen (22 statt 32). Behebe dann in Extract die Ursache mit Text mit Leerzeichen.'
		}
	},
	{
		id: 'markup-drift',
		group: 'extract',
		config: robust((c) => (c.extract.infoboxFinder = 'class')),
		events: [],
		focus: 'extract',
		title: { en: 'Markup drift', de: 'Markup-Drift' },
		notice: {
			en: 'This pipeline finds the teams table by its header names, so every day loads 32 teams. It finds each team’s infobox by the CSS class infobox-header, which the pages of 2019 and 2020 don’t use yet. On those two days Extract finds no infobox for any team: every stadium, owner and head coach is NULL, and championships stays empty. Validate warns about 32 missing head coaches, and the rows are loaded anyway.',
			de: 'Diese Pipeline findet die Teamtabelle über die Spaltennamen, also lädt jeder Tag 32 Teams. Die Infobox jedes Teams findet sie über die CSS-Klasse infobox-header, die die Seiten von 2019 und 2020 noch nicht verwenden. An diesen beiden Tagen findet Extract für kein Team eine Infobox: Jedes Stadion, jeder Eigentümer und jeder Head Coach ist NULL, und championships bleibt leer. Validate warnt vor 32 fehlenden Head Coaches, und die Zeilen werden trotzdem geladen.'
		},
		tryThis: {
			en: 'Open Extract and find the infobox by its text instead of its class. Run all days again: 2019 and 2020 now have owners, coaches and championships.',
			de: 'Öffne Extract und finde die Infobox über ihren Text statt über ihre Klasse. Lass alle Tage noch einmal laufen: 2019 und 2020 haben jetzt Eigentümer, Coaches und Meisterschaften.'
		}
	},
	{
		id: 'label-drift',
		group: 'extract',
		config: robust((c) => (c.extract.labels = structuredClone(LABELS_TODAY))),
		events: [],
		focus: 'extract',
		title: { en: 'Label drift', de: 'Label-Drift' },
		notice: {
			en: 'The extractor knows only the labels today’s pages use. Until 2024 the infobox said “Team colors” and “Owner(s)”, so colors and owner stay NULL for all 32 teams on the first four days. No step fails and no rule warns: Extract only lists the two labels as unknown. On 2026-12-01 every owner suddenly has a value, and personnel gets a new row for all 32 teams.',
			de: 'Der Extraktor kennt nur die Labels der heutigen Seiten. Bis 2024 stand in der Infobox „Team colors“ und „Owner(s)“, also bleiben colors und owner an den ersten vier Tagen für alle 32 Teams NULL. Kein Schritt scheitert und keine Regel warnt: Extract führt die beiden Labels nur als unbekannt auf. Am 2026-12-01 hat plötzlich jeder Eigentümer einen Wert, und personnel bekommt für alle 32 Teams eine neue Zeile.'
		},
		tryThis: {
			en: 'In Extract, accept every label used since 2019 instead of today’s only. Run all days: colors and owner are filled from the first day on.',
			de: 'Lass in Extract alle Labels seit 2019 zu statt nur die heutigen. Lass alle Tage laufen: colors und owner sind ab dem ersten Tag gefüllt.'
		}
	},
	{
		id: 'silent-zero',
		group: 'extract',
		config: robust((c) => {
			c.extract.championshipPattern = 'colon';
			c.extract.missingAsZero = true;
		}),
		events: [],
		focus: 'championships',
		title: { en: 'The silent zero', de: 'Die stille Null' },
		notice: {
			en: 'Until 2024 the infobox writes “League championships (6)”, and this extractor only reads “League championships: 6”. A count it cannot read becomes 0, so on the first four days all 32 teams have 0 league championships. Zero is a valid count: no rule warns, and the tables look fine.',
			de: 'Bis 2024 steht in der Infobox „League championships (6)“, und dieser Extraktor liest nur „League championships: 6“. Eine Zahl, die er nicht lesen kann, wird zu 0, also haben an den ersten vier Tagen alle 32 Teams 0 Meisterschaften. Null ist eine gültige Zahl: Keine Regel warnt, und die Tabellen sehen gut aus.'
		},
		tryThis: {
			en: 'In Extract, let a missing count stay NULL instead of 0: now the range rule catches every row, and quarantine keeps championships empty until 2026. Then accept the “(6)” form too.',
			de: 'Lass in Extract eine fehlende Zahl NULL bleiben statt 0: Jetzt fängt die Bereichsregel jede Zeile ab, und die Quarantäne hält championships bis 2026 leer. Lass dann auch die Form „(6)“ zu.'
		}
	},
	{
		id: 'rename',
		group: 'load',
		config: robust((c) => (c.load.keyBy = 'name')),
		events: [],
		focus: 'teams',
		title: { en: 'The rename', de: 'Die Umbenennung' },
		notice: {
			en: 'The load identifies a team by its name. When the Oakland Raiders become the Las Vegas Raiders (2020) and Washington changes its name twice (2020 and 2022), the load sees new teams: teams grows from 32 to 35 rows, and the three old names keep their last data forever.',
			de: 'Das Laden erkennt ein Team an seinem Namen. Wenn aus den Oakland Raiders die Las Vegas Raiders werden (2020) und Washington zweimal den Namen wechselt (2020 und 2022), sieht das Laden neue Teams: teams wächst von 32 auf 35 Zeilen, und die drei alten Namen behalten für immer ihre letzten Daten.'
		},
		tryThis: {
			en: 'In Load, identify teams by franchise: a rename updates the name of the row that is already there, and teams stays at 32. That works from a list of old names someone keeps by hand. Page id gives the same 32 rows without a list: Wikipedia keeps a page’s id when the page is renamed, and one API request more per day (34 instead of 33) asks for it.',
			de: 'Erkenne Teams in Load am Franchise: Eine Umbenennung ändert den Namen der Zeile, die schon da ist, und teams bleibt bei 32. Das funktioniert mit einer Liste alter Namen, die jemand von Hand pflegt. Die Page-ID ergibt dieselben 32 Zeilen ohne Liste: Wikipedia behält die ID einer Seite, wenn sie umbenannt wird, und eine Anfrage mehr an die API pro Tag (34 statt 33) fragt sie ab.'
		}
	},
	{
		id: 'coach-carousel',
		group: 'load',
		config: robust((c) => (c.load.personnel = 'latest')),
		events: [],
		focus: 'personnel',
		title: { en: 'Coach carousel', de: 'Trainerkarussell' },
		notice: {
			en: 'Personnel keeps only the latest row per team, so it always has 32 rows. On 2026-12-01 the Patriots’ head coach is Mike Vrabel, and nothing says that it was Bill Belichick until 2022 and Jerod Mayo in 2024: each run overwrote the history.',
			de: 'Personnel behält pro Team nur die neueste Zeile, hat also immer 32 Zeilen. Am 2026-12-01 ist Mike Vrabel Head Coach der Patriots, und nichts verrät, dass es bis 2022 Bill Belichick war und 2024 Jerod Mayo: Jeder Lauf hat die Geschichte überschrieben.'
		},
		tryThis: {
			en: 'In Load, write a personnel row only when something changed: 121 rows on the last day, three of them for the Patriots (Belichick, Mayo, Vrabel). A row on every run gives 160 rows, mostly repeats.',
			de: 'Schreib in Load nur dann eine Personnel-Zeile, wenn sich etwas geändert hat: 121 Zeilen am letzten Tag, drei davon für die Patriots (Belichick, Mayo, Vrabel). Eine Zeile bei jedem Lauf ergibt 160 Zeilen, meist Wiederholungen.'
		}
	},
	{
		id: 'run-twice',
		group: 'load',
		config: robust((c) => (c.load.strategy = 'append')),
		events: [],
		focus: 'load',
		title: { en: 'Run it twice', de: 'Zweimal laufen lassen' },
		notice: {
			en: 'The load only inserts. The first run fills the empty tables. From the second run on, the first insert hits a team name that is already there (it must be unique), and the transaction rolls the whole day back. Load fails every day, and the tables stay frozen at 2019-09-01: in 2026 the Patriots’ coach is still Bill Belichick.',
			de: 'Das Laden fügt nur ein. Der erste Lauf füllt die leeren Tabellen. Ab dem zweiten Lauf trifft das erste INSERT auf einen Teamnamen, den es schon gibt (er muss eindeutig sein), und die Transaktion rollt den ganzen Tag zurück. Load scheitert jeden Tag, und die Tabellen bleiben auf dem Stand vom 2019-09-01: 2026 ist Bill Belichick noch immer Coach der Patriots.'
		},
		tryThis: {
			en: 'In Load, switch to upsert: a team that is already there gets updated, so running again is safe. Replace works too, but every run deletes the rows and gives each team a new team_id (129 to 160 on the last day).',
			de: 'Stell Load auf Upsert: Ein Team, das schon da ist, wird aktualisiert, also schadet ein weiterer Lauf nicht. Replace geht auch, aber jeder Lauf löscht die Zeilen und gibt jedem Team eine neue team_id (129 bis 160 am letzten Tag).'
		}
	},
	{
		id: 'partial-failure',
		group: 'load',
		config: robust((c) => (c.load.transaction = false)),
		events: [{ kind: 'db-drop', day: DAYS[4], afterStatements: DROP_AFTER }],
		focus: 'load',
		title: { en: 'Partial failure', de: 'Halb geladen' },
		notice: {
			en: 'On 2026-12-01 the database connection drops after 82 of 130 statements, and the load runs without a transaction. Teams and conferences are written, personnel only for the 16 AFC teams, championships not at all: the tables now mix 2026 and 2024, and nothing in them shows where the line is.',
			de: 'Am 2026-12-01 bricht die Datenbankverbindung nach 82 von 130 Anweisungen ab, und das Laden läuft ohne Transaktion. Teams und Conferences sind geschrieben, personnel nur für die 16 AFC-Teams, championships gar nicht: Die Tabellen mischen jetzt 2026 und 2024, und nichts darin zeigt, wo die Grenze verläuft.'
		},
		tryThis: {
			en: 'In Load, wrap the load in a transaction: the drop rolls the whole day back, and every table still shows 2024 in one piece. The 2026 data is still missing, but a rerun can load all of it.',
			de: 'Pack das Laden in Load in eine Transaktion: Der Abbruch rollt den ganzen Tag zurück, und jede Tabelle zeigt weiterhin 2024 aus einem Guss. Die Daten von 2026 fehlen noch, aber ein neuer Lauf kann sie vollständig laden.'
		}
	},
	{
		id: 'reference',
		group: 'reference',
		config: REFERENCE,
		events: [],
		focus: 'teams',
		title: { en: 'Reference', de: 'Referenz' },
		notice: {
			en: 'Every fix from the other scenarios at once: a User-Agent, the teams table found by its header names, the infobox found by its text, every label since 2019, spaced text, both forms of the championship counts, teams identified by franchise, upserts, a personnel row only when something changed, and the whole load in one transaction. Every day loads 32 teams with 33 requests, and teams stays at 32 through both renames. Validate still warns on the first four days: until 2024 no infobox had a stadium or a “Founded” row. The scoreboard measures every other scenario against this one.',
			de: 'Alle Korrekturen aus den anderen Szenarien zugleich: ein User-Agent, die Teamtabelle über die Spaltennamen gefunden, die Infobox über ihren Text, alle Labels seit 2019, Text mit Leerzeichen, beide Formen der Meisterschaftszahlen, Teams am Franchise erkannt, Upserts, eine Personnel-Zeile nur bei einer Änderung und das ganze Laden in einer Transaktion. Jeder Tag lädt 32 Teams mit 33 Anfragen, und teams bleibt über beide Umbenennungen bei 32. Validate warnt an den ersten vier Tagen trotzdem: Bis 2024 hatte keine Infobox eine Zeile für das Stadion oder „Founded“. Die Rangliste misst jedes andere Szenario an diesem.'
		},
		tryThis: {
			en: 'Run the days one by one and open teams: the outlined cells changed since the day before. On 2020-09-15 that is 2 team names (the Raiders and Washington keep their team_id), 15 colors and 3 mascots. Then open personnel: it only gets new rows, 17 that day, 121 in all by 2026.',
			de: 'Lass die Tage einzeln laufen und öffne teams: Die umrandeten Zellen haben sich seit dem Vortag geändert. Am 2020-09-15 sind das 2 Teamnamen (die Raiders und Washington behalten ihre team_id), 15 Farben und 3 Maskottchen. Öffne dann personnel: Es bekommt nur neue Zeilen, 17 an diesem Tag, 121 insgesamt bis 2026.'
		}
	}
];

export function getPreset(id: string): Preset | undefined {
	return PRESETS.find((p) => p.id === id);
}

/** A named pipeline and the World it runs in: the reference, then every preset. */
export interface Setup {
	id: string;
	title: Record<Lang, string>;
	config: PipelineConfig;
	events: WorldEvent[];
}

export const SETUPS: Setup[] = [...PRESETS]
	.sort((a, b) => Number(b.id === 'reference') - Number(a.id === 'reference'))
	.map(({ id, title, config, events }) => ({ id, title, config, events }));
