import type { ChampionshipInfo } from '#lib/etl/types.ts';

export interface Params {
	from: string;
	to: string;
	last: ChampionshipInfo[];
	today: ChampionshipInfo[];
}

const tuple = (r: ChampionshipInfo) =>
	`    (${[
		r.team_name,
		r.league_championships,
		r.conference_championships,
		r.division_championships
	]
		.map((v) =>
			v === null ? 'None' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "\\'")}'`
		)
		.join(', ')}),`;

export const python = ({ from, to, last, today }: Params) => `import hashlib

# championships: (team_name, league, conference, division)
LAST = [  # the rows of ${from}
${last.map(tuple).join('\n')}
]
TODAY = [  # the rows of ${to}
${today.map(tuple).join('\n')}
]

def row_hash(row):
    return hashlib.sha256(repr(row).encode()).hexdigest()[:12]

# Saved after the last run: one hash per key (here computed from its rows)
last_hashes = {row[0]: row_hash(row[1:]) for row in LAST}
last_rows = {row[0]: row[1:] for row in LAST}

new = [row for row in TODAY if row[0] not in last_hashes]
changed = [row for row in TODAY if row[0] in last_hashes and row_hash(row[1:]) != last_hashes[row[0]]]

print(f'{len(changed)} changed, {len(new)} new, {len(TODAY) - len(changed) - len(new)} unchanged')
for team, *values in changed[:3]:
    print(f'  {team}: {last_rows[team]} -> {tuple(values)}')
for team, *values in new:
    print(f'  new: {team}')
`;
