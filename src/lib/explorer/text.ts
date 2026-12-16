// The Explorer's wording in both languages. `de` is typed as `typeof en`, so the keys cannot drift.
// Log entries arrive as codes + params (see etl/types.ts LogEntry) and are worded by `describeLog`.

import type { LogEntry, RuleAction, RuleId } from '#lib/etl/types.ts';
import type { Lang } from '#lib/i18n/langs.ts';
import type { Category, NodeId, ToggleId } from './layout.ts';

interface NodeText {
	label: string;
	sub: string;
	/** One line under the inspector's title. */
	role: string;
	/** "How it works": a short paragraph. */
	how: string;
}

const en = {
	intro:
		'Build the NFL pipeline from its pieces, run it day after day over saved Wikipedia pages from 2019 to 2026, and see what each piece changes in the four tables at the end. Click any piece to change it and to see what it did on the day you picked.',
	scenario: 'Scenario',
	notice: 'What to notice',
	tryThis: 'Try this',
	edited: 'changed by you',
	legend: {
		source: 'Source',
		step: 'Pipeline step',
		check: 'Check',
		store: 'Stored data'
	} satisfies Record<Category, string>,
	canvasLabel: 'The pipeline: source, fetch, extract, transform, validate, load, four tables',
	add: 'Add {name}',
	remove: 'Remove {name}',
	status: { ok: 'ok', warn: 'warnings', error: 'failed', skipped: 'skipped' },
	nodes: {
		source: {
			label: 'Wikipedia',
			sub: 'saved pages',
			role: 'The pages the pipeline reads: the NFL page and one page per team, as they were on each day.',
			how: 'The Explorer serves real snapshots of Wikipedia (CC BY-SA) instead of the live site, so a run on a past day sees that day’s HTML. Tables were redesigned, labels renamed and a team renamed twice between 2019 and 2026: the pipeline has to cope with all of it.'
		},
		fetch: {
			label: 'Fetch',
			sub: 'HTTP',
			role: 'Downloads the pages: first the NFL page, then each team page it lists.',
			how: 'Every request can fail. Wikipedia refuses requests without a User-Agent (403); a busy server answers 429 or 5xx, which are worth a retry after a pause; a server that never answers needs a timeout, or the run waits forever. The cache downloads each page once per run.'
		},
		extract: {
			label: 'Extract',
			sub: 'HTML → records',
			role: 'Finds the teams table on the NFL page, then reads each team’s infobox.',
			how: 'Extraction is where page changes hit first. A table found by its caption breaks when the caption changes; an infobox found by a CSS class breaks when the class goes; labels are renamed (“Established” → “Founded”). Reading a cell as glued text turns “6 (2001…)” into 62001.'
		},
		transform: {
			label: 'Transform',
			sub: 'records → 4 tables',
			role: 'Shapes the records into the four target tables, one row per team.',
			how: 'Each team appears once (duplicates are dropped). Older pages spell the conference out (“American Football Conference”), newer ones say “AFC”; normalising the names keeps the column consistent across days.'
		},
		validate: {
			label: 'Validate',
			sub: 'rules',
			role: 'Checks the rows before they are loaded.',
			how: 'Each rule can only report a problem (warn), keep the bad row out of the load (quarantine) or stop the run before anything is written (stop). A check that only warns lets bad rows into the tables.'
		},
		quarantine: {
			label: 'Quarantine',
			sub: 'rows kept out',
			role: 'Rows a quarantine rule kept out of the load, kept aside for a look.',
			how: 'Quarantine is a dead-letter queue: the good rows are loaded, the bad ones wait here instead of breaking the table or the run. Keeping a team row out also keeps out its other rows, which would point at a team that is not there.'
		},
		load: {
			label: 'Load',
			sub: 'SQL',
			role: 'Writes the rows into the database, in the dialect you picked at the top.',
			how: 'Replace deletes everything and inserts again, append only inserts, upsert inserts or updates by key. Personnel can grow a row every run, only when something changed, or keep only the latest. In a transaction, a failure rolls the whole load back.'
		},
		teams: {
			label: 'teams',
			sub: '',
			role: 'One row per team: name, stadium, founding year, colours …',
			how: ''
		},
		conferences: {
			label: 'conferences',
			sub: '',
			role: 'Conference and division per team.',
			how: ''
		},
		personnel: {
			label: 'personnel',
			sub: '',
			role: 'Owner, president, head coach and general manager, with the day they were read.',
			how: ''
		},
		championships: {
			label: 'championships',
			sub: '',
			role: 'League, conference and division titles per team.',
			how: ''
		}
	} satisfies Record<NodeId, NodeText>,
	tableHow:
		'The table as the run of the day left it; in brackets, how many rows it gained or lost since the day before.',
	timeline: {
		days: 'Days',
		runNext: 'Run the next day',
		runAll: 'Run all days',
		reset: 'Start over',
		skip: 'Skip the animation',
		day: 'Day {n}',
		notRun: 'not run yet',
		idle: 'Nothing has run yet. Each day runs on the database the day before left behind.',
		running: 'Running {day} …',
		runningFirst: 'Running {day} … (the first run loads the SQL engine and the pages)',
		done: 'All {n} days have run. Pick a day to see its run.',
		some: 'Days run: {n} of {total}.',
		failed: 'The run could not finish: {error}',
		rows: 'Rows after each day',
		table: 'Table',
		changedConfig: 'You changed the pipeline, so the runs start over.'
	},
	inspector: {
		settings: 'Settings',
		noSettings: 'Nothing to set here.',
		onDay: 'On {day}',
		did: 'What it did',
		notRun: 'Run a day to see what this piece did.',
		how: 'How it works',
		learn: 'Learn more',
		log: 'Log',
		noLog: 'Nothing to report.',
		skipped: 'This step did not run on this day.',
		more: '… and {n} more'
	},
	readout: {
		pages: '{n} pages',
		request: '{n} request',
		requests: '{n} requests',
		failed: '{n} failed',
		seconds: '{s} s',
		noPage: 'no NFL page',
		noTable: 'no teams table',
		teams: '{n} teams',
		noInfobox: '{n} without infobox',
		rows: '{n} rows each',
		warnings: '{n} warnings',
		stopped: 'stopped',
		clean: 'all rules pass',
		statements: '{n} statements',
		rolledBack: 'rolled back',
		partial: 'stopped half-way',
		off: 'off',
		nothing: 'nothing to load',
		rowCount: '{n} rows',
		rowsDelta: '{n} rows ({delta})'
	},
	fetchDetail: {
		summary: 'Requests sent: {sent}, for {pages} page(s), {s} s in all.',
		page: 'Page',
		attempts: 'Attempts',
		time: 'Time',
		cached: 'from the cache',
		synthetic: 'synthetic'
	},
	extractDetail: {
		tableFound: 'Teams table: found, {n} rows.',
		tableMissing: 'Teams table: not found.',
		team: 'Team',
		infobox: 'Infobox',
		filled: 'Fields read',
		unknown: 'Unknown labels'
	},
	transformDetail: {
		counts: 'Rows per table',
		renamed: 'Renamed: {from} → {to}'
	},
	validateDetail: {
		rule: 'Rule',
		action: 'Does',
		hits: 'Hits on this day',
		examples: 'For example',
		quarantined: 'Kept out of the load: {n} rows.'
	},
	loadDetail: {
		committed: 'Committed.',
		rolledBack: 'Rolled back: nothing of this run stays.',
		partial: 'No transaction: everything before the failure stays written.',
		statements: '{ok} of {n} statements ran without error.',
		mysql: 'MySQL is shown, PostgreSQL ran.',
		shown: 'The first {n} statements:'
	},
	tableDetail: {
		after: '{n} rows after {day}.',
		empty: 'Empty after {day}.'
	},
	sql: {
		title: 'Query the tables',
		note: 'This runs on the Explorer’s database as the last day run left it.'
	},
	settings: {
		on: 'on',
		off: 'off',
		userAgent: 'User-Agent',
		timeout: 'Timeout',
		none: 'none',
		retries: 'Retries',
		backoff: 'Backoff',
		fixed: 'fixed',
		exponential: 'exponential',
		delay: 'Polite delay',
		cache: 'Cache',
		tableFinder: 'Find the table by',
		caption: 'caption',
		headers: 'header names',
		columnMap: 'Read the columns by',
		position: 'position',
		cleanNames: 'Clean team names',
		infoboxFinder: 'Find the infobox by',
		cssClass: 'CSS class',
		text: 'text',
		labels: 'Labels',
		labelsToday: 'today’s only',
		labelsAll: 'all known',
		textMode: 'Cell text',
		glued: 'glued',
		spaced: 'spaced',
		pattern: 'Championship pattern',
		colon: '“: 6” only',
		colonOrParens: '“: 6” or “(6)”',
		missing: 'A missing count is',
		zero: '0',
		null: 'NULL',
		conferenceNames: 'Short conference names',
		rules: 'Rules',
		strategy: 'Strategy',
		personnel: 'Personnel rows',
		personnelAppend: 'every run',
		personnelChanges: 'on change',
		personnelLatest: 'latest only',
		keyBy: 'Key a team by',
		name: 'name',
		franchise: 'franchise',
		transaction: 'Transaction'
	},
	actions: {
		off: 'off',
		warn: 'warn',
		quarantine: 'quarantine',
		stop: 'stop'
	} satisfies Record<RuleAction, string>,
	rules: {
		team_count: 'There are 32 teams',
		conference_values: 'Conference is AFC or NFC',
		division_values: 'Division is East, North, South or West',
		year_range: 'Founding year between 1890 and the day',
		championship_range: 'Championships between 0 and 50',
		has_established_year: 'Founding year is there',
		has_stadium: 'Stadium is there',
		has_head_coach: 'Head coach is there'
	} satisfies Record<RuleId, string>,
	log: {
		'fetch-failed': '{page}: HTTP {status}, gave up after {attempts} attempt(s).',
		'fetch-timeout': '{page}: no answer within the timeout, {attempts} attempt(s).',
		'fetch-hang': '{page}: the server never answered and there is no timeout, so the run gave up.',
		'fetch-retried': '{page}: came through on attempt {attempts}.',
		'no-page': 'No NFL page to read: its request failed.',
		'table-not-found': 'Teams table not found on the NFL page.',
		'columns-not-found': 'Teams table found, but not its Conference, Division and Team columns.',
		'no-rows': 'The teams table has no rows.',
		'infobox-not-found': '{team}: no infobox found, every field stays NULL.',
		'rule-team_count': '{value} teams instead of 32 ({action}).',
		'rule-conference_values': '{team}: conference “{value}” ({action}).',
		'rule-division_values': '{team}: division “{value}” ({action}).',
		'rule-year_range': '{team}: founding year {value} ({action}).',
		'rule-championship_range': '{team}: {column} = {value} ({action}).',
		'rule-has_established_year': '{team}: no founding year ({action}).',
		'rule-has_stadium': '{team}: no stadium ({action}).',
		'rule-has_head_coach': '{team}: no head coach ({action}).',
		'load-off': 'Load is switched off: nothing is written.',
		'stopped-by-validation': 'A rule set to stop failed, so nothing is loaded.',
		'nothing-to-load': 'No team rows to load.',
		'db-dropped': 'The database connection dropped after {after} statements (synthetic).',
		'no-row-inserted': '{table}: no row written for {team}.',
		'statement-failed': '{table}, {team}: {error}',
		'rolled-back': 'Rolled back: the tables are as they were before this run.',
		'partial-load': 'Stopped half-way: {done} statements stay written.'
	} as Record<string, string>,
	unknownCode: 'Unknown log entry: {code}'
};

