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
	referenceGroup: 'Everything fixed',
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
			how: 'Replace deletes everything and inserts again, append only inserts, upsert inserts or updates by key. Personnel can grow a row every run, only when something changed, or keep only the latest. In a transaction, a failure rolls the whole load back. One INSERT per table sends a few statements instead of one per row; a row the database refuses then takes its whole table down with it.'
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
		changedConfig: 'You changed the pipeline, so the runs start over.',
		stepping:
			'Day {n} ({day}), step by step: ▶ moves on, and the next day runs after the last step.'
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
		api: 'Wikipedia API ({n} titles)',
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
	views: {
		label: 'Show',
		inspector: 'The piece you picked',
		compare: 'A/B compare',
		scoreboard: 'Scoreboard'
	},
	compare: {
		intro:
			'The same days and the same pages through two pipelines: A is the one on the canvas, B one you pick. Both run in the scenario’s world (its synthetic failures included) and on a database of their own, so the canvas and its tables stay as they are.',
		pickB: 'Pipeline B',
		swapped: 'A before the swap',
		swap: 'Swap A and B',
		run: 'Compare all days',
		running: 'Running {side} on {day} …',
		stale: 'A or B changed since this comparison: run it again.',
		day: 'Day',
		rows: 'Rows: teams · conferences · personnel · championships',
		differ: 'Differences',
		same: 'none',
		detail: 'On {day}, {n} differences',
		none: 'On {day}, A and B left the same tables.',
		value: 'Column',
		onlyA: 'only in A',
		onlyB: 'only in B',
		more: '… and {n} more',
		failed: 'The comparison could not finish: {error}'
	},
	scoreboard: {
		intro:
			'Every scenario, run over all five days and measured against the reference: the pipeline with every fix from the scenarios at once. A cell counts what differs from the reference after that day: wrong values, rows that should not be there and rows that are missing. In personnel a set of people counts once, so a lost entry in the history counts, a repeated one does not.',
		run: 'Run the scoreboard',
		rerun: 'Run it again',
		running: 'Running “{name}” ({i} of {n}) …',
		setup: 'Pipeline',
		score: 'Days right',
		off: 'Off in all',
		requests: 'Requests',
		reference: 'Reference',
		referenceNote: 'every fix at once',
		yours: 'Your pipeline',
		inUse: 'on the canvas',
		use: 'Put on the canvas',
		match: 'matches the reference',
		empty: 'empty tables',
		differs: '{n} off: {values} values, {extra} rows too many, {missing} missing',
		stale: 'Your pipeline changed since this run.',
		legendMatch: 'same as the reference',
		legendDiffers: 'differs (the number counts what)',
		legendEmpty: 'nothing loaded',
		failed: 'The scoreboard could not finish: {error}'
	},
	player: {
		toggle: 'Step by step',
		hint: 'Run a day, then walk through it one piece at a time with ◀ ▶.',
		label: 'Step-by-step player',
		step: 'Step {i} of {n}',
		first: 'First step',
		prev: 'Previous step',
		next: 'Next step',
		last: 'Last step',
		replay: 'Replay',
		tables: 'The tables',
		source:
			'Day {n}, {day}. The pipeline reads the pages as they were on that day: the NFL page, then one page per team it lists.',
		fetchBlocked:
			'The first request, for the NFL page, is answered {status}. Without that page the pipeline cannot know which team pages exist, so nothing else is asked for.',
		fetchHang:
			'A request never gets an answer and there is no timeout: the run waits forever and ends here. Nothing after Fetch runs.',
		fetch: '{sent} requests go out, {s} s of simulated time.',
		fetchOne: 'One request goes out, {s} s of simulated time.',
		fetchFailed: ' {n} pages could not be fetched.',
		fetchRetried: ' {n} pages needed more than one attempt.',
		extractNoPage: 'There is no NFL page, so there is nothing to extract.',
		extractNoTable:
			'The teams table is not where this extractor looks for it. Without teams there is nothing to read, and the run goes on with empty hands.',
		extract: 'The teams table lists {teams} teams, and each team page is read for its infobox.',
		extractNoInfobox: ' On {n} pages no infobox is found: every field of those teams stays NULL.',
		extractUnknown: ' {n} labels map to no field and are skipped: {labels}.',
		transformEmpty: 'Nothing came out of Extract, so the four tables are empty.',
		transform:
			'The records become four tables: {teams} rows for teams and conferences, {personnel} for personnel, {championships} for championships.',
		transformRenamed: ' {n} conference names are shortened (“{from}” → “{to}”).',
		validateClean: 'Every rule passes.',
		validate: 'Rule hits ({n}): {rules}.',
		validateQuarantine: ' {n} rows are kept out of the load.',
		validateWarn: ' The rules only warn, so every row goes on to the load.',
		validateStop: ' A rule set to stop ends the run before anything is written.',
		loadOff: 'Load is switched off: nothing is written, and the tables keep what they had.',
		loadStopped: 'Validation stopped the run: nothing is written.',
		loadNothing: 'There are no rows to load.',
		load: '{n} SQL statements run.',
		loadCommitted: ' All of them succeed, and the load is committed.',
		loadOk: ' All of them succeed.',
		loadFailed: ' Statement {i} fails ({team}): {error}.',
		loadDropped: ' The connection drops after {i} statements.',
		loadRolledBack: ' The transaction rolls everything back: the tables are as before this run.',
		loadPartial: ' Without a transaction, what ran so far stays written: a partial load.',
		tablesLine: 'After the run: {list}.',
		tableCount: '{table} {n} ({delta})'
	},
	tableDetail: {
		after: '{n} rows after {day}.',
		empty: 'Empty after {day}.',
		changes: 'Since {day}: {cells} values changed, {added} new rows, {removed} rows gone.',
		noChanges: 'Nothing changed since {day}.',
		changedCell: 'changed since the day before',
		newRow: 'new row',
		was: 'was {value}',
		onlyChanged: 'Only rows that changed'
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
		pageid: 'page id',
		transaction: 'Transaction',
		rowsPerStatement: 'Rows per INSERT',
		oneRow: '1',
		wholeTable: 'whole table'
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
		'no-page-id':
			'{team}: the API knows no page by this title, so the team has no page id and its rows stay out of the load.',
		'no-page-ids': 'No page ids: the API request got no answer, so no team can be loaded.',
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
		'rows-not-inserted': '{table}: {n} of {of} rows not written (no matching team).',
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
	referenceGroup: 'Alles behoben',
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
			how: 'Replace löscht alles und fügt neu ein, append fügt nur ein, upsert fügt ein oder aktualisiert über einen Schlüssel. Personnel kann bei jedem Lauf eine Zeile dazubekommen, nur bei einer Änderung oder nur den neuesten Stand behalten. In einer Transaktion macht ein Fehler das ganze Laden rückgängig. Ein INSERT pro Tabelle schickt wenige Statements statt eines pro Zeile; eine Zeile, die die Datenbank ablehnt, reißt dann ihre ganze Tabelle mit.'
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
		changedConfig: 'Du hast die Pipeline geändert, also beginnen die Läufe von vorn.',
		stepping:
			'Tag {n} ({day}), Schritt für Schritt: ▶ geht weiter, und nach dem letzten Schritt läuft der nächste Tag.'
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
		api: 'Wikipedia-API ({n} Titel)',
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
	views: {
		label: 'Zeige',
		inspector: 'Das gewählte Stück',
		compare: 'A/B-Vergleich',
		scoreboard: 'Rangliste'
	},
	compare: {
		intro:
			'Dieselben Tage und dieselben Seiten durch zwei Pipelines: A ist die auf der Fläche, B eine, die du wählst. Beide laufen in der Welt des Szenarios (samt seiner synthetischen Fehler) und auf einer eigenen Datenbank, also bleiben die Fläche und ihre Tabellen, wie sie sind.',
		pickB: 'Pipeline B',
		swapped: 'A vor dem Tausch',
		swap: 'A und B tauschen',
		run: 'Alle Tage vergleichen',
		running: '{side} läuft am {day} …',
		stale: 'A oder B hat sich seit diesem Vergleich geändert: Lass ihn noch einmal laufen.',
		day: 'Tag',
		rows: 'Zeilen: teams · conferences · personnel · championships',
		differ: 'Unterschiede',
		same: 'keine',
		detail: 'Am {day}: {n} Unterschiede',
		none: 'Am {day} haben A und B dieselben Tabellen hinterlassen.',
		value: 'Spalte',
		onlyA: 'nur in A',
		onlyB: 'nur in B',
		more: '… und {n} weitere',
		failed: 'Der Vergleich konnte nicht fertig werden: {error}'
	},
	scoreboard: {
		intro:
			'Jedes Szenario, über alle fünf Tage gelaufen und an der Referenz gemessen: der Pipeline mit allen Korrekturen aus den Szenarien zugleich. Eine Zelle zählt, was nach diesem Tag von der Referenz abweicht: falsche Werte, Zeilen, die nicht da sein sollten, und Zeilen, die fehlen. In personnel zählt jede Besetzung einmal: Ein verlorener Eintrag in der Geschichte zählt, ein wiederholter nicht.',
		run: 'Rangliste berechnen',
		rerun: 'Noch einmal berechnen',
		running: '„{name}“ läuft ({i} von {n}) …',
		setup: 'Pipeline',
		score: 'Richtige Tage',
		off: 'Abweichungen gesamt',
		requests: 'Anfragen',
		reference: 'Referenz',
		referenceNote: 'alle Korrekturen zugleich',
		yours: 'Deine Pipeline',
		inUse: 'auf der Fläche',
		use: 'Auf die Fläche legen',
		match: 'gleich wie die Referenz',
		empty: 'leere Tabellen',
		differs: '{n} Abweichungen: {values} Werte, {extra} Zeilen zu viel, {missing} fehlen',
		stale: 'Deine Pipeline hat sich seit diesem Lauf geändert.',
		legendMatch: 'gleich wie die Referenz',
		legendDiffers: 'weicht ab (die Zahl zählt, wie oft)',
		legendEmpty: 'nichts geladen',
		failed: 'Die Rangliste konnte nicht fertig werden: {error}'
	},
	player: {
		toggle: 'Schritt für Schritt',
		hint: 'Lass einen Tag laufen und geh ihn dann mit ◀ ▶ Stück für Stück durch.',
		label: 'Schritt-für-Schritt-Player',
		step: 'Schritt {i} von {n}',
		first: 'Erster Schritt',
		prev: 'Voriger Schritt',
		next: 'Nächster Schritt',
		last: 'Letzter Schritt',
		replay: 'Noch einmal',
		tables: 'Die Tabellen',
		source:
			'Tag {n}, {day}. Die Pipeline liest die Seiten so, wie sie an diesem Tag waren: die NFL-Seite, dann eine Seite pro Team, das dort steht.',
		fetchBlocked:
			'Die erste Anfrage, für die NFL-Seite, wird mit {status} beantwortet. Ohne diese Seite weiß die Pipeline nicht, welche Teamseiten es gibt, also fragt sie nichts weiter an.',
		fetchHang:
			'Eine Anfrage bekommt nie eine Antwort, und es gibt kein Timeout: Der Lauf wartet ewig und endet hier. Nach Fetch läuft nichts mehr.',
		fetch: '{sent} Anfragen gehen raus, {s} s simulierte Zeit.',
		fetchOne: 'Eine Anfrage geht raus, {s} s simulierte Zeit.',
		fetchFailed: ' {n} Seiten konnten nicht geladen werden.',
		fetchRetried: ' {n} Seiten brauchten mehr als einen Versuch.',
		extractNoPage: 'Es gibt keine NFL-Seite, also gibt es nichts zu extrahieren.',
		extractNoTable:
			'Die Teamtabelle ist nicht dort, wo dieser Extraktor sie sucht. Ohne Teams gibt es nichts zu lesen, und der Lauf geht mit leeren Händen weiter.',
		extract:
			'Die Teamtabelle nennt {teams} Teams, und auf jeder Teamseite wird die Infobox gelesen.',
		extractNoInfobox:
			' Auf {n} Seiten wird keine Infobox gefunden: Jedes Feld dieser Teams bleibt NULL.',
		extractUnknown: ' {n} Labels passen zu keinem Feld und werden übersprungen: {labels}.',
		transformEmpty: 'Aus Extract kam nichts, also sind die vier Tabellen leer.',
		transform:
			'Aus den Datensätzen werden vier Tabellen: {teams} Zeilen für teams und conferences, {personnel} für personnel, {championships} für championships.',
		transformRenamed: ' {n} Conference-Namen werden gekürzt („{from}“ → „{to}“).',
		validateClean: 'Jede Regel ist erfüllt.',
		validate: 'Regelverstöße ({n}): {rules}.',
		validateQuarantine: ' {n} Zeilen bleiben aus dem Laden draußen.',
		validateWarn: ' Die Regeln warnen nur, also geht jede Zeile weiter zum Laden.',
		validateStop: ' Eine Regel auf Stopp beendet den Lauf, bevor etwas geschrieben wird.',
		loadOff:
			'Load ist ausgeschaltet: Nichts wird geschrieben, und die Tabellen behalten, was sie hatten.',
		loadStopped: 'Die Validierung hat den Lauf gestoppt: Nichts wird geschrieben.',
		loadNothing: 'Es gibt keine Zeilen zum Laden.',
		load: '{n} SQL-Statements laufen.',
		loadCommitted: ' Alle gelingen, und das Laden wird committet.',
		loadOk: ' Alle gelingen.',
		loadFailed: ' Statement {i} scheitert ({team}): {error}.',
		loadDropped: ' Die Verbindung bricht nach {i} Statements ab.',
		loadRolledBack: ' Die Transaktion rollt alles zurück: Die Tabellen sind wie vor diesem Lauf.',
		loadPartial: ' Ohne Transaktion bleibt geschrieben, was bis dahin lief: ein halber Load.',
		tablesLine: 'Nach dem Lauf: {list}.',
		tableCount: '{table} {n} ({delta})'
	},
	tableDetail: {
		after: '{n} Zeilen nach dem {day}.',
		empty: 'Leer nach dem {day}.',
		changes: 'Seit dem {day}: {cells} Werte geändert, {added} neue Zeilen, {removed} Zeilen weg.',
		noChanges: 'Seit dem {day} hat sich nichts geändert.',
		changedCell: 'seit dem Vortag geändert',
		newRow: 'neue Zeile',
		was: 'vorher {value}',
		onlyChanged: 'Nur Zeilen mit Änderungen'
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
		pageid: 'Page-ID',
		transaction: 'Transaktion',
		rowsPerStatement: 'Zeilen pro INSERT',
		oneRow: '1',
		wholeTable: 'ganze Tabelle'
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
		'no-page-id':
			'{team}: Die API kennt keine Seite mit diesem Titel, also hat das Team keine Page-ID, und seine Zeilen bleiben aus dem Laden draußen.',
		'no-page-ids':
			'Keine Page-IDs: Die API-Anfrage bekam keine Antwort, also kann kein Team geladen werden.',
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
		'rows-not-inserted': '{table}: {n} von {of} Zeilen nicht geschrieben (kein passendes Team).',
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

/**
 * "https://en.wikipedia.org/wiki/New_England_Patriots" → "New England Patriots"; an API request →
 * "Wikipedia API (32 titles)".
 */
export function pageName(url: string, L: Text): string {
	if (url.includes('/w/api.php?')) {
		const titles = new URLSearchParams(url.split('?')[1]).get('titles');
		return fill(L.fetchDetail.api, { n: titles ? titles.split('|').length : 0 });
	}
	return decodeURIComponent(url.split('/wiki/')[1] ?? url).replace(/_/g, ' ');
}

export function describeLog(entry: LogEntry, L: Text): string {
	const template = L.log[entry.code];
	if (!template) return fill(L.unknownCode, { code: entry.code });
	const p = entry.params ?? {};
	const action = typeof p.action === 'string' ? L.actions[p.action as RuleAction] : undefined;
	return fill(template, {
		...p,
		page: typeof p.url === 'string' ? pageName(p.url, L) : undefined,
		action
	});
}

export function toggleName(toggle: ToggleId, L: Text): string {
	return L.nodes[toggle].label;
}
