// The Patriots' row as the run of 2024-09-01 left it, and what the run of 2026-12-01 brings, from
// static/snapshots/ (Wikipedia, CC BY-SA 4.0). upsert.test.ts checks both against the real pipeline
// and every outcome on both engines.

import { schemaScript } from '#lib/sql/dataset/index.ts';
import type { Dialect } from '#lib/sql/types.ts';

export const TEAM = 'New England Patriots';

export interface TeamRow {
	team_id: number;
	team_name: string;
	stadium: string | null;
	mascot: string | null;
	website: string | null;
}

/** teams before the load: the first three teams of 2024-09-01 (the infobox had no stadium yet). */
export const BEFORE: TeamRow[] = [
	{
		team_id: 1,
		team_name: 'Buffalo Bills',
		stadium: null,
		mascot: 'Billy Buffalo',
		website: 'https://www.buffalobills.com/'
	},
	{
		team_id: 2,
		team_name: 'Miami Dolphins',
		stadium: null,
		mascot: 'T. D.',
		website: 'https://www.miamidolphins.com/'
	},
	{
		team_id: 3,
		team_name: TEAM,
		stadium: null,
		mascot: 'Pat Patriot',
		website: 'https://www.patriots.com/'
	}
];

/** The two values of 2026-12-01 the statement writes. It leaves mascot out. */
export const INCOMING = { stadium: 'Gillette Stadium', website: 'http://patriots.com' };

export const variants = ['insert', 'ignore', 'update', 'replace'] as const;
export type Variant = (typeof variants)[number];

const q = (v: string | null) => (v === null ? 'NULL' : `'${v.replaceAll("'", "''")}'`);
const COLUMNS = '(team_name, stadium, website)';
const VALUES = `VALUES (${q(TEAM)}, ${q(INCOMING.stadium)}, ${q(INCOMING.website)})`;

/** The statement per dialect. PostgreSQL has no REPLACE, so it deletes and inserts. */
export function statement(variant: Variant, dialect: Dialect): string {
	const insert = `INSERT INTO teams ${COLUMNS}\n${VALUES}`;
	if (variant === 'insert') return `${insert};`;
	if (variant === 'ignore')
		return dialect === 'mysql'
			? `INSERT IGNORE INTO teams ${COLUMNS}\n${VALUES};`
			: `${insert}\nON CONFLICT (team_name) DO NOTHING;`;
	if (variant === 'update') {
		if (dialect === 'mysql')
			return `${insert} AS new\nON DUPLICATE KEY UPDATE\n  stadium = new.stadium,\n  website = new.website;`;
		const ex = dialect === 'sqlite' ? 'excluded' : 'EXCLUDED';
		return `${insert}\nON CONFLICT (team_name) DO UPDATE SET\n  stadium = ${ex}.stadium,\n  website = ${ex}.website;`;
	}
	if (dialect === 'sqlite') return `INSERT OR REPLACE INTO teams ${COLUMNS}\n${VALUES};`;
	if (dialect === 'mysql') return `REPLACE INTO teams ${COLUMNS}\n${VALUES};`;
	return `DELETE FROM teams WHERE team_name = ${q(TEAM)};\n${insert};`;
}

/**
 * A fresh target schema (so the ids start at 1 again) plus the 2024 rows; with `children`,
 * conferences points at the teams.
 */
export function setupSql(children: boolean, dialect: Dialect): string {
	const rows = BEFORE.map(
		(r) => `  (${[q(r.team_name), q(r.stadium), q(r.mascot), q(r.website)].join(', ')})`
	).join(',\n');
	const child = children
		? `\nINSERT INTO conferences (team_id, conference, division) VALUES\n  (1, 'AFC', 'East'),\n  (2, 'AFC', 'East'),\n  (3, 'AFC', 'East');`
		: '';
	const drop = ['personnel', 'championships', 'conferences', 'teams']
		.map((t) => `DROP TABLE IF EXISTS ${t};`)
		.join('\n');
	return `${drop}\n${schemaScript(dialect === 'mysql' ? 'postgres' : dialect)}
INSERT INTO teams (team_name, stadium, mascot, website) VALUES\n${rows};${child}`;
}

export const QUERY = `SELECT team_id, team_name, stadium, mascot, website
FROM teams
WHERE team_name = ${q(TEAM)};`;

export type Failure = 'unique' | 'foreign-key';

export interface Outcome {
	ok: boolean;
	failure: Failure | null;
	/** The Patriots' row after the statement. */
	row: TeamRow;
}

/** What each variant does to the Patriots' row. The database numbers a new row 4. */
export function outcome(variant: Variant, children: boolean): Outcome {
	const before = BEFORE[2];
	const fail = (failure: Failure) => ({ ok: false, failure, row: before });
	if (variant === 'insert') return fail('unique');
	if (variant === 'ignore') return { ok: true, failure: null, row: before };
	if (variant === 'update') return { ok: true, failure: null, row: { ...before, ...INCOMING } };
	if (children) return fail('foreign-key');
	return {
		ok: true,
		failure: null,
		row: { team_id: 4, team_name: TEAM, mascot: null, ...INCOMING }
	};
}
