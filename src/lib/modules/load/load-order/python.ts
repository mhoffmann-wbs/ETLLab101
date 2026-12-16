import { schemaScript } from '#lib/sql/dataset/index.ts';
import { DAY, TEAMS, type Table } from './example.ts';

export interface Params {
	order: Table[];
}

const py = (v: string | number) =>
	typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "\\'")}'`;

/** to_sql writes the team_id values the frames carry, like the `ids` style. */
export const python = ({ order }: Params) => `import sqlite3
import pandas as pd

con = sqlite3.connect(':memory:')
con.execute('PRAGMA foreign_keys = ON')  # SQLite checks foreign keys only when asked to
con.executescript("""
${schemaScript('sqlite')}
""")

# The rows of two teams; the transform numbered them 1 and 2
frames = {
    'teams': pd.DataFrame({'team_name': [${TEAMS.map((t) => py(t.team_name)).join(', ')}],
                          'stadium': [${TEAMS.map((t) => py(t.stadium)).join(', ')}]}),
    'conferences': pd.DataFrame({'team_id': [1, 2], 'conference': [${TEAMS.map((t) => py(t.conference)).join(', ')}],
                                'division': [${TEAMS.map((t) => py(t.division)).join(', ')}]}),
    'personnel': pd.DataFrame({'team_id': [1, 2], 'head_coach': [${TEAMS.map((t) => py(t.head_coach)).join(', ')}],
                              'extraction_date': ['${DAY}', '${DAY}']}),
    'championships': pd.DataFrame({'team_id': [1, 2],
                                  'league_championships': [${TEAMS.map((t) => t.league_championships).join(', ')}]}),
}

for table in [${order.map((t) => `'${t}'`).join(', ')}]:
    try:
        frames[table].to_sql(table, con, if_exists='append', index=False)
        print(f'{table}: {len(frames[table])} rows')
    except Exception as e:
        cause = e.__cause__ or e  # pandas wraps the database's own error
        print(f'{table}: {type(cause).__name__}: {cause}')

print(pd.read_sql("""SELECT (SELECT COUNT(*) FROM teams) AS teams,
       (SELECT COUNT(*) FROM conferences) AS conferences,
       (SELECT COUNT(*) FROM personnel) AS personnel,
       (SELECT COUNT(*) FROM championships) AS championships""", con).to_string(index=False))
`;
