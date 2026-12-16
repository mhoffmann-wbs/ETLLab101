// The personnel rows a pipeline keeps when it loads only changes (load.personnel = 'changes'):
// derived from the five appended runs in shaping/dedupe (static/snapshots/, Wikipedia, CC BY-SA 4.0).
// history.test.ts checks them against the real pipeline and the SQL on both engines.

import { DAYS, ROWS, SHOWN, type PersonnelRow } from '../../shaping/dedupe/example.ts';

export { DAYS, SHOWN };

const people = (r: PersonnelRow) => JSON.stringify(r.slice(2));

/** Every row whose people differ from that team's row before: one row per version. */
export const CHANGES: PersonnelRow[] = (() => {
	const last = new Map<string, string>();
	return ROWS.filter((r) => {
		const changed = last.get(r[0]) !== people(r);
		last.set(r[0], people(r));
		return changed;
	});
})();

export interface Version {
	row: PersonnelRow;
	valid_from: string;
	/** The day the next version was seen (exclusive), null for the current one. */
	valid_to: string | null;
}

/** A team's versions, oldest first: valid_to is the next row's extraction date (LEAD). */
export function versions(team: string): Version[] {
	const rows = CHANGES.filter((r) => r[0] === team);
	return rows.map((row, i) => ({ row, valid_from: row[1], valid_to: rows[i + 1]?.[1] ?? null }));
}

/** The version valid on a day: valid_from <= day < valid_to. Null before the first snapshot. */
export function asOf(team: string, day: string): Version | null {
	return (
		versions(team).find((v) => v.valid_from <= day && (v.valid_to === null || day < v.valid_to)) ??
		null
	);
}

export const COLUMNS = [
	'team_name',
	'extraction_date',
	'owner',
	'president',
	'head_coach',
	'general_manager'
] as const;

const lit = (v: string | null) => (v === null ? 'NULL' : `'${v.replaceAll("'", "''")}'`);

/** The change rows as a table `personnel_changes` (team_name instead of team_id). */
export function setupSql(): string {
	const values = CHANGES.map((r) => `  (${r.map(lit).join(', ')})`).join(',\n');
	return `DROP TABLE IF EXISTS personnel_changes;
CREATE TABLE personnel_changes (team_name VARCHAR(255), extraction_date DATE, owner TEXT,
  president TEXT, head_coach TEXT, general_manager TEXT);
INSERT INTO personnel_changes VALUES
${values};`;
}

/** valid_from / valid_to with LEAD, then the version valid on `day`. */
export function query(team: string, day: string): string {
	return `WITH history AS (
  SELECT team_name, head_coach, general_manager,
         extraction_date AS valid_from,
         LEAD(extraction_date) OVER (
           PARTITION BY team_name ORDER BY extraction_date
         ) AS valid_to
  FROM personnel_changes
)
SELECT team_name, head_coach, general_manager, valid_from, valid_to
FROM history
WHERE team_name = ${lit(team)}
  AND valid_from <= '${day}'
  AND (valid_to IS NULL OR '${day}' < valid_to);`;
}
