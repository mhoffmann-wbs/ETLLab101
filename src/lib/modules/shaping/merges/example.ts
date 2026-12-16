// The teams table of the NFL page as it was on 2026-12-01 (static/snapshots/2026-12-01/, Wikipedia,
// CC BY-SA 4.0): conference, division and the team cell's text as it is, marks included (* and †
// are footnote signs of the page's legend). merges.test.ts regenerates TABLE_ROWS from the snapshot.

import { cleanTeamName } from '#lib/etl/extract/teamsTable.ts';

export const DAY = '2026-12-01';

export type TableRow = readonly [conference: string, division: string, team_name: string];

export const TABLE_ROWS: TableRow[] = [
	['AFC', 'East', 'Buffalo Bills'],
	['AFC', 'East', 'Miami Dolphins'],
	['AFC', 'East', 'New England Patriots'],
	['AFC', 'East', 'New York Jets'],
	['AFC', 'North', 'Baltimore Ravens'],
	['AFC', 'North', 'Cincinnati Bengals'],
	['AFC', 'North', 'Cleveland Browns'],
	['AFC', 'North', 'Pittsburgh Steelers'],
	['AFC', 'South', 'Houston Texans'],
	['AFC', 'South', 'Indianapolis Colts*'],
	['AFC', 'South', 'Jacksonville Jaguars'],
	['AFC', 'South', 'Tennessee Titans*'],
	['AFC', 'West', 'Denver Broncos'],
	['AFC', 'West', 'Kansas City Chiefs*'],
	['AFC', 'West', 'Las Vegas Raiders*'],
	['AFC', 'West', 'Los Angeles Chargers*'],
	['NFC', 'East', 'Dallas Cowboys'],
	['NFC', 'East', 'New York Giants'],
	['NFC', 'East', 'Philadelphia Eagles'],
	['NFC', 'East', 'Washington Commanders*'],
	['NFC', 'North', 'Chicago Bears*†'],
	['NFC', 'North', 'Detroit Lions*'],
	['NFC', 'North', 'Green Bay Packers'],
	['NFC', 'North', 'Minnesota Vikings'],
	['NFC', 'South', 'Atlanta Falcons'],
	['NFC', 'South', 'Carolina Panthers'],
	['NFC', 'South', 'New Orleans Saints'],
	['NFC', 'South', 'Tampa Bay Buccaneers'],
	['NFC', 'West', 'Arizona Cardinals*†'],
	['NFC', 'West', 'Los Angeles Rams*'],
	['NFC', 'West', 'San Francisco 49ers'],
	['NFC', 'West', 'Seattle Seahawks']
];

/** The `teams` table after the load: ids in page order, names cleaned when the URLs were built. */
export const TEAMS: { team_id: number; team_name: string }[] = TABLE_ROWS.map(([, , name], i) => ({
	team_id: i + 1,
	team_name: cleanTeamName(name)
}));

export const hows = ['inner', 'left', 'right', 'outer'] as const;
export type How = (typeof hows)[number];

export type Indicator = 'both' | 'left_only' | 'right_only';

/** One row of `pd.merge(conferences_df, teams_df, on='team_name', how=…, indicator=True)`. */
export interface Merged {
	conference: string | null;
	division: string | null;
	team_name: string;
	team_id: number | null;
	_merge: Indicator;
}

/** The merge, in pandas' row order. */
export function merge(how: How, clean: boolean): Merged[] {
	const left = TABLE_ROWS.map(([conference, division, name]) => ({
		conference,
		division,
		team_name: clean ? cleanTeamName(name) : name
	}));
	const ids = new Map(TEAMS.map((t) => [t.team_name, t.team_id]));
	const names = new Set(left.map((l) => l.team_name));
	const out: Merged[] = [];
	for (const l of left) {
		const id = ids.get(l.team_name) ?? null;
		if (id === null && (how === 'inner' || how === 'right')) continue;
		out.push({ ...l, team_id: id, _merge: id === null ? 'left_only' : 'both' });
	}
	if (how === 'right' || how === 'outer') {
		for (const t of TEAMS) {
			if (names.has(t.team_name)) continue;
			out.push({
				conference: null,
				division: null,
				team_name: t.team_name,
				team_id: t.team_id,
				_merge: 'right_only'
			});
		}
	}
	// pandas keeps the right frame's order in a right merge and sorts the keys in an outer one
	if (how === 'right') out.sort((a, b) => (a.team_id ?? 0) - (b.team_id ?? 0));
	if (how === 'outer')
		out.sort((a, b) => (a.team_name < b.team_name ? -1 : a.team_name > b.team_name ? 1 : 0));
	return out;
}

export interface Counts {
	rows: number;
	both: number;
	left_only: number;
	right_only: number;
}

export function counts(rows: Merged[]): Counts {
	return {
		rows: rows.length,
		both: rows.filter((r) => r._merge === 'both').length,
		left_only: rows.filter((r) => r._merge === 'left_only').length,
		right_only: rows.filter((r) => r._merge === 'right_only').length
	};
}

const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;

/** The two frames as tables: `nfl_table` (names as on the page) and `teams_loaded`. */
export function setupSql(clean: boolean): string {
	const left = TABLE_ROWS.map(
		([c, d, n]) => `  (${quote(c)}, ${quote(d)}, ${quote(clean ? cleanTeamName(n) : n)})`
	).join(',\n');
	const right = TEAMS.map((t) => `  (${t.team_id}, ${quote(t.team_name)})`).join(',\n');
	return `DROP TABLE IF EXISTS nfl_table;
DROP TABLE IF EXISTS teams_loaded;
CREATE TABLE nfl_table (conference TEXT, division TEXT, team_name TEXT);
INSERT INTO nfl_table (conference, division, team_name) VALUES
${left};
CREATE TABLE teams_loaded (team_id INTEGER, team_name TEXT);
INSERT INTO teams_loaded (team_id, team_name) VALUES
${right};`;
}

/** The SQL twin of the merge: JOIN for inner, LEFT JOIN for left. */
export function querySql(how: 'inner' | 'left'): string {
	return `SELECT COUNT(*) AS merged_rows,
  COUNT(t.team_id) AS with_team_id
FROM nfl_table n
${how === 'inner' ? 'JOIN' : 'LEFT JOIN'} teams_loaded t ON t.team_name = n.team_name;`;
}
