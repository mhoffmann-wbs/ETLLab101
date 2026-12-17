// The 2026-12-01 run of the real pipeline (pages from static/snapshots/, Wikipedia, CC BY-SA 4.0),
// loaded into the empty tables with 1, 4, 8 or 32 rows per INSERT. `championships` gets a CHECK on
// league_championships, so the glued text (the 62001 bug) gives rows the database refuses.
// bulk.test.ts pins the facts on both engines.

import { cloneConfig, ROBUST } from '#lib/etl/config.ts';
import { literal } from '#lib/etl/load/sql.ts';
import { runPipeline, tableCounts, type RunContext } from '#lib/etl/pipeline.ts';
import type { Counts, TableName, Tables } from '#lib/etl/types.ts';
import type { Dialect } from '#lib/sql/types.ts';

export const DAY = '2026-12-01';

/** Rows per INSERT. 32 is a whole table in one statement. */
export const BATCHES = [1, 4, 8, 32] as const;
export type Batch = (typeof BATCHES)[number];

/** One network round trip between the pipeline and the database, in milliseconds. */
export const LATENCIES = [
	{ id: 'local', ms: 0.1 },
	{ id: 'datacenter', ms: 1 },
	{ id: 'region', ms: 30 }
] as const;
export type LatencyId = (typeof LATENCIES)[number]['id'];

/** Rows the 2026 run gives each table, 128 in all. */
export const ROWS = 32;
export const TABLES: TableName[] = ['teams', 'conferences', 'personnel', 'championships'];

/** Statements for the whole load with `batch` rows each. */
export const statementCount = (batch: number) => TABLES.length * Math.ceil(ROWS / batch);
/** The time spent only on round trips: one per statement. */
export const roundTripMs = (batch: number, latencyMs: number) => statementCount(batch) * latencyMs;

/** championships as the schema has it, plus the range the database guards itself. */
export const CHECK = 'CHECK (league_championships BETWEEN 0 AND 100)';
export const championshipsDdl = `CREATE TABLE championships (
  team_id INT PRIMARY KEY REFERENCES teams (team_id),
  league_championships INT ${CHECK},
  conference_championships INT,
  division_championships INT
);`;

/** The run's championships as [team, league, conference, division]: the clean text (spaced). */
export const CHAMPIONSHIPS: [string, number | null, number | null, number | null][] = [
	['Buffalo Bills', 2, 4, 15],
	['Miami Dolphins', 2, 5, 13],
	['New England Patriots', 6, 12, 23],
	['New York Jets', 2, null, 4],
	['Baltimore Ravens', 2, 2, 8],
	['Cincinnati Bengals', null, 3, 11],
	['Cleveland Browns', 8, 11, 12],
	['Pittsburgh Steelers', 6, 8, 25],
	['Houston Texans', null, null, 8],
	['Indianapolis Colts', 4, 7, 16],
	['Jacksonville Jaguars', null, null, 5],
	['Tennessee Titans', 2, 1, 11],
	['Denver Broncos', 3, 8, 16],
	['Kansas City Chiefs', 5, 5, 17],
	['Las Vegas Raiders', 3, 4, 15],
	['Los Angeles Chargers', 1, 1, 15],
	['Dallas Cowboys', 5, 10, 25],
	['New York Giants', 8, 11, 16],
	['Philadelphia Eagles', 5, 6, 17],
	['Washington Commanders', 5, 5, 15],
	['Chicago Bears', 9, 4, 20],
	['Detroit Lions', 4, 4, 6],
	['Green Bay Packers', 13, 9, 21],
	['Minnesota Vikings', 0, 4, 21],
	['Atlanta Falcons', null, 2, 6],
	['Carolina Panthers', null, 2, 7],
	['New Orleans Saints', 1, 1, 9],
	['Tampa Bay Buccaneers', 2, 2, 10],
	['Arizona Cardinals', 2, 1, 7],
	['Los Angeles Rams', 4, 8, 19],
	['San Francisco 49ers', 5, 8, 22],
	['Seattle Seahawks', 2, 4, 12]
];

/** league_championships read from the glued text, where it differs: the Super Bowl years glued on. */
export const GLUED_LEAGUE: Record<string, number> = {
	'Miami Dolphins': 21972,
	'New England Patriots': 62001,
	'Baltimore Ravens': 22000,
	'Pittsburgh Steelers': 61974,
	'Denver Broncos': 31997,
	'Dallas Cowboys': 51971,
	'New Orleans Saints': 12009,
	'Tampa Bay Buccaneers': 22002,
	'San Francisco 49ers': 51981,
	'Seattle Seahawks': 22013
};

/** The transformed tables of the 2026 run, read as text clean (spaced) or glued; nothing loaded. */
export async function runTables(ctx: RunContext, glued: boolean): Promise<Tables> {
	const config = cloneConfig(ROBUST);
	config.extract.textMode = glued ? 'glued' : 'spaced';
	config.validate.enabled = false; // the database is the only guard here
	config.load.enabled = false;
	const trace = await runPipeline(config, DAY, ctx);
	const stage = trace.stages.find((s) => s.id === 'transform');
	if (stage?.id !== 'transform' || !stage.detail) throw new Error('no transform output');
	return stage.detail.tables;
}

export interface BulkStatement {
	table: TableName;
	teams: string[];
	sql: string;
}

type Value = string | number | null;

const chunks = <T>(rows: T[], size: number): T[][] =>
	Array.from({ length: Math.ceil(rows.length / size) }, (_, i) =>
		rows.slice(i * size, i * size + size)
	);

/**
 * The rows as a table to select from: `(VALUES (…), (…)) AS v` with columns column1, column2 …
 * (MySQL: `VALUES ROW(…)` with column_0, column_1 …).
 */
