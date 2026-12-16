// Shapes the extracted records into the four target tables (one row per team and table).

import type { ExtractDetail, Tables, TransformConfig, TransformDetail } from '../types.ts';

export const CONFERENCE_NAMES: Record<string, string> = {
	'American Football Conference': 'AFC',
	'National Football Conference': 'NFC'
};

export function emptyTables(): Tables {
	return { teams: [], conferences: [], personnel: [], championships: [] };
}

export function transform(extract: ExtractDetail, config: TransformConfig): TransformDetail {
	const tables = emptyTables();
	const renamed = new Map<string, string>();
	const seen = new Set<string>();

	for (const team of extract.teams) {
		if (seen.has(team.team_name)) continue; // the notebook's .unique()
		seen.add(team.team_name);
		tables.teams.push({ ...team.static });
		tables.personnel.push({ ...team.personnel });
		tables.championships.push({ ...team.championships });
	}

	const placed = new Set<string>();
	for (const row of extract.teamsTable) {
		if (!row.team_name || !seen.has(row.team_name) || placed.has(row.team_name)) continue;
		placed.add(row.team_name);
		let conference = row.conference;
		if (config.conferenceNames && conference && CONFERENCE_NAMES[conference]) {
			renamed.set(conference, CONFERENCE_NAMES[conference]);
			conference = CONFERENCE_NAMES[conference];
		}
		tables.conferences.push({ ...row, conference });
	}

	return { tables, renamed: [...renamed].map(([from, to]) => ({ from, to })) };
}
