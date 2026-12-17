import type { Tables } from '#lib/etl/types.ts';

export interface Row {
	team_name: string;
	conference: string | null;
	head_coach: string | null;
	league_championships: number | null;
}

/** One row per team: the columns the five checks look at, from three of the four tables. */
export function rowsOf(t: Tables): Row[] {
	return t.teams.map(({ team_name }) => ({
		team_name,
		conference: t.conferences.find((r) => r.team_name === team_name)?.conference ?? null,
		head_coach: t.personnel.find((r) => r.team_name === team_name)?.head_coach ?? null,
		league_championships:
			t.championships.find((r) => r.team_name === team_name)?.league_championships ?? null
	}));
}

const py = (v: string | number | null) =>
	v === null ? 'None' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "\\'")}'`;

export const python = ({ rows, day }: { rows: Row[]; day: string }) => {
	const data = rows.length
		? `[\n${rows
				.map(
					(r) =>
						`    (${[r.team_name, r.conference, r.head_coach, r.league_championships].map(py).join(', ')}),`
				)
				.join('\n')}\n]`
		: '[]';
	return `import pandas as pd

# The rows the pipeline is about to load on ${day}
rows = ${data}
df = pd.DataFrame(rows, columns=['team_name', 'conference', 'head_coach', 'league_championships'])
league = df['league_championships'].astype('Int64')

# Table checks: one answer for the whole batch
print(f"{'count':<10}", 'pass' if len(df) == 32 else 'FAIL', f'({len(df)} rows)')
print(f"{'aggregate':<10}", 'pass' if league.sum() > 0 else 'FAIL', f'(sum {league.sum()})')

# Row checks: a mask that marks the rows breaking the rule
row_checks = {
    'not null': df['head_coach'].isna(),
    'allowed': ~df['conference'].isin(['AFC', 'NFC']),
    'range': (league.notna() & ~league.between(0, 50)).fillna(False).astype(bool),
}
for name, bad in row_checks.items():
    print(f'{name:<10}', 'FAIL' if bad.any() else 'pass', f'({bad.sum()} of {len(df)} rows)')
    for i, row in df[bad].head(2).iterrows():
        print('   ', row['team_name'], '|', row['conference'], '|', row['head_coach'], '|', league[i])
`;
};
