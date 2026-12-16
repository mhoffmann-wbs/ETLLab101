import { RENAMES, ROWS, type Mode } from './example.ts';

export interface Params {
	mode: Mode;
}

const q = (s: string) => `'${s.replaceAll("'", "\\'")}'`;

export const python = ({ mode }: Params) => `import pandas as pd

# One row per daily run and franchise: the name on the NFL page that day and the head coach
df = pd.DataFrame([
${ROWS.map((r) => `    (${q(r.day)}, ${q(r.team_name)}, ${q(r.head_coach)}),`).join('\n')}
], columns=['day', 'team_name', 'head_coach'])

RENAMES = {
${Object.entries(RENAMES)
	.map(([a, b]) => `    ${q(a)}: ${q(b)},`)
	.join('\n')}
}
${mode === 'mapped' ? "df['team_name'] = df['team_name'].replace(RENAMES)\n" : ''}
teams = df.groupby('team_name', sort=False).agg(
    runs=('day', 'count'),
    first_day=('day', 'min'),
    coaches=('head_coach', lambda s: ' → '.join(dict.fromkeys(s))),
)
print(teams.to_string())
`;
