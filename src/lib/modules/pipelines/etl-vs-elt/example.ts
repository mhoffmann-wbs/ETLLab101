// The infobox rows of the four AFC East team pages as they were on 2024-09-01 (label and cell text,
// the first two columns of the raw table), from static/snapshots/2024-09-01/. Wikipedia, CC BY-SA 4.0.
// Found with the class finder on all four teams. etl-vs-elt.test.ts regenerates RAW_ROWS from the
// snapshots, so they are derived, not hand-edited.

import type { Cell } from '#lib/sql/types.ts';

export const DAY = '2024-09-01';
export const TEAMS = [
	'Buffalo Bills',
	'Miami Dolphins',
	'New England Patriots',
	'New York Jets'
] as const;

/** One row of the raw table: team_name, label, value. */
export type RawRow = readonly [team: string, label: string, value: string];

export const RAW_ROWS: RawRow[] = [
	['Buffalo Bills', 'Team colors', 'Royal blue, red, gray, white, navy blue'],
	['Buffalo Bills', 'Fight song', '" Shout "'],
	['Buffalo Bills', 'Mascot', 'Billy Buffalo'],
	['Buffalo Bills', 'Website', 'buffalobills.com'],
	['Buffalo Bills', 'Owner(s)', 'Terry Pegula Kim Pegula'],
	['Buffalo Bills', 'President', 'Terry Pegula'],
	['Buffalo Bills', 'General manager', 'Brandon Beane'],
	['Buffalo Bills', 'Head coach', 'Sean McDermott'],
	['Miami Dolphins', 'Team colors', 'Aqua, orange, white, marine blue'],
	['Miami Dolphins', 'Fight song', 'Miami Dolphins #1'],
	['Miami Dolphins', 'Mascot', 'T. D.'],
	['Miami Dolphins', 'Website', 'miamidolphins.com'],
	['Miami Dolphins', 'Owner(s)', 'Stephen M. Ross'],
	['Miami Dolphins', 'CEO', 'Tom Garfinkel'],
	['Miami Dolphins', 'President', 'Tom Garfinkel'],
	['Miami Dolphins', 'General manager', 'Chris Grier'],
	['Miami Dolphins', 'Head coach', 'Mike McDaniel'],
	['New England Patriots', 'Team colors', 'Nautical blue, red, new century silver, white'],
	['New England Patriots', 'Fight song', '" I\'m Shipping Up to Boston "'],
	['New England Patriots', 'Mascot', 'Pat Patriot'],
	['New England Patriots', 'Website', 'patriots.com'],
	['New England Patriots', 'Owner(s)', 'Robert Kraft'],
	['New England Patriots', 'CEO', 'Robert Kraft'],
	['New England Patriots', 'President', 'Jonathan Kraft'],
	['New England Patriots', 'General manager', 'Eliot Wolf'],
	['New England Patriots', 'Head coach', 'Jerod Mayo'],
	['New York Jets', 'Team colors', 'Legacy green, legacy white, legacy black'],
	['New York Jets', 'Website', 'newyorkjets.com'],
	['New York Jets', 'Owner(s)', 'Woody and Christopher Johnson'],
	['New York Jets', 'Chairman', 'Woody Johnson'],
	['New York Jets', 'CEO', 'Woody Johnson'],
	['New York Jets', 'President', 'Hymie Elhai'],
	['New York Jets', 'General manager', 'Joe Douglas'],
	['New York Jets', 'Head coach', 'Robert Saleh']
];

/** Requests of one full run: the NFL page and the 32 team pages. */
export const FULL_RUN_REQUESTS = 33;

const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;

/** Creates and fills `raw_infobox` (again, if it exists). Plain SQL, the same on every dialect. */
export function setupSql(): string {
	const values = RAW_ROWS.map((r) => `  (${r.map(quote).join(', ')})`).join(',\n');
	return `DROP TABLE IF EXISTS raw_infobox;
CREATE TABLE raw_infobox (team_name TEXT, label TEXT, value TEXT);
INSERT INTO raw_infobox (team_name, label, value) VALUES
${values};`;
}

/** The ELT transform: one row per team. `fixed` adds the labels the 2024 pages use. */
export function pivotSql(fixed: boolean): string {
	const owner = fixed ? "'Owner', 'Owners', 'Owner(s)'" : "'Owner', 'Owners'";
	const colors = fixed ? "'Colors', 'Team colors'" : "'Colors'";
	return `SELECT team_name,
  MAX(CASE WHEN label IN (${owner}) THEN value END) AS owner,
  MAX(CASE WHEN label IN ('Head coach') THEN value END) AS head_coach,
  MAX(CASE WHEN label IN (${colors}) THEN value END) AS colors
FROM raw_infobox
GROUP BY team_name
ORDER BY team_name;`;
}

export interface Pivoted {
	team: string;
	owner: Cell;
	head_coach: Cell;
	colors: Cell;
}

export interface Summary {
	total: number;
	noOwner: number;
	noColors: number;
}

/** Reads the rows a pivot query returned (columns found by name); null if it has other columns. */
export function summarize(columns: string[], rows: Cell[][]): Summary | null {
	const owner = columns.indexOf('owner');
	const colors = columns.indexOf('colors');
	if (owner < 0 || colors < 0) return null;
	return {
		total: rows.length,
		noOwner: rows.filter((r) => r[owner] === null).length,
		noColors: rows.filter((r) => r[colors] === null).length
	};
}
