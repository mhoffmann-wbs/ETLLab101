import { DAY } from './example.ts';

export interface Params {
	action: 'warn' | 'quarantine' | 'stop';
	/** The league counts of the batch, by team, as the glued run extracted them. */
	batch: { team: string; league: number | null }[];
}

const py = (v: string | number | null) =>
	v === null ? 'None' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "\\'")}'`;

export const python = ({ action, batch }: Params) => `import pandas as pd

ACTION = '${action}'  # 'warn', 'quarantine' or 'stop'
DAY = '${DAY}'

# The championship rows of ${DAY}, read as glued text
batch = pd.DataFrame([
${batch.map((r) => `    (${py(r.team)}, ${py(r.league)}),`).join('\n')}
], columns=['team_name', 'league_championships'])

bad = ~batch['league_championships'].between(0, 50)

if ACTION == 'stop' and bad.any():
    to_load = batch.iloc[0:0]
    print('stopped before the load:', int(bad.sum()), 'rows out of range')
elif ACTION == 'quarantine':
    held = batch[bad].assign(rule='championship_range', day=DAY)
    held.to_csv('quarantine.csv', index=False)  # the dead-letter file, kept for a replay
    to_load = batch[~bad]
    print(len(held), 'rows quarantined, first lines of quarantine.csv:')
    print(''.join(open('quarantine.csv').readlines()[:3]), end='')
else:
    to_load = batch
    print('warning:', int(bad.sum()), 'rows out of range, loaded anyway')

print(len(to_load), 'rows go to the load')
`;
