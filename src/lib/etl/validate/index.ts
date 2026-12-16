// The notebook's validate_tables as rules on the rows before they are loaded. Each rule can only
// report (warn), keep the row out of the load (quarantine) or stop the run before the load.

import type {
	RuleAction,
	RuleId,
	TableName,
	Tables,
	ValidateConfig,
	ValidateDetail,
	Violation
} from '../types.ts';

const CONFERENCES = ['AFC', 'NFC'];
const DIVISIONS = ['East', 'North', 'South', 'West'];
const CHAMPIONSHIP_COLUMNS = [
	'league_championships',
	'conference_championships',
	'division_championships'
] as const;

type Value = string | number | null;

export function validate(tables: Tables, day: string, config: ValidateConfig): ValidateDetail {
	const violations: Violation[] = [];
	const year = Number(day.slice(0, 4));

	const check = (
		rule: RuleId,
		table: TableName,
		team: string | null,
		column: string | null,
		value: Value
	) => {
		const action: RuleAction = config.rules[rule];
		if (action === 'off') return;
		// A table-level rule has no row to quarantine: it reports instead.
		const effective = action === 'quarantine' && team === null ? 'warn' : action;
		violations.push({ rule, action: effective, table, team, column, value });
	};

	if (tables.teams.length !== 32) check('team_count', 'teams', null, null, tables.teams.length);

	for (const row of tables.conferences) {
		if (!CONFERENCES.includes(row.conference ?? '')) {
			check('conference_values', 'conferences', row.team_name, 'conference', row.conference);
		}
		if (!DIVISIONS.includes(row.division ?? '')) {
			check('division_values', 'conferences', row.team_name, 'division', row.division);
		}
	}

	for (const row of tables.teams) {
		const y = row.established_year;
		if (y !== null && (y < 1890 || y > year)) {
			check('year_range', 'teams', row.team_name, 'established_year', y);
		}
		if (y === null) check('has_established_year', 'teams', row.team_name, 'established_year', null);
		if (row.stadium === null) check('has_stadium', 'teams', row.team_name, 'stadium', null);
	}

	// As in the notebook, a missing count fails the range check too: "between 0 and 50" is unknown.
	for (const row of tables.championships) {
		for (const column of CHAMPIONSHIP_COLUMNS) {
			const n = row[column];
			if (n === null || n < 0 || n > 50) {
				check('championship_range', 'championships', row.team_name, column, n);
			}
		}
	}

	for (const row of tables.personnel) {
		if (row.head_coach === null)
			check('has_head_coach', 'personnel', row.team_name, 'head_coach', null);
	}

	const stopped = violations.some((v) => v.action === 'stop');
	const out: Record<TableName, Set<string>> = {
		teams: new Set(),
		conferences: new Set(),
		personnel: new Set(),
		championships: new Set()
	};
	for (const v of violations) {
		if (v.action !== 'quarantine' || v.team === null) continue;
		// Without its team row, no other row of the team can be loaded (foreign keys).
		if (v.table === 'teams') for (const set of Object.values(out)) set.add(v.team);
		else out[v.table].add(v.team);
	}
	const keep = <T extends { team_name: string | null }>(table: TableName, rows: T[]) =>
		rows.filter((r) => r.team_name === null || !out[table].has(r.team_name));

	return {
		violations,
		quarantined: (Object.keys(out) as TableName[]).flatMap((table) =>
			[...out[table]].map((team) => ({ table, team }))
		),
		tables: {
			teams: keep('teams', tables.teams),
			conferences: keep('conferences', tables.conferences),
			personnel: keep('personnel', tables.personnel),
			championships: keep('championships', tables.championships)
		},
		stopped
	};
}