function valuesFrom(
	rows: Value[][],
	dialect: Dialect
): { from: string; col: (i: number) => string } {
	const mysql = dialect === 'mysql';
	const list = rows
		.map((r) => `${mysql ? 'ROW' : ''}(${r.map((v) => literal(v, dialect)).join(', ')})`)
		.join(',\n  ');
	return {
		from: `(VALUES\n  ${list}\n) AS v`,
		col: (i) => (mysql ? `v.column_${i}` : `v.column${i + 1}`)
	};
}

/**
 * A child table's rows, each finding its team_id by name: INSERT … SELECT from the VALUES list
 * joined to teams. Integer columns get a CAST: PostgreSQL types a column of only NULLs as text.
 */
function childInsert(
	table: TableName,
	columns: string[],
	rows: Value[][],
	dialect: Dialect,
	extra: { ints?: boolean; date?: string } = {}
): string {
	const { from, col } = valuesFrom(rows, dialect);
	const int = dialect === 'mysql' ? 'SIGNED' : 'INT';
	const picks = columns.map((_, i) => (extra.ints ? `CAST(${col(i + 1)} AS ${int})` : col(i + 1)));
	const names = [...columns];
	if (extra.date) {
		names.push('extraction_date');
		picks.push(dialect === 'sqlite' ? `'${extra.date}'` : `DATE '${extra.date}'`);
	}
	return `INSERT INTO ${table} (team_id, ${names.join(', ')})
SELECT t.team_id, ${picks.join(', ')}
FROM ${from}
JOIN teams t ON t.team_name = ${col(0)};`;
}

const TEAM_COLUMNS = [
	'team_name',
	'city',
	'state',
	'stadium',
	'established_year',
	'colors',
	'mascot',
	'website'
] as const;
const PEOPLE = ['owner', 'president', 'head_coach', 'general_manager'] as const;
const TITLES = [
	'league_championships',
	'conference_championships',
	'division_championships'
] as const;

/** The load into empty tables as plain INSERTs, `batch` rows per statement, parents first. */
export function planBulk(
	tables: Tables,
	batch: number,
	dialect: Dialect,
	day = DAY
): BulkStatement[] {
	const out: BulkStatement[] = [];
	for (const rows of chunks(tables.teams, batch)) {
		const values = rows
			.map((r) => `(${TEAM_COLUMNS.map((c) => literal(r[c], dialect)).join(', ')})`)
			.join(',\n  ');
		out.push({
			table: 'teams',
			teams: rows.map((r) => r.team_name),
			sql: `INSERT INTO teams (${TEAM_COLUMNS.join(', ')})\nVALUES\n  ${values};`
		});
	}
	const conferences = tables.conferences.filter((r) => r.team_name !== null);
	for (const rows of chunks(conferences, batch)) {
		out.push({
			table: 'conferences',
			teams: rows.map((r) => r.team_name!),
			sql: childInsert(
				'conferences',
				['conference', 'division'],
				rows.map((r) => [r.team_name, r.conference, r.division]),
				dialect
			)
		});
	}
	for (const rows of chunks(tables.personnel, batch)) {
		out.push({
			table: 'personnel',
			teams: rows.map((r) => r.team_name),
			sql: childInsert(
				'personnel',
				[...PEOPLE],
				rows.map((r) => [r.team_name, ...PEOPLE.map((c) => r[c])]),
				dialect,
				{ date: day }
			)
		});
	}
	for (const rows of chunks(tables.championships, batch)) {
		out.push({
			table: 'championships',
			teams: rows.map((r) => r.team_name),
			sql: childInsert(
				'championships',
				[...TITLES],
				rows.map((r) => [r.team_name, ...TITLES.map((c) => r[c])]),
				dialect,
				{ ints: true }
			)
		});
	}
	return out;
}

/** Empty tables, with the CHECK on championships. */
export async function prepare(ctx: RunContext): Promise<void> {
	await ctx.db.reset();
	const outcome = await ctx.db.exec(`DROP TABLE championships;\n${championshipsDdl}`);
	if (!outcome.ok) throw new Error(outcome.error);
}

export interface StatementRecord {
	table: TableName;
	teams: string[];
	ok: boolean;
	error: string | null;
}

export interface BulkRecord {
	/** The text in the selected dialect (MySQL runs the PostgreSQL text). */
	shown: string[];
	statements: StatementRecord[];
	counts: Counts;
	/** Wall-clock time of the statements on this engine (not pinned: it depends on the machine). */
	measuredMs: number;
}

/** Each statement on its own (autocommit), one call to the database each: one round trip. */
export async function loadBulk(
	ctx: RunContext,
	tables: Tables,
	batch: number
): Promise<BulkRecord> {
	const shown = planBulk(tables, batch, ctx.dialect);
	const run = ctx.dialect === 'mysql' ? planBulk(tables, batch, 'postgres') : shown;
	const statements: StatementRecord[] = [];
	const start = performance.now();
	for (const s of run) {
		const outcome = await ctx.db.exec(s.sql);
		statements.push({
			table: s.table,
			teams: s.teams,
			ok: outcome.ok,
			error: outcome.ok ? null : outcome.error
		});
	}
	const measuredMs = performance.now() - start;
	return {
		shown: shown.map((s) => s.sql),
		statements,
		counts: await tableCounts(ctx.db),
		measuredMs
	};
}

/** championships rows that get in with `batch` rows per INSERT when the text is glued. */
export function gluedChampionshipsWritten(batch: number): number {
	return chunks(CHAMPIONSHIPS, batch)
		.filter((rows) => rows.every(([team]) => !(team in GLUED_LEAGUE)))
		.reduce((n, rows) => n + rows.length, 0);
}
