import { CHANGES, SHOWN } from './example.ts';

export interface Params {
	day: string;
}

const py = (v: string | null) => (v === null ? 'None' : `'${v.replaceAll("'", "\\'")}'`);

export const python = ({ day }: Params) => `import pandas as pd

# The personnel rows of three teams, one row per change, as the load keeps them
df = pd.DataFrame([
${CHANGES.filter((r) => (SHOWN as readonly string[]).includes(r[0]))
	.map((r) => `    (${[r[0], r[1], r[4], r[5]].map(py).join(', ')}),`)
	.join('\n')}
], columns=['team_name', 'extraction_date', 'head_coach', 'general_manager'])
df['extraction_date'] = pd.to_datetime(df['extraction_date'])

# Each version is valid from its own date until the next version of the same team arrives
df = df.sort_values(['team_name', 'extraction_date'])
df['valid_from'] = df['extraction_date']
df['valid_to'] = df.groupby('team_name')['extraction_date'].shift(-1)
df['is_current'] = df['valid_to'].isna()
print(df[['team_name', 'head_coach', 'valid_from', 'valid_to', 'is_current']].to_string(index=False))

day = pd.Timestamp('${day}')
as_of = df[(df['valid_from'] <= day) & (df['valid_to'].isna() | (day < df['valid_to']))]
print()
print('As of', day.date())
print(as_of[['team_name', 'head_coach', 'general_manager']].to_string(index=False))
`;
