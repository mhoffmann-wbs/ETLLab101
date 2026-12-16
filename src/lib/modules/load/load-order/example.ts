// Two teams of the run of 2026-12-01, a few columns per table, from static/snapshots/2026-12-01/
// (Wikipedia, CC BY-SA 4.0). load-order.test.ts checks them against the real pipeline and checks
// every outcome of `apply` on both engines.

import type { Dialect } from '#lib/sql/types.ts';

export const DAY = '2026-12-01';

export const TABLES = ['teams', 'conferences', 'personnel', 'championships'] as const;
export type Table = (typeof TABLES)[number];
export type Child = Exclude<Table, 'teams'>;

export interface Team {
	team_name: string;
	stadium: string;
	conference: string;
	division: string;
	head_coach: string;
	league_championships: number;
}

/** In this order the database numbers them 1 and 2 on an empty table. */
export const TEAMS: Team[] = [
	{
		team_name: 'New England Patriots',
		stadium: 'Gillette Stadium',
		conference: 'AFC',
		division: 'East',
		head_coach: 'Mike Vrabel',
		league_championships: 6
	},
	{
		team_name: 'Kansas City Chiefs',
		stadium: 'Arrowhead Stadium',
		conference: 'AFC',
		division: 'West',
		head_coach: 'Andy Reid',
		league_championships: 5
	}
];

/**
 * How a child row gets its team_id: `ids` writes the numbers the transform expects (1 and 2, like
 * a DataFrame written with to_sql); `lookup` asks teams for the id by name (INSERT … SELECT).
 */
export const styles = ['ids', 'lookup'] as const;
export type Style = (typeof styles)[number];

const q = (s: string) => `'${s.replaceAll("'", "''")}'`;
const date = (dialect: Dialect) => (dialect === 'sqlite' ? `'${DAY}'` : `DATE '${DAY}'`);

const CHILD_COLUMNS: Record<Child, string[]> = {
	conferences: ['conference', 'division'],
	personnel: ['head_coach', 'extraction_date'],
	championships: ['league_championships']
};

function childValues(table: Child, team: Team, dialect: Dialect): string[] {
	if (table === 'conferences') return [q(team.conference), q(team.division)];
	if (table === 'personnel') return [q(team.head_coach), date(dialect)];
	return [String(team.league_championships)];
}

export function insertSql(table: Table, style: Style, dialect: Dialect): string {
	if (table === 'teams') {
		const rows = TEAMS.map((t) => `  (${q(t.team_name)}, ${q(t.stadium)})`).join(',\n');
		return `INSERT INTO teams (team_name, stadium) VALUES\n${rows};`;
	}
	const head = `INSERT INTO ${table} (team_id, ${CHILD_COLUMNS[table].join(', ')})`;
	if (style === 'ids') {
		const rows = TEAMS.map(
			(t, i) => `  (${[i + 1, ...childValues(table, t, dialect)].join(', ')})`
		);
		return `${head} VALUES\n${rows.join(',\n')};`;
	}
	const selects = TEAMS.map(
		(t) =>
			`SELECT team_id, ${childValues(table, t, dialect).join(', ')} FROM teams WHERE team_name = ${q(t.team_name)}`
	);
	return `${head}\n${selects.join('\nUNION ALL\n')};`;
}

export const deleteSql = (table: Table) => `DELETE FROM ${table};`;

/** What the four tables hold: the team_ids of their rows. */
export interface State {
	rows: Record<Table, number[]>;
	/** The id the database gives the next team (ids are never reused). */
	nextId: number;
}

export const initial = (): State => ({
	rows: { teams: [], conferences: [], personnel: [], championships: [] },
	nextId: 1
});

export type Failure = 'foreign-key' | 'unique';

export interface Outcome {
	kind: 'insert' | 'delete';
	table: Table;
	ok: boolean;
	/** Rows inserted or deleted (0 when the statement failed: it is undone as a whole). */
	rows: number;
	failure: Failure | null;
}

/** conferences and championships have team_id as their primary key; personnel keeps a history. */
const ONE_PER_TEAM: Table[] = ['conferences', 'championships'];

/** One statement against the state, as both engines run it (FK checks on). */
export function apply(
	state: State,
	kind: 'insert' | 'delete',
	table: Table,
	style: Style
): { state: State; outcome: Outcome } {
	const rows = { ...state.rows };
	const fail = (failure: Failure) => ({
		state,
		outcome: { kind, table, ok: false, rows: 0, failure }
	});
	const done = (n: number, next: State) => ({
		state: next,
		outcome: { kind, table, ok: true, rows: n, failure: null }
	});
	if (kind === 'delete') {
		if (table === 'teams' && TABLES.slice(1).some((c) => state.rows[c].length > 0))
			return fail('foreign-key');
		rows[table] = [];
		return done(state.rows[table].length, { ...state, rows });
	}
	if (table === 'teams') {
		if (state.rows.teams.length > 0) return fail('unique');
		rows.teams = TEAMS.map((_, i) => state.nextId + i);
		return done(TEAMS.length, { rows, nextId: state.nextId + TEAMS.length });
	}
	const ids = style === 'ids' ? TEAMS.map((_, i) => i + 1) : state.rows.teams;
	if (ids.some((id) => !state.rows.teams.includes(id))) return fail('foreign-key');
	if (ONE_PER_TEAM.includes(table) && ids.some((id) => state.rows[table].includes(id)))
		return fail('unique');
	rows[table] = [...state.rows[table], ...ids];
	return done(ids.length, { ...state, rows });
}

/** Runs a list of statements from a state, keeping every outcome. */
export function applyAll(
	state: State,
	steps: { kind: 'insert' | 'delete'; table: Table }[],
	style: Style
): { state: State; outcomes: Outcome[] } {
	const outcomes: Outcome[] = [];
	for (const step of steps) {
		const r = apply(state, step.kind, step.table, style);
		state = r.state;
		outcomes.push(r.outcome);
	}
	return { state, outcomes };
}

/** The order that never fails: parents first when loading, children first when emptying. */
export const SAFE_LOAD: Table[] = [...TABLES];
export const SAFE_EMPTY: Table[] = [...TABLES].reverse();

export const COUNT_QUERY = `SELECT 'teams' AS table_name, COUNT(*) AS row_count FROM teams
UNION ALL SELECT 'conferences', COUNT(*) FROM conferences
UNION ALL SELECT 'personnel', COUNT(*) FROM personnel
UNION ALL SELECT 'championships', COUNT(*) FROM championships;`;
