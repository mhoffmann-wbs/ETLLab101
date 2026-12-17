// The load as SQL text, per dialect and strategy. Values are written as literals so every statement
// reads on its own in the trace. Rows of child tables find their team_id with INSERT … SELECT, so a
// team that is missing simply inserts nothing (like the notebook's inner merge). With
// `rowsPerStatement: 32` each table is one statement: its rows as a list after VALUES, the child
// tables selecting from that list joined to teams. A team is found by its name, or with
// `keyBy: 'pageid'` by its Wikipedia page id, which a rename does not change.

import type { Dialect } from '#lib/sql/types.ts';
import type { LoadConfig, StaticInfo, TableName, Tables } from '../types.ts';

/** Every name a franchise has had in the snapshots, the current one last. */
export const FRANCHISES: string[][] = [
	['Oakland Raiders', 'Las Vegas Raiders'],
	['Washington Redskins', 'Washington Football Team', 'Washington Commanders']
];

export interface PlannedStatement {
	table: TableName | null;
	team: string | null;
	/** The teams a statement with several rows covers (then `team` is null). */
	teams?: string[];
	sql: string;
}

type Value = string | number | null;

/** How a statement finds a team: the column of teams, and that column's value for a team name. */
interface Key {
	column: 'team_name' | 'page_id';
	of: (team: string) => Value;
}

export function literal(value: Value, dialect: Dialect): string {
	if (value === null) return 'NULL';
	if (typeof value === 'number') return String(value);
	const escaped = value.replaceAll("'", "''");
	// MySQL reads backslashes in strings as escapes by default.
	return `'${dialect === 'mysql' ? escaped.replaceAll('\\', '\\\\') : escaped}'`;
}

function dateLiteral(day: string, dialect: Dialect): string {
	return dialect === 'sqlite' ? `'${day}'` : `DATE '${day}'`;
}

const TEAM_COLUMNS = [
	'city',
	'state',
	'stadium',
	'established_year',
	'colors',
	'mascot',
	'website'
] as const;

/** `SET a = EXCLUDED.a, …` or MySQL's `a = new.a, …`. */
function onConflict(key: string, columns: readonly string[], dialect: Dialect): string {
	if (dialect === 'mysql') {
		return `ON DUPLICATE KEY UPDATE\n  ${columns.map((c) => `${c} = new.${c}`).join(',\n  ')}`;
	}
	const excluded = dialect === 'sqlite' ? 'excluded' : 'EXCLUDED';
	return `ON CONFLICT (${key}) DO UPDATE SET\n  ${columns.map((c) => `${c} = ${excluded}.${c}`).join(',\n  ')}`;
}

/**
 * INSERT INTO table (team_id, cols…) for one team, its team_id looked up by key. With `upsert`,
 * existing rows (same team_id) are updated. MySQL can't alias VALUES in INSERT … SELECT, so it
 * selects from a derived table named `new`.
 */
function childInsert(
	table: TableName,
	team: string,
	values: Record<string, Value>,
	upsert: boolean,
	dialect: Dialect,
	key: Key
): string {
	const columns = Object.keys(values);
	const literals = columns.map((c) => literal(values[c], dialect));
	const where = `WHERE ${key.column} = ${literal(key.of(team), dialect)}`;
	const head = `INSERT INTO ${table} (team_id, ${columns.join(', ')})`;
	if (!upsert) return `${head}\nSELECT team_id, ${literals.join(', ')} FROM teams ${where};`;
	if (dialect === 'mysql') {
		const select = columns.map((c, i) => `${literals[i]} AS ${c}`).join(', ');
		return `${head}\nSELECT * FROM (SELECT team_id, ${select} FROM teams ${where}) AS new\n${onConflict('team_id', columns, dialect)};`;
	}
	return `${head}\nSELECT team_id, ${literals.join(', ')} FROM teams ${where}\n${onConflict('team_id', columns, dialect)};`;
}

/** `p.column` equals `value` (an SQL expression), NULL counting as a value. */
function sameAs(column: string, value: string, dialect: Dialect): string {
	return dialect === 'mysql'
		? `p.${column} <=> ${value}`
		: `p.${column} IS NOT DISTINCT FROM ${value}`;
}

/** No personnel row yet, or the team's latest one differs: `p` is the latest row of `t.team_id`. */
function latestDiffers(values: string[], dialect: Dialect): string {
	return `NOT EXISTS (\n  SELECT 1 FROM personnel p\n  WHERE p.team_id = t.team_id\n    AND p.extraction_date = (SELECT MAX(extraction_date) FROM personnel p2 WHERE p2.team_id = t.team_id)\n    AND ${PEOPLE.map((c, i) => sameAs(c, values[i], dialect)).join('\n    AND ')}\n)`;
}

const PEOPLE = ['owner', 'president', 'head_coach', 'general_manager'] as const;

