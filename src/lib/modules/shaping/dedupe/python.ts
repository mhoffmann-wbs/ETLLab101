import { CALLS, tableRows, type Key, type Scenario } from './example.ts';

export interface Params {
	scenario: Scenario;
	key: Key;
}

/** The snippet keeps two teams, so the frame stays readable. */
export const PY_TEAMS = ['Kansas City Chiefs', 'New England Patriots'];

const py = (v: string | number | null) =>
	v === null ? 'None' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "\\'")}'`;

export const python = ({ scenario, key }: Params) => {
	const rows = tableRows(scenario).filter((r) => PY_TEAMS.includes(r.row[0]));
	return `import pandas as pd

# The personnel rows of two teams as pd.read_sql('SELECT … FROM personnel', engine) returns them
# (${scenario === 'history' ? 'five daily runs' : 'the run of 2026-12-01, twice'}; team_name joined in from teams)
df = pd.DataFrame([
${rows.map(({ personnel_id, row }) => `    (${[personnel_id, ...row].map(py).join(', ')}),`).join('\n')}
], columns=['personnel_id', 'team_name', 'extraction_date', 'owner', 'president', 'head_coach', 'general_manager'])

deduped = ${CALLS[key]}
print(len(df), 'rows,', len(deduped), 'kept')
print(deduped[['personnel_id', 'team_name', 'extraction_date', 'head_coach']].to_string(index=False))
`;
};
