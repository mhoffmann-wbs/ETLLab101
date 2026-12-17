import { CHAMPIONSHIPS, CHECK, GLUED_LEAGUE } from './example.ts';

export interface Params {
	batch: number;
	glued: boolean;
}

const py = (v: string | number | null) =>
	v === null ? 'None' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "\\'")}'`;

export const python = ({ batch, glued }: Params) => {
	const rows = CHAMPIONSHIPS.map(([team, league, conf, div]) => {
		const l = glued ? (GLUED_LEAGUE[team] ?? league) : league;
		return `    (${[team, l, conf, div].map(py).join(', ')}),`;
	}).join('\n');
	return `import sqlite3
import pandas as pd

# championships of the run of 2026-12-01${glued ? ', read from the glued text (the 62001 bug)' : ''}
df = pd.DataFrame([
${rows}
], columns=['team_name', 'league_championships', 'conference_championships', 'division_championships'])

def load(method, chunksize):
    con = sqlite3.connect(':memory:')
    con.execute("""CREATE TABLE championships (
      team_name TEXT PRIMARY KEY,
      league_championships INT ${CHECK},
      conference_championships INT,
      division_championships INT)""")
    inserts = []  # every INSERT the database runs
    con.set_trace_callback(lambda sql: inserts.append(sql) if sql.startswith('INSERT') else None)
    try:
        df.to_sql('championships', con, if_exists='append', index=False,
                  method=method, chunksize=chunksize)
    except Exception:
        print('a row broke the CHECK: to_sql rolled back its transaction')
    rows = con.execute('SELECT COUNT(*) FROM championships').fetchone()[0]
    print(f'{method or "executemany"}, chunksize={chunksize}: {len(inserts)} INSERTs, {rows} rows in the table')

load(None, None)        # one prepared INSERT, executed once per row
load('multi', ${batch})${' '.repeat(Math.max(1, 6 - String(batch).length))}# INSERT … VALUES (…), (…): ${batch} row${batch === 1 ? '' : 's'} per statement
`;
};
