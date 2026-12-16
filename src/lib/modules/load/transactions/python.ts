import { NEW, OLD, TEAM } from './example.ts';

export interface Params {
	transaction: boolean;
	/** How many of the three statements run before the connection drops (3: it holds). */
	stop: number;
}

const py = (v: string | number | null) =>
	v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "''")}'`;

export const python = ({ transaction, stop }: Params) => {
	const tx = transaction;
	const body = tx
		? `try:
    con.execute('BEGIN')
    load(con, stop=${stop})
    con.execute('COMMIT')
    print('committed')
except ConnectionError as e:
    con.execute('ROLLBACK')
    print(e, '-> rolled back')`
		: `try:
    load(con, stop=${stop})
    print('all statements ran')
except ConnectionError as e:
    print(e)`;
	return `import sqlite3

# isolation_level=None: every statement commits on its own, unless you BEGIN a transaction
con = sqlite3.connect(':memory:', isolation_level=None)
con.executescript("""
CREATE TABLE teams (team_id INTEGER PRIMARY KEY, team_name TEXT, stadium TEXT);
CREATE TABLE personnel (personnel_id INTEGER PRIMARY KEY, team_id INT, head_coach TEXT);
CREATE TABLE championships (team_id INT PRIMARY KEY, conference_championships INT);
INSERT INTO teams VALUES (3, ${py(TEAM)}, ${py(OLD.stadium)});
INSERT INTO personnel (team_id, head_coach) VALUES (3, ${py(OLD.head_coach)});
INSERT INTO championships VALUES (3, ${py(OLD.conference_championships)});
""")

# The Patriots' part of the load of 2026-12-01, in the pipeline's table order
STATEMENTS = [
    "UPDATE teams SET stadium = ${py(NEW.stadium)} WHERE team_id = 3",
    "INSERT INTO personnel (team_id, head_coach) VALUES (3, ${py(NEW.head_coach)})",
    "UPDATE championships SET conference_championships = ${NEW.conference_championships} WHERE team_id = 3",
]

def load(con, stop):
    for i, sql in enumerate(STATEMENTS):
        if i == stop:
            raise ConnectionError(f'connection dropped after {i} statements')
        con.execute(sql)

${body}

print(con.execute("""SELECT t.stadium, c.conference_championships,
  (SELECT head_coach FROM personnel ORDER BY personnel_id DESC LIMIT 1)
FROM teams t JOIN championships c USING (team_id)""").fetchone())
`;
};
