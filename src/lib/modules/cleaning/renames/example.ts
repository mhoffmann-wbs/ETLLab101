// The names two franchises had on the NFL page on each snapshot day, and the head coach their
// infobox named that day (static/snapshots/<day>/, Wikipedia, CC BY-SA 4.0). renames.test.ts checks
// them against the pipeline's own extraction, and the table counts against the real pipeline.

export const DAYS = ['2019-09-01', '2020-09-15', '2022-09-01', '2024-09-01', '2026-12-01'] as const;
export type Day = (typeof DAYS)[number];

export const franchises = ['raiders', 'washington'] as const;
export type Franchise = (typeof franchises)[number];

/** One daily run's row for a franchise: the name on the page and the head coach that day. */
export interface DayRow {
	day: Day;
	franchise: Franchise;
	team_name: string;
	head_coach: string;
}

export const ROWS: DayRow[] = [
	{
		day: '2019-09-01',
		franchise: 'raiders',
		team_name: 'Oakland Raiders',
		head_coach: 'Jon Gruden'
	},
	{
		day: '2019-09-01',
		franchise: 'washington',
		team_name: 'Washington Redskins',
		head_coach: 'Jay Gruden'
	},
	{
		day: '2020-09-15',
		franchise: 'raiders',
		team_name: 'Las Vegas Raiders',
		head_coach: 'Jon Gruden'
	},
	{
		day: '2020-09-15',
		franchise: 'washington',
		team_name: 'Washington Football Team',
		head_coach: 'Ron Rivera'
	},
	{
		day: '2022-09-01',
		franchise: 'raiders',
		team_name: 'Las Vegas Raiders',
		head_coach: 'Josh McDaniels'
	},
	{
		day: '2022-09-01',
		franchise: 'washington',
		team_name: 'Washington Commanders',
		head_coach: 'Ron Rivera'
	},
	{
		day: '2024-09-01',
		franchise: 'raiders',
		team_name: 'Las Vegas Raiders',
		head_coach: 'Antonio Pierce'
	},
	{
		day: '2024-09-01',
		franchise: 'washington',
		team_name: 'Washington Commanders',
		head_coach: 'Dan Quinn'
	},
	{
		day: '2026-12-01',
		franchise: 'raiders',
		team_name: 'Las Vegas Raiders',
		head_coach: 'Klint Kubiak'
	},
	{
		day: '2026-12-01',
		franchise: 'washington',
		team_name: 'Washington Commanders',
		head_coach: 'Dan Quinn'
	}
];

/** The other 30 teams kept their names on every day. */
export const UNCHANGED = 30;

/** The mapping the lesson builds: every old name to the name the franchise has today. */
export const RENAMES: Record<string, string> = {
	'Oakland Raiders': 'Las Vegas Raiders',
	'Washington Redskins': 'Washington Commanders',
	'Washington Football Team': 'Washington Commanders'
};

export type Mode = 'name' | 'mapped';

/** The key a row is stored under: the name as it is, or mapped to today's name. */
export const keyOf = (row: DayRow, mode: Mode) =>
	mode === 'mapped' ? (RENAMES[row.team_name] ?? row.team_name) : row.team_name;

/** A row of the `teams` table for one of the two franchises, with its personnel history. */
export interface TeamRow {
	team_name: string;
	franchise: Franchise;
	/** The head coach recorded on each day the row got a personnel row. */
	coaches: Partial<Record<Day, string>>;
	/** The last day a run wrote to this row. */
	lastSeen: Day;
}

/** The franchise rows of `teams` after the runs up to and including `upTo`. */
export function teamRows(mode: Mode, upTo: Day): TeamRow[] {
	const out = new Map<string, TeamRow>();
	for (const row of ROWS) {
		if (row.day > upTo) continue;
		const key = keyOf(row, mode);
		const t = out.get(key) ?? {
			team_name: key,
			franchise: row.franchise,
			coaches: {},
			lastSeen: row.day
		};
		t.coaches[row.day] = row.head_coach;
		t.lastSeen = row.day;
		out.set(key, t);
	}
	return [...out.values()];
}

/** Rows in `teams` after the runs up to `upTo`: the 30 unchanged teams plus the franchise rows. */
export const teamCount = (mode: Mode, upTo: Day) => UNCHANGED + teamRows(mode, upTo).length;

/** Rows no run wrote to on `upTo` any more: a name the page no longer uses. */
export const staleRows = (mode: Mode, upTo: Day) =>
	teamRows(mode, upTo).filter((t) => t.lastSeen !== upTo);

const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;

/** The two franchises' daily rows and the mapping as two small tables. Plain SQL. */
export function setupSql(): string {
	const rows = ROWS.map(
		(r) => `  (${quote(r.day)}, ${quote(r.team_name)}, ${quote(r.head_coach)})`
	).join(',\n');
	const renames = Object.entries(RENAMES)
		.map(([alias, name]) => `  (${quote(alias)}, ${quote(name)})`)
		.join(',\n');
	return `DROP TABLE IF EXISTS daily_rows;
DROP TABLE IF EXISTS team_renames;
CREATE TABLE daily_rows (day TEXT, team_name TEXT, head_coach TEXT);
INSERT INTO daily_rows (day, team_name, head_coach) VALUES
${rows};
CREATE TABLE team_renames (old_name TEXT PRIMARY KEY, team_name TEXT);
INSERT INTO team_renames (old_name, team_name) VALUES
${renames};`;
}

/** Per team: how many daily rows, from when to when, and the coaches in order. */
export function querySql(mode: Mode): string {
	if (mode === 'name') {
		return `SELECT team_name, COUNT(*) AS runs, MIN(day) AS first_day, MAX(day) AS last_day
FROM daily_rows
GROUP BY team_name
ORDER BY first_day, team_name;`;
	}
	return `SELECT COALESCE(r.team_name, d.team_name) AS team_name,
  COUNT(*) AS runs, MIN(d.day) AS first_day, MAX(d.day) AS last_day
FROM daily_rows d
LEFT JOIN team_renames r ON r.old_name = d.team_name
GROUP BY COALESCE(r.team_name, d.team_name)
ORDER BY first_day, team_name;`;
}
