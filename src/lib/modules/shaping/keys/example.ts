// Candidate keys for three teams over the five snapshot days: the name and URL the NFL page used,
// the pageid the saved Wikipedia API gives for that page (static/snapshots/<day>/api/, Wikipedia,
// CC BY-SA 4.0), and the team_id the real pipeline gave the team under three load settings.
// keys.test.ts checks every value against the API answers and pipeline runs on both SQL engines.

import { teamUrl } from '#lib/etl/extract/team.ts';

export const DAYS = ['2019-09-01', '2020-09-15', '2022-09-01', '2024-09-01', '2026-12-01'] as const;
export type Day = (typeof DAYS)[number];

export const teams = ['washington', 'raiders', 'patriots'] as const;
export type Team = (typeof teams)[number];

/** The load settings whose team_id the lesson compares. */
export const loads = ['replace', 'upsertName', 'upsertFranchise'] as const;
export type Load = (typeof loads)[number];

export interface DayKeys {
	day: Day;
	team_name: string;
	pageid: number;
	team_id: Record<Load, number>;
}

const days = (names: string[], pageid: number, ids: Record<Load, number[]>): DayKeys[] =>
	DAYS.map((day, i) => ({
		day,
		team_name: names[i],
		pageid,
		team_id: {
			replace: ids.replace[i],
			upsertName: ids.upsertName[i],
			upsertFranchise: ids.upsertFranchise[i]
		}
	}));

export const KEYS: Record<Team, DayKeys[]> = {
	washington: days(
		[
			'Washington Redskins',
			'Washington Football Team',
			'Washington Commanders',
			'Washington Commanders',
			'Washington Commanders'
		],
		33673,
		{
			replace: [20, 52, 84, 116, 148],
			upsertName: [20, 52, 84, 84, 84],
			upsertFranchise: [20, 20, 20, 20, 20]
		}
	),
	raiders: days(
		[
			'Oakland Raiders',
			'Las Vegas Raiders',
			'Las Vegas Raiders',
			'Las Vegas Raiders',
			'Las Vegas Raiders'
		],
		22312,
		{
			replace: [16, 47, 79, 111, 143],
			upsertName: [16, 47, 47, 47, 47],
			upsertFranchise: [16, 16, 16, 16, 16]
		}
	),
	patriots: days(Array(5).fill('New England Patriots'), 21719, {
		replace: [3, 35, 67, 99, 131],
		upsertName: [3, 3, 3, 3, 3],
		upsertFranchise: [3, 3, 3, 3, 3]
	})
};

/** The candidate keys the lesson lines up, natural ones first. */
export const columns = [
	'team_name',
	'url',
	'pageid',
	'replace',
	'upsertName',
	'upsertFranchise'
] as const;
export type Column = (typeof columns)[number];

export function value(row: DayKeys, column: Column): string | number {
	if (column === 'team_name') return row.team_name;
	if (column === 'url') return teamUrl(row.team_name);
	if (column === 'pageid') return row.pageid;
	return row.team_id[column];
}

/** How many different values a column takes over the five days. */
export const distinct = (team: Team, column: Column) =>
	new Set(KEYS[team].map((r) => value(r, column))).size;

/** Days on which the value differs from the day before. */
export const changedOn = (team: Team, column: Column): Day[] =>
	KEYS[team]
		.filter((r, i) => i > 0 && value(r, column) !== value(KEYS[team][i - 1], column))
		.map((r) => r.day);
