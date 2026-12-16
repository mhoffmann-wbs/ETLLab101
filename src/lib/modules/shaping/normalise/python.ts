import { WIDE_COLUMNS, wideRows } from './example.ts';

export interface Params {
	/** Daily runs so far (1–5). */
	runs: number;
}

const py = (v: string | null) => (v === null ? 'None' : `'${v.replaceAll("'", "\\'")}'`);

export const python = ({ runs }: Params) => `import pandas as pd

PEOPLE = ['owner', 'president', 'head_coach', 'general_manager']

# What ${runs === 1 ? 'one daily run' : `${runs} daily runs`} extracted about two teams, one wide row per team and run
wide = pd.DataFrame([
${wideRows(runs)
	.map((r) => `    (${WIDE_COLUMNS.map((c) => py(r[c])).join(', ')}),`)
	.join('\n')}
], columns=${JSON.stringify(WIDE_COLUMNS).replaceAll('"', "'").replaceAll(',', ', ')})

# One row per team, with a surrogate key
teams = wide[['team_name']].drop_duplicates().reset_index(drop=True)
teams.insert(0, 'team_id', range(1, len(teams) + 1))

# One row per team: conference and division never changed
conferences = wide[['team_name', 'conference', 'division']].drop_duplicates().merge(teams)
conferences = conferences[['team_id', 'conference', 'division']]

# A row only when the people changed
personnel = wide.drop_duplicates(subset=['team_name'] + PEOPLE).merge(teams)
personnel = personnel[['team_id'] + PEOPLE + ['extraction_date']]

print('wide:', len(wide), 'rows | teams:', len(teams), '| conferences:', len(conferences), '| personnel:', len(personnel))
print(personnel[['team_id', 'head_coach', 'general_manager', 'extraction_date']].to_string(index=False))
`;
