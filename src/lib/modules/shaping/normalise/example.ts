// What daily runs store, as one wide table or as the pipeline's tables. The personnel values are the
// rows of five real daily runs (shaping/dedupe/example.ts, pinned there against the pipeline); the
// conference and division come from the NFL page and never changed in the snapshots.
// Wikipedia, CC BY-SA 4.0.

import { DAYS, ROWS, type PersonnelRow } from '../dedupe/example.ts';

export { DAYS };

/** The teams the lesson shows, in page order: two personnel changes in five runs, and none. */
export const SHOWN: Record<string, { conference: string; division: string }> = {
	'New England Patriots': { conference: 'AFC', division: 'East' },
	'Kansas City Chiefs': { conference: 'AFC', division: 'West' }
};

export const PEOPLE = ['owner', 'president', 'head_coach', 'general_manager'] as const;

/** One row of the wide table: everything a run extracted about a team, plus the run's date. */
export interface WideRow {
	team_name: string;
	conference: string;
	division: string;
	owner: string | null;
	president: string | null;
	head_coach: string | null;
	general_manager: string | null;
	extraction_date: string;
}

export const WIDE_COLUMNS = [
	'team_name',
	'conference',
	'division',
	...PEOPLE,
	'extraction_date'
] as const;

const wide = ([
	team,
	day,
	owner,
	president,
	head_coach,
	general_manager
]: PersonnelRow): WideRow => ({
	team_name: team,
	...SHOWN[team],
	owner,
	president,
	head_coach,
	general_manager,
	extraction_date: day
});

const upTo = (runs: number) => new Set(DAYS.slice(0, runs));

/** The wide table of the shown teams after `runs` daily runs. */
export function wideRows(runs: number): WideRow[] {
	const days = upTo(runs);
	return ROWS.filter((r) => r[0] in SHOWN && days.has(r[1] as (typeof DAYS)[number])).map(wide);
}

/** True when the cell repeats what the same team's row of the run before said. */
export function repeats(
	rows: WideRow[],
	i: number,
	column: (typeof WIDE_COLUMNS)[number]
): boolean {
	if (column === 'extraction_date') return false;
	const prev = rows.slice(0, i).findLast((r) => r.team_name === rows[i].team_name);
	return !!prev && prev[column] === rows[i][column];
}

/** Personnel rows kept when a run only adds a row if something changed (the pipeline's default). */
export function personnelChanges(runs: number, team?: string): PersonnelRow[] {
	const days = upTo(runs);
	const last = new Map<string, string>();
	const out: PersonnelRow[] = [];
	for (const row of ROWS) {
		if (!days.has(row[1] as (typeof DAYS)[number]) || (team && row[0] !== team)) continue;
		const sig = JSON.stringify(row.slice(2));
		if (last.get(row[0]) !== sig) out.push(row);
		last.set(row[0], sig);
	}
	return out;
}

/** Rows per table for all 32 teams after `runs` runs. */
export function totals(runs: number) {
	return {
		wide: 32 * runs,
		teams: 32,
		conferences: 32,
		personnel: personnelChanges(runs).length
	};
}

/** Cells of the wide table (all 32 teams) that only repeat the run before, columns without the date. */
export function repeatedCells(runs: number): { repeated: number; cells: number } {
	const days = upTo(runs);
	const rows = ROWS.filter((r) => days.has(r[1] as (typeof DAYS)[number]));
	const last = new Map<string, PersonnelRow>();
	let repeated = 0;
	for (const row of rows) {
		const prev = last.get(row[0]);
		// team_name, conference and division repeat on every later run; then the four people
		if (prev) repeated += 3 + [2, 3, 4, 5].filter((i) => prev[i] === row[i]).length;
		last.set(row[0], row);
	}
	return { repeated, cells: rows.length * 7 };
}

const lit = (v: string | null) => (v === null ? 'NULL' : `'${v.replaceAll("'", "''")}'`);

/** The shown teams as the pipeline's tables (after all five runs). Plain SQL. */
export function setupSql(): string {
	const names = Object.keys(SHOWN);
	const teams = names.map((n, i) => `  (${i + 1}, ${lit(n)})`).join(',\n');
	const conferences = names
		.map((n, i) => `  (${i + 1}, ${lit(SHOWN[n].conference)}, ${lit(SHOWN[n].division)})`)
		.join(',\n');
	const personnel = personnelChanges(5)
		.filter((r) => r[0] in SHOWN)
		.map(
			([team, day, ...people]) =>
				`  (${names.indexOf(team) + 1}, ${people.map(lit).join(', ')}, ${lit(day)})`
		)
		.join(',\n');
	return `DROP TABLE IF EXISTS n_personnel;
DROP TABLE IF EXISTS n_conferences;
DROP TABLE IF EXISTS n_teams;
CREATE TABLE n_teams (team_id INTEGER PRIMARY KEY, team_name TEXT);
CREATE TABLE n_conferences (team_id INTEGER, conference TEXT, division TEXT);
CREATE TABLE n_personnel (team_id INTEGER, owner TEXT, president TEXT, head_coach TEXT,
  general_manager TEXT, extraction_date TEXT);
INSERT INTO n_teams VALUES
${teams};
INSERT INTO n_conferences VALUES
${conferences};
INSERT INTO n_personnel VALUES
${personnel};`;
}

/** The wide view, one JOIN away: every team with its conference and each personnel state. */
export const QUERY = `SELECT t.team_name, c.conference, c.division,
  p.head_coach, p.general_manager, p.extraction_date
FROM n_teams t
JOIN n_conferences c ON c.team_id = t.team_id
JOIN n_personnel p ON p.team_id = t.team_id
ORDER BY t.team_name, p.extraction_date;`;
