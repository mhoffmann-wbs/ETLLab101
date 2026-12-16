// The load as SQL text, per dialect and strategy. Values are written as literals so every statement
// reads on its own in the trace. Rows of child tables find their team_id with INSERT … SELECT, so a
// team that is missing simply inserts nothing (like the notebook's inner merge).

import type { Dialect } from '#lib/sql/types.ts';
import type { LoadConfig, TableName, Tables } from '../types.ts';

/** Every name a franchise has had in the snapshots, the current one last. */
export const FRANCHISES: string[][] = [
	['Oakland Raiders', 'Las Vegas Raiders'],
	['Washington Redskins', 'Washington Football Team', 'Washington Commanders']
];

export interface PlannedStatement {
	table: TableName | null;
	team: string | null;
	sql: string;
}

type Value = string | number | null;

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
 * INSERT INTO table (team_id, cols…) for one team, its team_id looked up by name. With `upsert`,
 * existing rows (same team_id) are updated. MySQL can't alias VALUES in INSERT … SELECT, so it
 * selects from a derived table named `new`.
 */
function childInsert(
	table: TableName,
	team: string,
	values: Record<string, Value>,
	upsert: boolean,
	dialect: Dialect
): string {
	const columns = Object.keys(values);
	const literals = columns.map((c) => literal(values[c], dialect));
	const where = `WHERE team_name = ${literal(team, dialect)}`;
	const head = `INSERT INTO ${table} (team_id, ${columns.join(', ')})`;
	if (!upsert) return `${head}\nSELECT team_id, ${literals.join(', ')} FROM teams ${where};`;
	if (dialect === 'mysql') {
		const select = columns.map((c, i) => `${literals[i]} AS ${c}`).join(', ');
		return `${head}\nSELECT * FROM (SELECT team_id, ${select} FROM teams ${where}) AS new\n${onConflict('team_id', columns, dialect)};`;
	}
	return `${head}\nSELECT team_id, ${literals.join(', ')} FROM teams ${where}\n${onConflict('team_id', columns, dialect)};`;
}

function notDistinct(column: string, value: Value, dialect: Dialect): string {
	return dialect === 'mysql'
		? `p.${column} <=> ${literal(value, dialect)}`
		: `p.${column} IS NOT DISTINCT FROM ${literal(value, dialect)}`;
}

export function planLoad(
	tables: Tables,
	config: LoadConfig,
	dialect: Dialect,
	day: string
): PlannedStatement[] {
	const out: PlannedStatement[] = [];
	const upsert = config.strategy === 'upsert';
	const teamId = (team: string) =>
		`(SELECT team_id FROM teams WHERE team_name = ${literal(team, dialect)})`;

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

	for (const row of tables.teams) {
		const columns = ['team_name', ...TEAM_COLUMNS];
		const values = columns.map((c) => literal(row[c as keyof typeof row], dialect)).join(', ');
		let sql = `INSERT INTO teams (${columns.join(', ')})\nVALUES (${values})`;
		if (upsert) sql += dialect === 'mysql' ? ' AS new\n' : '\n';
		if (upsert) sql += onConflict('team_name', TEAM_COLUMNS, dialect);
		out.push({ table: 'teams', team: row.team_name, sql: `${sql};` });
	}

	for (const row of tables.conferences) {
		if (!row.team_name) continue;
		const values = { conference: row.conference, division: row.division };
		out.push({
			table: 'conferences',
			team: row.team_name,
			sql: childInsert('conferences', row.team_name, values, upsert, dialect)
		});
	}

	for (const row of tables.personnel) {
		const team = row.team_name;
		const people = [row.owner, row.president, row.head_coach, row.general_manager];
		const columns = ['owner', 'president', 'head_coach', 'general_manager'];
		const head = `INSERT INTO personnel (team_id, ${columns.join(', ')}, extraction_date)`;
		const select = `SELECT t.team_id, ${people.map((v) => literal(v, dialect)).join(', ')}, ${dateLiteral(day, dialect)}\nFROM teams t WHERE t.team_name = ${literal(team, dialect)}`;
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
			sql += `\nAND NOT EXISTS (\n  SELECT 1 FROM personnel p\n  WHERE p.team_id = t.team_id\n    AND p.extraction_date = (SELECT MAX(extraction_date) FROM personnel p2 WHERE p2.team_id = t.team_id)\n    AND ${columns.map((c, i) => notDistinct(c, people[i], dialect)).join('\n    AND ')}\n)`;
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
			sql: childInsert('championships', row.team_name, values, upsert, dialect)
		});
	}
	return out;
}
