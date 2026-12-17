import type { Localized } from '#lib/i18n/langs.ts';
import type { Dialect } from '../types.ts';

/**
 * Where the three dialects differ. Each entry shows the same idea in every dialect plus a short note.
 * Versions in the app: PostgreSQL 19 (PGlite 0.6), SQLite 3.54 (sql.js 1.17). MySQL notes assume 8.0.31+.
 */
export interface DialectFeature {
	title: Localized;
	syntax: Record<Dialect, string>;
	note: Localized;
}

export const features = {
	concat: {
		title: { en: 'Joining strings', de: 'Texte verbinden' },
		syntax: {
			postgres: "name || ' (' || country || ')'",
			sqlite: "name || ' (' || country || ')'",
			mysql: "CONCAT(name, ' (', country, ')')"
		},
		note: {
			en: 'In MySQL, || means OR by default, so use CONCAT(). CONCAT() also works in PostgreSQL and SQLite.',
			de: 'In MySQL bedeutet || standardmäßig OR, nimm dort CONCAT(). CONCAT() funktioniert auch in PostgreSQL und SQLite.'
		}
	},
	quoteIdentifier: {
		title: { en: 'Quoting names', de: 'Namen in Anführungszeichen' },
		syntax: {
			postgres: 'SELECT "order" FROM t',
			sqlite: 'SELECT "order" FROM t',
			mysql: 'SELECT `order` FROM t'
		},
		note: {
			en: 'Double quotes mark a column or table name in PostgreSQL and SQLite. MySQL uses backticks. Single quotes are always for text values.',
			de: 'Doppelte Anführungszeichen kennzeichnen in PostgreSQL und SQLite einen Spalten- oder Tabellennamen. MySQL nutzt Backticks. Einfache Anführungszeichen sind immer für Textwerte.'
		}
	},
	autoId: {
		title: { en: 'Automatic IDs', de: 'Automatische IDs' },
		syntax: {
			postgres: 'id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY',
			sqlite: 'id INTEGER PRIMARY KEY',
			mysql: 'id INT AUTO_INCREMENT PRIMARY KEY'
		},
		note: {
			en: 'Each dialect has its own way to number new rows. In SQLite, any INTEGER PRIMARY KEY column gets numbered automatically.',
			de: 'Jeder Dialekt nummeriert neue Zeilen auf seine Weise. In SQLite wird jede Spalte INTEGER PRIMARY KEY automatisch nummeriert.'
		}
	},
	currentDate: {
		title: { en: "Today's date", de: 'Das heutige Datum' },
		syntax: {
			postgres: 'CURRENT_DATE',
			sqlite: "date('now')",
			mysql: 'CURDATE()'
		},
		note: {
			en: "CURRENT_DATE works in all three. SQLite returns it as text such as '2024-05-01' because it has no date type.",
			de: "CURRENT_DATE funktioniert in allen dreien. SQLite liefert es als Text wie '2024-05-01', weil es keinen Datumstyp hat."
		}
	},
	castInt: {
		title: {
			en: 'Turning a decimal into a whole number',
			de: 'Eine Dezimalzahl in eine ganze Zahl umwandeln'
		},
		syntax: {
			postgres: 'CAST(14.90 AS INTEGER)  -- 15',
			sqlite: 'CAST(14.90 AS INTEGER)  -- 14',
			mysql: 'CAST(14.90 AS SIGNED)  -- 15'
		},
		note: {
			en: 'PostgreSQL and MySQL round to the nearest whole number. SQLite cuts the decimals off. MySQL writes SIGNED instead of INTEGER in CAST.',
			de: 'PostgreSQL und MySQL runden auf die nächste ganze Zahl. SQLite schneidet die Nachkommastellen ab. MySQL schreibt in CAST SIGNED statt INTEGER.'
		}
	},
	nullSafeEqual: {
		title: { en: 'Comparing with NULL as a value', de: 'Vergleichen mit NULL als Wert' },
		syntax: {
			postgres: "city IS DISTINCT FROM 'Berlin'",
			sqlite: "city IS DISTINCT FROM 'Berlin'",
			mysql: "NOT (city <=> 'Berlin')"
		},
		note: {
			en: 'IS DISTINCT FROM works like <>, but treats NULL as an ordinary value: it gives TRUE or FALSE, never NULL. SQLite also lets you write IS NOT. MySQL has the operator <=> for "equal, NULL included" instead.',
			de: 'IS DISTINCT FROM funktioniert wie <>, behandelt NULL aber wie einen normalen Wert: Das Ergebnis ist TRUE oder FALSE, nie NULL. SQLite erlaubt auch IS NOT. MySQL hat stattdessen den Operator <=> für „gleich, NULL eingeschlossen“.'
		}
	},
	upsert: {
		title: { en: 'Insert or update (upsert)', de: 'Einfügen oder aktualisieren (Upsert)' },
		syntax: {
			postgres: 'INSERT … ON CONFLICT (team_name) DO UPDATE SET city = EXCLUDED.city',
			sqlite: 'INSERT … ON CONFLICT (team_name) DO UPDATE SET city = excluded.city',
			mysql: 'INSERT … AS new ON DUPLICATE KEY UPDATE city = new.city'
		},
		note: {
			en: 'PostgreSQL and SQLite share the ON CONFLICT syntax. MySQL uses ON DUPLICATE KEY UPDATE.',
			de: 'PostgreSQL und SQLite teilen sich die Syntax ON CONFLICT. MySQL nutzt ON DUPLICATE KEY UPDATE.'
		}
	},
	returning: {
		title: {
			en: 'Get the changed rows back (RETURNING)',
			de: 'Geänderte Zeilen zurückbekommen (RETURNING)'
		},
		syntax: {
			postgres:
				"UPDATE teams SET city = 'Las Vegas' WHERE team_id = 3 RETURNING team_id, team_name",
			sqlite: "UPDATE teams SET city = 'Las Vegas' WHERE team_id = 3 RETURNING team_id, team_name",
			mysql: '(no RETURNING: run a SELECT afterwards)'
		},
		note: {
			en: 'PostgreSQL and SQLite can return the rows an INSERT, UPDATE or DELETE touched. MySQL has no RETURNING.',
			de: 'PostgreSQL und SQLite können die Zeilen zurückgeben, die ein INSERT, UPDATE oder DELETE berührt hat. MySQL kennt kein RETURNING.'
		}
	},
	updateCount: {
		title: { en: 'Rows reported by UPDATE', de: 'Von UPDATE gemeldete Zeilen' },
		syntax: {
			postgres: 'UPDATE 3  (every row WHERE found)',
			sqlite: '3 rows changed  (every row WHERE found)',
			mysql: 'Rows matched: 3  Changed: 1  (only rows whose values change)'
		},
		note: {
			en: 'If a row gets the value it already has, PostgreSQL and SQLite still count it. MySQL counts only rows whose values really change.',
			de: 'Bekommt eine Zeile den Wert, den sie schon hat, zählen PostgreSQL und SQLite sie trotzdem. MySQL zählt nur Zeilen, deren Werte sich wirklich ändern.'
		}
	},
	typeCheck: {
		title: {
			en: 'A value that doesn’t fit the column',
			de: 'Ein Wert, der nicht zur Spalte passt'
		},
		syntax: {
			postgres: "UPDATE teams SET established_year = 'unknown'  → error",
			sqlite: "UPDATE teams SET established_year = 'unknown'  → stores the text 'unknown'",
			mysql: "UPDATE teams SET established_year = 'unknown'  → error (strict mode)"
		},
		note: {
			en: 'PostgreSQL and MySQL reject a value that can’t be converted to the column type, and round numbers to the column’s decimals. SQLite stores the value as it is.',
			de: 'PostgreSQL und MySQL lehnen einen Wert ab, der sich nicht in den Spaltentyp umwandeln lässt, und runden Zahlen auf die Nachkommastellen der Spalte. SQLite speichert den Wert so, wie er ist.'
		}
	},
	varcharLength: {
		title: { en: 'VARCHAR(n) and too long text', de: 'VARCHAR(n) und zu langer Text' },
		syntax: {
			postgres: "INSERT 'abcd' into VARCHAR(3)  → error: value too long",
			sqlite: "INSERT 'abcd' into VARCHAR(3)  → stores 'abcd'",
			mysql: "INSERT 'abcd' into VARCHAR(3)  → error: Data too long (strict mode)"
		},
		note: {
			en: 'PostgreSQL and MySQL reject text longer than VARCHAR(n) allows. SQLite ignores the length.',
			de: 'PostgreSQL und MySQL lehnen Text ab, der länger ist, als VARCHAR(n) erlaubt. SQLite ignoriert die Länge.'
		}
	},
	foreignKeyCheck: {
		title: { en: 'Are foreign keys checked?', de: 'Werden Fremdschlüssel geprüft?' },
		syntax: {
			postgres: 'always',
			sqlite: 'PRAGMA foreign_keys = ON;  (per connection; off by default)',
			mysql: 'always (InnoDB tables)'
		},
		note: {
			en: 'SQLite only checks foreign keys after PRAGMA foreign_keys = ON, for every new connection. This app switches it on.',
			de: 'SQLite prüft Fremdschlüssel nur nach PRAGMA foreign_keys = ON, bei jeder neuen Verbindung. Diese App schaltet es ein.'
		}
	},
	startTransaction: {
		title: { en: 'Starting a transaction', de: 'Eine Transaktion beginnen' },
		syntax: {
			postgres: 'BEGIN; … COMMIT;',
			sqlite: 'BEGIN; … COMMIT;',
			mysql: 'START TRANSACTION; … COMMIT;'
		},
		note: {
			en: 'All three run every statement in its own transaction until you start one (autocommit). PostgreSQL and MySQL accept both BEGIN and START TRANSACTION; SQLite only knows BEGIN. MySQL prefers START TRANSACTION because BEGIN also starts a block in its stored procedures. END works like COMMIT in PostgreSQL and SQLite.',
			de: 'Alle drei führen jede Anweisung in einer eigenen Transaktion aus, bis du eine beginnst (Autocommit). PostgreSQL und MySQL verstehen BEGIN und START TRANSACTION, SQLite nur BEGIN. MySQL bevorzugt START TRANSACTION, weil BEGIN in seinen Stored Procedures auch einen Block einleitet. END wirkt in PostgreSQL und SQLite wie COMMIT.'
		}
	},
	errorInTransaction: {
		title: { en: 'An error inside a transaction', de: 'Ein Fehler in einer Transaktion' },
		syntax: {
			postgres: '-- after an error: only ROLLBACK',
			sqlite: '-- after an error: COMMIT or ROLLBACK',
			mysql: '-- after an error: COMMIT or ROLLBACK'
		},
		note: {
			en: 'When a statement fails inside a transaction, PostgreSQL marks the whole transaction as failed: it refuses every further statement, and COMMIT turns into ROLLBACK. SQLite and MySQL undo only the failed statement and keep the transaction open, so you decide whether to commit the rest.',
			de: 'Schlägt eine Anweisung in einer Transaktion fehl, markiert PostgreSQL die ganze Transaktion als gescheitert: Es lehnt jede weitere Anweisung ab, und COMMIT wird zu ROLLBACK. SQLite und MySQL machen nur die fehlgeschlagene Anweisung rückgängig und lassen die Transaktion offen, du entscheidest also, ob der Rest gespeichert wird.'
		}
	},
	strayCommands: {
		title: {
			en: 'COMMIT without a transaction, BEGIN inside one',
			de: 'COMMIT ohne Transaktion, BEGIN mittendrin'
		},
		syntax: {
			postgres: 'COMMIT;  -- WARNING: there is no transaction in progress',
			sqlite: 'COMMIT;  -- error: no transaction is active',
			mysql: 'COMMIT;  -- nothing happens'
		},
		note: {
			en: 'PostgreSQL only warns about a COMMIT or ROLLBACK without a transaction and about a second BEGIN inside one. SQLite refuses both with an error. MySQL ignores a stray COMMIT, but a second START TRANSACTION first commits the open transaction, silently.',
			de: 'PostgreSQL warnt bei COMMIT oder ROLLBACK ohne Transaktion und bei einem zweiten BEGIN in einer offenen nur. SQLite lehnt beides mit einem Fehler ab. MySQL ignoriert ein überzähliges COMMIT, aber ein zweites START TRANSACTION speichert zuerst die offene Transaktion, ohne Meldung.'
		}
	},
	transactionalDdl: {
		title: { en: 'CREATE TABLE inside a transaction', de: 'CREATE TABLE in einer Transaktion' },
		syntax: {
			postgres: 'BEGIN; CREATE TABLE gifts (…); ROLLBACK;  -- gone',
			sqlite: 'BEGIN; CREATE TABLE gifts (…); ROLLBACK;  -- gone',
			mysql: 'START TRANSACTION; CREATE TABLE gifts (…); ROLLBACK;  -- stays'
		},
		note: {
			en: 'In PostgreSQL and SQLite, CREATE, ALTER and DROP are part of the transaction, and ROLLBACK undoes them. In MySQL each of them commits the open transaction first and can’t be rolled back.',
			de: 'In PostgreSQL und SQLite gehören CREATE, ALTER und DROP zur Transaktion, und ROLLBACK macht sie rückgängig. In MySQL speichert jede dieser Anweisungen zuerst die offene Transaktion und lässt sich nicht zurückrollen.'
		}
	},
	multiRowInsert: {
		title: { en: 'Several rows in one INSERT', de: 'Mehrere Zeilen in einem INSERT' },
		syntax: {
			postgres: "INSERT INTO teams (team_name) VALUES ('Buffalo Bills'), ('Miami Dolphins')",
			sqlite: "INSERT INTO teams (team_name) VALUES ('Buffalo Bills'), ('Miami Dolphins')",
			mysql: "INSERT INTO teams (team_name) VALUES ('Buffalo Bills'), ('Miami Dolphins')"
		},
		note: {
			en: 'The same in all three: a list of rows after VALUES. The statement is all or nothing, even without a transaction: if one row breaks a constraint, none of its rows is written.',
			de: 'In allen dreien gleich: eine Liste von Zeilen nach VALUES. Die Anweisung gilt ganz oder gar nicht, auch ohne Transaktion: Verletzt eine Zeile einen Constraint, wird keine ihrer Zeilen geschrieben.'
		}
	},
	valuesTable: {
		title: {
			en: 'A list of rows as a table (VALUES)',
			de: 'Eine Liste von Zeilen als Tabelle (VALUES)'
		},
		syntax: {
			postgres:
				"SELECT * FROM (VALUES ('Buffalo Bills', 2), ('Miami Dolphins', NULL)) AS v  -- column1, column2",
			sqlite:
				"SELECT * FROM (VALUES ('Buffalo Bills', 2), ('Miami Dolphins', NULL)) AS v  -- column1, column2",
			mysql:
				"SELECT * FROM (VALUES ROW('Buffalo Bills', 2), ROW('Miami Dolphins', NULL)) AS v  -- column_0, column_1"
		},
		note: {
			en: 'PostgreSQL and SQLite name the columns column1, column2 …; MySQL needs ROW(…) for each row and names them column_0, column_1 … PostgreSQL types a column by its values: a column of only NULLs becomes text, so CAST it before it goes into an INT column.',
			de: 'PostgreSQL und SQLite nennen die Spalten column1, column2 …; MySQL braucht ROW(…) für jede Zeile und nennt sie column_0, column_1 … PostgreSQL bestimmt den Typ einer Spalte aus ihren Werten: Eine Spalte nur aus NULL wird text, also wandle sie mit CAST um, bevor sie in eine INT-Spalte geht.'
		}
	},
	checkConstraint: {
		title: { en: 'CHECK constraints', de: 'CHECK-Constraints' },
		syntax: {
			postgres: 'league_championships INT CHECK (league_championships BETWEEN 0 AND 100)',
			sqlite: 'league_championships INT CHECK (league_championships BETWEEN 0 AND 100)',
			mysql: 'league_championships INT CHECK (league_championships BETWEEN 0 AND 100)'
		},
		note: {
			en: 'All three reject a row that makes the condition false (MySQL from 8.0.16; before that it read CHECK and ignored it). NULL makes the condition unknown, not false, so a NULL passes.',
			de: 'Alle drei lehnen eine Zeile ab, für die die Bedingung falsch ist (MySQL ab 8.0.16; davor las es CHECK und ignorierte es). Mit NULL ist die Bedingung unbekannt, nicht falsch, also kommt NULL durch.'
		}
	},
	savepoints: {
		title: { en: 'Savepoints', de: 'Sicherungspunkte' },
		syntax: {
			postgres: 'SAVEPOINT s; … ROLLBACK TO SAVEPOINT s;',
			sqlite: 'SAVEPOINT s; … ROLLBACK TO SAVEPOINT s;',
			mysql: 'SAVEPOINT s; … ROLLBACK TO SAVEPOINT s;'
		},
		note: {
			en: 'The same in all three. ROLLBACK TO SAVEPOINT undoes what came after the savepoint and keeps the transaction open; in PostgreSQL it also clears a failed state. In PostgreSQL a savepoint needs a transaction; in SQLite a SAVEPOINT outside one starts a transaction.',
			de: 'In allen dreien gleich. ROLLBACK TO SAVEPOINT macht rückgängig, was nach dem Sicherungspunkt kam, und lässt die Transaktion offen; in PostgreSQL hebt es auch einen gescheiterten Zustand auf. In PostgreSQL braucht ein Sicherungspunkt eine Transaktion; in SQLite beginnt ein SAVEPOINT außerhalb einer Transaktion eine.'
		}
	}
} satisfies Record<string, DialectFeature>;

export type FeatureId = keyof typeof features;