export type Text = typeof en;

const de: Text = {
	intro:
		'Bau die NFL-Pipeline aus ihren Teilen zusammen, lass sie Tag für Tag über gespeicherte Wikipedia-Seiten von 2019 bis 2026 laufen und sieh, was jedes Teil in den vier Tabellen am Ende verändert. Klicke auf ein Teil, um es zu ändern und zu sehen, was es am gewählten Tag getan hat.',
	scenario: 'Szenario',
	notice: 'Worauf du achten kannst',
	tryThis: 'Probier das',
	edited: 'von dir geändert',
	legend: {
		source: 'Quelle',
		step: 'Pipeline-Schritt',
		check: 'Prüfung',
		store: 'Gespeicherte Daten'
	},
	canvasLabel: 'Die Pipeline: Quelle, Fetch, Extract, Transform, Validate, Load, vier Tabellen',
	add: '{name} hinzufügen',
	remove: '{name} entfernen',
	status: { ok: 'ok', warn: 'Warnungen', error: 'fehlgeschlagen', skipped: 'übersprungen' },
	nodes: {
		source: {
			label: 'Wikipedia',
			sub: 'gespeichert',
			role: 'Die Seiten, die die Pipeline liest: die NFL-Seite und eine Seite pro Team, so wie sie an jedem Tag waren.',
			how: 'Der Explorer liefert echte Snapshots von Wikipedia (CC BY-SA) statt der Live-Seite, also sieht ein Lauf an einem vergangenen Tag das HTML dieses Tages. Zwischen 2019 und 2026 wurden Tabellen umgebaut, Labels umbenannt und ein Team zweimal umbenannt: Die Pipeline muss mit all dem klarkommen.'
		},
		fetch: {
			label: 'Fetch',
			sub: 'HTTP',
			role: 'Lädt die Seiten herunter: zuerst die NFL-Seite, dann jede Teamseite, die dort steht.',
			how: 'Jede Anfrage kann scheitern. Wikipedia lehnt Anfragen ohne User-Agent ab (403); ein ausgelasteter Server antwortet mit 429 oder 5xx, was nach einer Pause einen neuen Versuch wert ist; ein Server, der nie antwortet, braucht ein Timeout, sonst wartet der Lauf ewig. Der Cache lädt jede Seite einmal pro Lauf.'
		},
		extract: {
			label: 'Extract',
			sub: 'HTML → Daten',
			role: 'Findet die Teamtabelle auf der NFL-Seite und liest dann die Infobox jedes Teams.',
			how: 'Beim Extrahieren schlagen Seitenänderungen zuerst durch. Eine Tabelle, die über ihre Beschriftung gefunden wird, bricht, wenn sich die Beschriftung ändert; eine Infobox, die über eine CSS-Klasse gefunden wird, bricht, wenn die Klasse verschwindet; Labels werden umbenannt („Established“ → „Founded“). Wird eine Zelle als zusammengeklebter Text gelesen, wird aus „6 (2001…)“ die Zahl 62001.'
		},
		transform: {
			label: 'Transform',
			sub: 'Daten → 4 Tabellen',
			role: 'Formt die Datensätze in die vier Zieltabellen, eine Zeile pro Team.',
			how: 'Jedes Team kommt einmal vor (Duplikate fallen weg). Ältere Seiten schreiben die Conference aus („American Football Conference“), neuere sagen „AFC“; einheitliche Namen halten die Spalte über alle Tage gleich.'
		},
		validate: {
			label: 'Validate',
			sub: 'Regeln',
			role: 'Prüft die Zeilen, bevor sie geladen werden.',
			how: 'Jede Regel kann ein Problem nur melden (warnen), die fehlerhafte Zeile aus dem Laden heraushalten (Quarantäne) oder den Lauf stoppen, bevor etwas geschrieben wird (stoppen). Eine Prüfung, die nur warnt, lässt fehlerhafte Zeilen in die Tabellen.'
		},
		quarantine: {
			label: 'Quarantäne',
			sub: 'zurückgehalten',
			role: 'Zeilen, die eine Quarantäne-Regel aus dem Laden herausgehalten hat, zur Ansicht beiseitegelegt.',
			how: 'Quarantäne ist eine Dead-Letter-Queue: Die guten Zeilen werden geladen, die fehlerhaften warten hier, statt die Tabelle oder den Lauf kaputtzumachen. Bleibt eine Teamzeile draußen, bleiben auch die anderen Zeilen des Teams draußen, denn sie würden auf ein Team zeigen, das es nicht gibt.'
		},
		load: {
			label: 'Load',
			sub: 'SQL',
			role: 'Schreibt die Zeilen in die Datenbank, im Dialekt, den du oben gewählt hast.',
			how: 'Replace löscht alles und fügt neu ein, append fügt nur ein, upsert fügt ein oder aktualisiert über einen Schlüssel. Personnel kann bei jedem Lauf eine Zeile dazubekommen, nur bei einer Änderung oder nur den neuesten Stand behalten. In einer Transaktion macht ein Fehler das ganze Laden rückgängig.'
		},
		teams: {
			label: 'teams',
			sub: '',
			role: 'Eine Zeile pro Team: Name, Stadion, Gründungsjahr, Farben …',
			how: ''
		},
		conferences: {
			label: 'conferences',
			sub: '',
			role: 'Conference und Division pro Team.',
			how: ''
		},
		personnel: {
			label: 'personnel',
			sub: '',
			role: 'Owner, President, Head Coach und General Manager, mit dem Tag, an dem sie gelesen wurden.',
			how: ''
		},
		championships: {
			label: 'championships',
			sub: '',
			role: 'Meisterschaften, Conference- und Division-Titel pro Team.',
			how: ''
		}
	},
	tableHow:
		'Die Tabelle, wie sie der Lauf des Tages hinterlassen hat; in Klammern, wie viele Zeilen sie seit dem Tag davor gewonnen oder verloren hat.',
	timeline: {
		days: 'Tage',
		runNext: 'Nächsten Tag ausführen',
		runAll: 'Alle Tage ausführen',
		reset: 'Neu starten',
		skip: 'Animation überspringen',
		day: 'Tag {n}',
		notRun: 'noch nicht gelaufen',
		idle: 'Noch nichts ist gelaufen. Jeder Tag läuft auf der Datenbank, die der Tag davor hinterlassen hat.',
		running: '{day} läuft …',
		runningFirst: '{day} läuft … (der erste Lauf lädt die SQL-Engine und die Seiten)',
		done: 'Alle {n} Tage sind gelaufen. Wähle einen Tag, um seinen Lauf zu sehen.',
		some: 'Gelaufene Tage: {n} von {total}.',
		failed: 'Der Lauf konnte nicht beendet werden: {error}',
		rows: 'Zeilen nach jedem Tag',
		table: 'Tabelle',
		changedConfig: 'Du hast die Pipeline geändert, also beginnen die Läufe von vorn.'
	},
	inspector: {
		settings: 'Einstellungen',
		noSettings: 'Hier gibt es nichts einzustellen.',
		onDay: 'Am {day}',
		did: 'Was es getan hat',
		notRun: 'Lass einen Tag laufen, um zu sehen, was dieses Teil getan hat.',
		how: 'So funktioniert es',
		learn: 'Mehr dazu',
		log: 'Log',
		noLog: 'Nichts zu melden.',
		skipped: 'Dieser Schritt ist an diesem Tag nicht gelaufen.',
		more: '… und {n} weitere'
	},
	readout: {
		pages: '{n} Seiten',
		request: '{n} Anfrage',
		requests: '{n} Anfragen',
		failed: '{n} fehlgeschlagen',
		seconds: '{s} s',
		noPage: 'keine NFL-Seite',
		noTable: 'keine Teamtabelle',
		teams: '{n} Teams',
		noInfobox: '{n} ohne Infobox',
		rows: 'je {n} Zeilen',
		warnings: '{n} Warnungen',
		stopped: 'gestoppt',
		clean: 'alle Regeln erfüllt',
		statements: '{n} Statements',
		rolledBack: 'zurückgerollt',
		partial: 'mittendrin gestoppt',
		off: 'aus',
		nothing: 'nichts zu laden',
		rowCount: '{n} Zeilen',
		rowsDelta: '{n} Zeilen ({delta})'
	},
	fetchDetail: {
		summary: 'Gesendete Anfragen: {sent}, für {pages} Seite(n), zusammen {s} s.',
		page: 'Seite',
		attempts: 'Versuche',
		time: 'Zeit',
		cached: 'aus dem Cache',
		synthetic: 'synthetisch'
	},
	extractDetail: {
		tableFound: 'Teamtabelle: gefunden, {n} Zeilen.',
		tableMissing: 'Teamtabelle: nicht gefunden.',
		team: 'Team',
		infobox: 'Infobox',
		filled: 'Gelesene Felder',
		unknown: 'Unbekannte Labels'
	},
	transformDetail: {
		counts: 'Zeilen pro Tabelle',
		renamed: 'Umbenannt: {from} → {to}'
	},
	validateDetail: {
		rule: 'Regel',
		action: 'Tut',
		hits: 'Treffer an diesem Tag',
		examples: 'Zum Beispiel',
		quarantined: 'Aus dem Laden herausgehalten: {n} Zeilen.'
	},
	loadDetail: {
		committed: 'Festgeschrieben (COMMIT).',
		rolledBack: 'Zurückgerollt: Von diesem Lauf bleibt nichts.',
		partial: 'Keine Transaktion: Alles vor dem Fehler bleibt geschrieben.',
		statements: '{ok} von {n} Statements liefen ohne Fehler.',
		mysql: 'Gezeigt wird MySQL, gelaufen ist PostgreSQL.',
		shown: 'Die ersten {n} Statements:'
	},
	tableDetail: {
		after: '{n} Zeilen nach dem {day}.',
		empty: 'Leer nach dem {day}.'
	},
	sql: {
		title: 'Die Tabellen abfragen',
		note: 'Das läuft auf der Datenbank des Explorers, so wie der zuletzt gelaufene Tag sie hinterlassen hat.'
	},
	settings: {
		on: 'an',
		off: 'aus',
		userAgent: 'User-Agent',
		timeout: 'Timeout',
		none: 'keins',
		retries: 'Wiederholungen',
		backoff: 'Backoff',
		fixed: 'fest',
		exponential: 'exponentiell',
		delay: 'Höfliche Pause',
		cache: 'Cache',
		tableFinder: 'Tabelle finden über',
		caption: 'Beschriftung',
		headers: 'Spaltennamen',
		columnMap: 'Spalten lesen nach',
		position: 'Position',
		cleanNames: 'Teamnamen bereinigen',
		infoboxFinder: 'Infobox finden über',
		cssClass: 'CSS-Klasse',
		text: 'Text',
		labels: 'Labels',
		labelsToday: 'nur heutige',
		labelsAll: 'alle bekannten',
		textMode: 'Zelltext',
		glued: 'zusammengeklebt',
		spaced: 'mit Leerzeichen',
		pattern: 'Muster für Meisterschaften',
		colon: 'nur „: 6“',
		colonOrParens: '„: 6“ oder „(6)“',
		missing: 'Eine fehlende Zahl ist',
		zero: '0',
		null: 'NULL',
		conferenceNames: 'Kurze Conference-Namen',
		rules: 'Regeln',
		strategy: 'Strategie',
		personnel: 'Personnel-Zeilen',
		personnelAppend: 'bei jedem Lauf',
		personnelChanges: 'bei Änderung',
		personnelLatest: 'nur neueste',
		keyBy: 'Team erkennen über',
		name: 'Name',
		franchise: 'Franchise',
		transaction: 'Transaktion'
	},
	actions: {
		off: 'aus',
		warn: 'warnen',
		quarantine: 'Quarantäne',
		stop: 'stoppen'
	},
	rules: {
		team_count: 'Es gibt 32 Teams',
		conference_values: 'Conference ist AFC oder NFC',
		division_values: 'Division ist East, North, South oder West',
		year_range: 'Gründungsjahr zwischen 1890 und dem Tag',
		championship_range: 'Meisterschaften zwischen 0 und 50',
		has_established_year: 'Gründungsjahr ist da',
		has_stadium: 'Stadion ist da',
		has_head_coach: 'Head Coach ist da'
	},
	log: {
		'fetch-failed': '{page}: HTTP {status}, aufgegeben nach {attempts} Versuch(en).',
		'fetch-timeout': '{page}: keine Antwort innerhalb des Timeouts, {attempts} Versuch(e).',
		'fetch-hang':
			'{page}: Der Server hat nie geantwortet und es gibt kein Timeout, also hat der Lauf aufgegeben.',
		'fetch-retried': '{page}: kam beim {attempts}. Versuch durch.',
		'no-page': 'Keine NFL-Seite zum Lesen: Ihre Anfrage ist gescheitert.',
		'table-not-found': 'Teamtabelle auf der NFL-Seite nicht gefunden.',
		'columns-not-found':
			'Teamtabelle gefunden, aber nicht ihre Spalten Conference, Division und Team.',
		'no-rows': 'Die Teamtabelle hat keine Zeilen.',
		'infobox-not-found': '{team}: keine Infobox gefunden, jedes Feld bleibt NULL.',
		'rule-team_count': '{value} Teams statt 32 ({action}).',
		'rule-conference_values': '{team}: Conference „{value}“ ({action}).',
		'rule-division_values': '{team}: Division „{value}“ ({action}).',
		'rule-year_range': '{team}: Gründungsjahr {value} ({action}).',
		'rule-championship_range': '{team}: {column} = {value} ({action}).',
		'rule-has_established_year': '{team}: kein Gründungsjahr ({action}).',
		'rule-has_stadium': '{team}: kein Stadion ({action}).',
		'rule-has_head_coach': '{team}: kein Head Coach ({action}).',
		'load-off': 'Load ist ausgeschaltet: Nichts wird geschrieben.',
		'stopped-by-validation': 'Eine Regel mit „stoppen“ ist verletzt, also wird nichts geladen.',
		'nothing-to-load': 'Keine Teamzeilen zum Laden.',
		'db-dropped': 'Die Datenbankverbindung ist nach {after} Statements abgebrochen (synthetisch).',
		'no-row-inserted': '{table}: keine Zeile für {team} geschrieben.',
		'statement-failed': '{table}, {team}: {error}',
		'rolled-back': 'Zurückgerollt: Die Tabellen sind wie vor diesem Lauf.',
		'partial-load': 'Mittendrin gestoppt: {done} Statements bleiben geschrieben.'
	},
	unknownCode: 'Unbekannter Log-Eintrag: {code}'
};

export const text: Record<Lang, Text> = { en, de };

/** The log codes the engine can emit (text.test.ts checks both languages word each of them). */
export const logCodes = Object.keys(en.log);

export function fill(s: string, vars: Record<string, string | number | null | undefined>): string {
	return s.replace(/\{(\w+)\}/g, (_, k) =>
		vars[k] === null || vars[k] === undefined ? 'NULL' : String(vars[k])
	);
}

/** "https://en.wikipedia.org/wiki/New_England_Patriots" → "New England Patriots". */
export function pageName(url: string): string {
	return decodeURIComponent(url.split('/wiki/')[1] ?? url).replace(/_/g, ' ');
}

export function describeLog(entry: LogEntry, L: Text): string {
	const template = L.log[entry.code];
	if (!template) return fill(L.unknownCode, { code: entry.code });
	const p = entry.params ?? {};
	const action = typeof p.action === 'string' ? L.actions[p.action as RuleAction] : undefined;
	return fill(template, {
		...p,
		page: typeof p.url === 'string' ? pageName(p.url) : undefined,
		action
	});
}

export function toggleName(toggle: ToggleId, L: Text): string {
	return L.nodes[toggle].label;
}
