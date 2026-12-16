import type { Strategy } from './example.ts';

export interface Params {
	/** The same four strategies as the lesson above. */
	strategy: Strategy;
}

const LOOKUP = `team_id = db.execute('SELECT team_id FROM teams WHERE team_name = ?', (team,)).fetchone()[0]`;
const ADD_PERSONNEL = `db.execute('INSERT INTO personnel (team_id, head_coach) VALUES (?, ?)', (team_id, coach))`;

const LOADS: Record<Strategy, string> = {
	append: `def load(rows):
    # Append: plain INSERTs, every run adds the rows again
    for team, coach in rows:
        db.execute('INSERT INTO teams (team_name) VALUES (?)', (team,))
        ${LOOKUP}
        ${ADD_PERSONNEL}
    db.commit()`,
	replace: `def load(rows):
    # Replace: empty the tables (children first), then insert everything again
    db.execute('DELETE FROM personnel')
    db.execute('DELETE FROM teams')
    for team, coach in rows:
        db.execute('INSERT INTO teams (team_name) VALUES (?)', (team,))
        ${LOOKUP}
        ${ADD_PERSONNEL}
    db.commit()`,
	'upsert-append': `def load(rows):
    # Upsert the team (the name is the key), but append a personnel row every run
    for team, coach in rows:
        db.execute('INSERT INTO teams (team_name) VALUES (?) ON CONFLICT(team_name) DO NOTHING', (team,))
        ${LOOKUP}
        ${ADD_PERSONNEL}
    db.commit()`,
	'upsert-changes': `def load(rows):
    # Upsert the team, and add a personnel row only when the coach differs from the latest one
    for team, coach in rows:
        db.execute('INSERT INTO teams (team_name) VALUES (?) ON CONFLICT(team_name) DO NOTHING', (team,))
        ${LOOKUP}
        latest = db.execute(
            'SELECT head_coach FROM personnel WHERE team_id = ? ORDER BY personnel_id DESC LIMIT 1',
            (team_id,),
        ).fetchone()
        if latest is None or latest[0] != coach:
            ${ADD_PERSONNEL}
    db.commit()`
};

export const python = ({ strategy }: Params) => `import sqlite3

db = sqlite3.connect(':memory:')
db.executescript("""
CREATE TABLE teams (
    team_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    team_name TEXT NOT NULL UNIQUE
);
CREATE TABLE personnel (
    personnel_id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id      INTEGER NOT NULL REFERENCES teams (team_id),
    head_coach   TEXT
);
""")

# Two real rows from the teams (as of 2026-12-01)
ROWS = [('New England Patriots', 'Mike Vrabel'), ('Buffalo Bills', 'Joe Brady')]

${LOADS[strategy]}

def state():
    teams = db.execute('SELECT COUNT(*) FROM teams').fetchone()[0]
    personnel = db.execute('SELECT COUNT(*) FROM personnel').fetchone()[0]
    ids = [r[0] for r in db.execute('SELECT team_id FROM teams ORDER BY team_id')]
    return f'teams={teams} personnel={personnel} team_ids={ids}'

for run in (1, 2, 3):
    try:
        load(ROWS)
        print(f'run {run}: ok,', state())
    except sqlite3.IntegrityError as e:
        db.rollback()
        print(f'run {run}: failed ({e}),', state())
`;