/**
 * Rows as a table to select from: `(VALUES (…), (…)) AS v` with columns column1, column2 …
 * (MySQL: `VALUES ROW(…)` with column_0, column_1 …).
 */
export function valuesFrom(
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
 * One INSERT … SELECT for a child table's rows, each `[key, ...values]`, joined to teams by key. Integer columns get a CAST: PostgreSQL types a VALUES column of only NULLs as text. With
 * upsert, `WHERE true` keeps SQLite from reading ON CONFLICT as part of the join.
 */
function childBulk(
	table: TableName,
	columns: string[],
	rows: Value[][],
	upsert: boolean,
	dialect: Dialect,
	key: Key,
	ints = false
): string {
	const { from, col } = valuesFrom(rows, dialect);
	const int = dialect === 'mysql' ? 'SIGNED' : 'INT';
	const picks = columns.map((_, i) => (ints ? `CAST(${col(i + 1)} AS ${int})` : col(i + 1)));
	const head = `INSERT INTO ${table} (team_id, ${columns.join(', ')})`;
	const join = `FROM ${from}\nJOIN teams t ON t.${key.column} = ${col(0)}`;
	if (!upsert) return `${head}\nSELECT t.team_id, ${picks.join(', ')}\n${join};`;
	if (dialect === 'mysql') {
		const select = picks.map((p, i) => `${p} AS ${columns[i]}`).join(', ');
		return `${head}\nSELECT * FROM (\nSELECT t.team_id, ${select}\n${join}\n) AS new\n${onConflict('team_id', columns, dialect)};`;
	}
	return `${head}\nSELECT t.team_id, ${picks.join(', ')}\n${join}\nWHERE true\n${onConflict('team_id', columns, dialect)};`;
}

/** The columns a teams INSERT writes, and those an upsert updates (the key's column excluded). */
function teamColumns(key: Key): {
	columns: (keyof StaticInfo)[];
	updated: (keyof StaticInfo)[];
} {
	return key.column === 'page_id'
		? {
				columns: ['page_id', 'team_name', ...TEAM_COLUMNS],
				updated: ['team_name', ...TEAM_COLUMNS]
			}
		: { columns: ['team_name', ...TEAM_COLUMNS], updated: [...TEAM_COLUMNS] };
}

/**
 * With `keyBy: 'pageid'`, only the teams that have a page id, and their child rows: a row without
 * its key cannot be matched to a team.
 */
function withPageIds(tables: Tables): Tables {
	const ids = new Set(tables.teams.filter((t) => t.page_id != null).map((t) => t.team_name));
	const has = (team: string | null) => team !== null && ids.has(team);
	return {
		teams: tables.teams.filter((r) => has(r.team_name)),
		conferences: tables.conferences.filter((r) => has(r.team_name)),
		personnel: tables.personnel.filter((r) => has(r.team_name)),
		championships: tables.championships.filter((r) => has(r.team_name))
	};
}

/** The INSERTs of the load with every table in one statement (renames and DELETEs come before). */
function planBulk(
	tables: Tables,
	config: LoadConfig,
	dialect: Dialect,
	day: string,
	key: Key
): PlannedStatement[] {
	const out: PlannedStatement[] = [];
	const upsert = config.strategy === 'upsert';
	const bulk = (table: TableName, teams: string[], sql: string) =>
		out.push({ table, team: null, teams, sql });

	if (tables.teams.length) {
		const { columns, updated } = teamColumns(key);
		const values = tables.teams
			.map((r) => `(${columns.map((c) => literal(r[c] ?? null, dialect)).join(', ')})`)
			.join(',\n  ');
		let sql = `INSERT INTO teams (${columns.join(', ')})\nVALUES\n  ${values}`;
		if (upsert) sql += dialect === 'mysql' ? ' AS new\n' : '\n';
		if (upsert) sql += onConflict(key.column, updated, dialect);
		bulk(
			'teams',
			tables.teams.map((r) => r.team_name),
			`${sql};`
		);
	}

	const conferences = tables.conferences.filter((r) => r.team_name);
	if (conferences.length) {
		bulk(
			'conferences',
			conferences.map((r) => r.team_name!),
			childBulk(
				'conferences',
				['conference', 'division'],
				conferences.map((r) => [key.of(r.team_name!), r.conference, r.division]),
				upsert,
				dialect,
				key
			)
		);
	}

	const personnel = tables.personnel;
	if (personnel.length) {
		const teams = personnel.map((r) => r.team_name);
		if (config.personnel === 'latest') {
			bulk(
				'personnel',
				teams,
				`DELETE FROM personnel WHERE team_id IN (\n  SELECT team_id FROM teams WHERE ${key.column} IN (${teams.map((n) => literal(key.of(n), dialect)).join(', ')})\n);`
			);
		}
		const { from, col } = valuesFrom(
			personnel.map((r) => [key.of(r.team_name), ...PEOPLE.map((c) => r[c])]),
			dialect
		);
		const people = PEOPLE.map((_, i) => col(i + 1));
		let sql = `INSERT INTO personnel (team_id, ${PEOPLE.join(', ')}, extraction_date)\nSELECT t.team_id, ${people.join(', ')}, ${dateLiteral(day, dialect)}\nFROM ${from}\nJOIN teams t ON t.${key.column} = ${col(0)}`;
		if (config.personnel === 'changes') sql += `\nWHERE ${latestDiffers(people, dialect)}`;
		bulk('personnel', teams, `${sql};`);
	}

	const championships = tables.championships;
	if (championships.length) {
		const titles = [
			'league_championships',
			'conference_championships',
			'division_championships'
		] as const;
		bulk(
			'championships',
			championships.map((r) => r.team_name),
			childBulk(
				'championships',
				[...titles],
				championships.map((r) => [key.of(r.team_name), ...titles.map((c) => r[c])]),
				upsert,
				dialect,
				key,
				true
			)
		);
	}
	return out;
}

export function planLoad(
	all: Tables,
	config: LoadConfig,
	dialect: Dialect,
	day: string
): PlannedStatement[] {
	const out: PlannedStatement[] = [];
	const upsert = config.strategy === 'upsert';
	const byPage = config.keyBy === 'pageid';
	const tables = byPage ? withPageIds(all) : all;
	const pageIds = new Map(tables.teams.map((t) => [t.team_name, t.page_id ?? null]));
	const key: Key = byPage
		? { column: 'page_id', of: (team) => pageIds.get(team) ?? null }
		: { column: 'team_name', of: (team) => team };
	const where = (team: string) => `${key.column} = ${literal(key.of(team), dialect)}`;
	const teamId = (team: string) => `(SELECT team_id FROM teams WHERE ${where(team)})`;

	if (config.strategy === 'replace') {
		for (const table of ['championships', 'personnel', 'conferences', 'teams'] as const) {
			out.push({ table, team: null, sql: `DELETE FROM ${table};` });
		}
	}

	if (config.keyBy === 'franchise') {
		for (const team of tables.teams) {
			const names = FRANCHISES.find((f) => f.includes(team.team_name));
			const others = names?.filter((n) => n !== team.team_name) ?? [];
			if (!others.length) continue;
			out.push({
				table: 'teams',
				team: team.team_name,
				sql: `UPDATE teams SET team_name = ${literal(team.team_name, dialect)}\nWHERE team_name IN (${others.map((n) => literal(n, dialect)).join(', ')});`
			});
		}
	}

	if (config.rowsPerStatement > 1) return [...out, ...planBulk(tables, config, dialect, day, key)];

	const { columns, updated } = teamColumns(key);
	for (const row of tables.teams) {
		const values = columns.map((c) => literal(row[c] ?? null, dialect)).join(', ');
		let sql = `INSERT INTO teams (${columns.join(', ')})\nVALUES (${values})`;
		if (upsert) sql += dialect === 'mysql' ? ' AS new\n' : '\n';
		if (upsert) sql += onConflict(key.column, updated, dialect);
		out.push({ table: 'teams', team: row.team_name, sql: `${sql};` });
	}

	for (const row of tables.conferences) {
		if (!row.team_name) continue;
		const values = { conference: row.conference, division: row.division };
		out.push({
			table: 'conferences',
			team: row.team_name,
			sql: childInsert('conferences', row.team_name, values, upsert, dialect, key)
		});
	}

	for (const row of tables.personnel) {
		const team = row.team_name;
		const people = [row.owner, row.president, row.head_coach, row.general_manager];
		const columns = ['owner', 'president', 'head_coach', 'general_manager'];
		const head = `INSERT INTO personnel (team_id, ${columns.join(', ')}, extraction_date)`;
		const select = `SELECT t.team_id, ${people.map((v) => literal(v, dialect)).join(', ')}, ${dateLiteral(day, dialect)}\nFROM teams t WHERE t.${where(team)}`;
		if (config.personnel === 'latest') {
			out.push({
				table: 'personnel',
				team,
				sql: `DELETE FROM personnel WHERE team_id = ${teamId(team)};`
			});
		}
		let sql = `${head}\n${select}`;
		if (config.personnel === 'changes') {
			// Insert only when the latest row differs (NULL counts as a value).
			sql += `\nAND ${latestDiffers(
				people.map((v) => literal(v, dialect)),
				dialect
			)}`;
		}
		out.push({ table: 'personnel', team, sql: `${sql};` });
	}

	for (const row of tables.championships) {
		const values = {
			league_championships: row.league_championships,
			conference_championships: row.conference_championships,
			division_championships: row.division_championships
		};
		out.push({
			table: 'championships',
			team: row.team_name,
			sql: childInsert('championships', row.team_name, values, upsert, dialect, key)
		});
	}
	return out;
}
