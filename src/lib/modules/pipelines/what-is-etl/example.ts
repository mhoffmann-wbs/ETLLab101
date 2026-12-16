// One team through the three steps, on 2026-12-01: the New England Patriots, from
// static/snapshots/2026-12-01/National_Football_League.html and New_England_Patriots.html.
// Wikipedia, CC BY-SA 4.0.

import { NOTEBOOK } from '#lib/etl/config.ts';
import { extractTeamsTable } from '#lib/etl/extract/teamsTable.ts';
import {
	cellText,
	extractTeamPage,
	fieldFor,
	findTeamInfobox,
	infoboxRows,
	teamUrl
} from '#lib/etl/extract/team.ts';
import { planLoad, type PlannedStatement } from '#lib/etl/load/sql.ts';
import { transform } from '#lib/etl/transform/index.ts';
import type { ExtractDetail, Field, Tables, TeamExtract } from '#lib/etl/types.ts';
import type { Dialect } from '#lib/sql/types.ts';

export const DAY = '2026-12-01';
export const TEAM = 'New England Patriots';
export const TEAM_URL = teamUrl(TEAM);

/** The infobox rows the lesson shows: label, the value as the page has it, and the field it feeds. */
const SHOWN: Field[] = ['established_year', 'stadium', 'owner', 'head_coach'];

export interface InfoRow {
	label: string;
	value: string;
	field: Field;
}

export interface Extracted {
	/** The teams-table row of the Patriots: conference, division, team_name. */
	teamsRow: { conference: string | null; division: string | null; team_name: string | null };
	/** A few real infobox rows (label → value) of the team page. */
	infobox: InfoRow[];
	/** What extract hands to transform. */
	detail: ExtractDetail;
	record: TeamExtract;
}

/** extract(day) → records: the teams-table row and the team page, as the notebook reads them. */
export function extractPatriots(nflDoc: Document, teamDoc: Document, day = DAY): Extracted {
	const table = extractTeamsTable(nflDoc, NOTEBOOK.extract);
	const teamsRow = table.rows.find((r) => r.team_name === TEAM) ?? {
		conference: null,
		division: null,
		team_name: null
	};
	const page = extractTeamPage(teamDoc, TEAM, day, NOTEBOOK.extract);
	const box = findTeamInfobox(teamDoc, NOTEBOOK.extract.infoboxFinder);
	const infobox: InfoRow[] = [];
	for (const [label, td] of box ? infoboxRows(box) : []) {
		const field = fieldFor(label, NOTEBOOK.extract.labels);
		if (field && SHOWN.includes(field)) infobox.push({ label, value: cellText(td), field });
	}
	const record: TeamExtract = {
		team_name: TEAM,
		url: TEAM_URL,
		fetched: true,
		infobox: page.infobox,
		static: page.static,
		personnel: page.personnel,
		championships: page.championships,
		unknownLabels: page.unknownLabels
	};
	return {
		teamsRow,
		infobox,
		detail: { tableFound: true, teamsTable: [teamsRow], teams: [record] },
		record
	};
}

/** transform(records) → one row per target table. */
export function transformPatriots(extracted: Extracted): Tables {
	return transform(extracted.detail, NOTEBOOK.transform).tables;
}

/** load(rows) → the SQL statements, written for the dialect. */
export function loadPatriots(tables: Tables, dialect: Dialect, day = DAY): PlannedStatement[] {
	return planLoad(tables, NOTEBOOK.load, dialect, day);
}

export type Cell = string | number | null;

export interface Section {
	name: string;
	columns: string[];
	rows: Cell[][];
}

/** The records extract returns, as key/value lists: one per kind of record. */
export function recordSections(
	extracted: Extracted
): { name: string; entries: [string, Cell][] }[] {
	const { record, teamsRow } = extracted;
	return [
		{ name: 'teams_table_row', entries: Object.entries(teamsRow) },
		{ name: 'static', entries: Object.entries(record.static) },
		{ name: 'personnel', entries: Object.entries(record.personnel) },
		{ name: 'championships', entries: Object.entries(record.championships) }
	];
}

/** The rows transform returns: one table each, with its column headers. */
export function tableSections(tables: Tables): Section[] {
	return (Object.keys(tables) as (keyof Tables)[]).map((name) => {
		const rows = tables[name] as unknown as Record<string, Cell>[];
		const columns = Object.keys(rows[0] ?? {});
		return { name, columns, rows: rows.map((r) => columns.map((c) => r[c])) };
	});
}
