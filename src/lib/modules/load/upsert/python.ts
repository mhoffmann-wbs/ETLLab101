import { BEFORE, INCOMING, TEAM, type Variant } from './example.ts';

export interface Params {
	variant: Variant;
}

const py = (v: string | null) => (v === null ? 'None' : `'${v.replaceAll("'", "\\'")}'`);

/** The SQLite text of each variant, run from the staging table. */
const SQL: Record<Variant, string> = {
	insert: `INSERT INTO teams (team_name, stadium, website)
SELECT team_name, stadium, website FROM staging`,
	ignore: `INSERT INTO teams (team_name, stadium, website)
SELECT team_name, stadium, website FROM staging WHERE true
ON CONFLICT (team_name) DO NOTHING`,
	update: `INSERT INTO teams (team_name, stadium, website)
SELECT team_name, stadium, website FROM staging WHERE true
ON CONFLICT (team_name) DO UPDATE SET
  stadium = excluded.stadium,
  website = excluded.website`,
	replace: `INSERT OR REPLACE INTO teams (team_name, stadium, website)
SELECT team_name, stadium, website FROM staging`
};

export const python = ({ variant }: Params) => `import sqlite3
import pandas as pd

con = sqlite3.connect(':memory:')
con.execute("""CREATE TABLE teams (
  team_id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_name VARCHAR(255) NOT NULL UNIQUE,
  stadium VARCHAR(255), mascot VARCHAR(255), website VARCHAR(255))""")
con.executemany('INSERT INTO teams (team_name, stadium, mascot, website) VALUES (?, ?, ?, ?)', [
${BEFORE.map((r) => `    (${[r.team_name, r.stadium, r.mascot, r.website].map(py).join(', ')}),`).join('\n')}
])

# to_sql only appends or replaces whole tables: write the new rows to a staging table,
# then let one SQL statement merge them into teams
new = pd.DataFrame({'team_name': [${py(TEAM)}], 'stadium': [${py(INCOMING.stadium)}],
                    'website': [${py(INCOMING.website)}]})
new.to_sql('staging', con, if_exists='replace', index=False)

try:
    with con:
        con.execute("""${SQL[variant]}""")
except sqlite3.IntegrityError as e:
    print('IntegrityError:', e)

print(pd.read_sql("SELECT team_id, stadium, mascot, website FROM teams WHERE team_name = ${py(TEAM)}", con)
      .to_string(index=False))
`;
