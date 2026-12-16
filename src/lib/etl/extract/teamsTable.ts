// get_nfl_teams_from_wiki() from the notebook, with two knobs: how the table is found and how its
// columns are read. The notebook's choices (caption regex, columns 0/1/2) only work on 2026.

import { bsString, findAll, findParent, getText, pyStrip } from '../html/dom.ts';
import { buildGrid, type Grid } from '../html/grid.ts';
import type { ExtractConfig, LogEntry, TeamsTableRow } from '../types.ts';

export interface TeamsTableResult {
	table: Element | null;
	grid: Grid | null;
	rows: TeamsTableRow[];
	log: LogEntry[];
}

const CAPTION = /National Football League teams/i;

/** The notebook's `re.sub(r'\[.*?\]|\*|\†', '', team).strip()`. */
export function cleanTeamName(name: string): string {
	return pyStrip(name.replace(/\[.*?\]|\*|†/g, ''));
}

function headerTexts(table: Element): string[] {
	const first = table.querySelector('tr');
	if (!first) return [];
	return [...first.querySelectorAll('th')].map((th) =>
		pyStrip(getText(th).replace(/\[.*?\]/g, '')).toLowerCase()
	);
}

function isTeamsHeader(headers: string[]): boolean {
	return headers.includes('division') && (headers.includes('team') || headers.includes('club'));
}

/** Finds the teams table: by its caption (notebook) or by a header row with Division and Team/Club. */
export function findTeamsTable(
	doc: Document,
	finder: ExtractConfig['tableFinder']
): Element | null {
	if (finder === 'caption') {
		const caption = findAll(doc, 'caption').find((c) => {
			const s = bsString(c);
			return s !== null && CAPTION.test(s);
		});
		return caption ? findParent(caption, 'table') : null;
	}
	return findAll(doc, 'table').find((t) => isTeamsHeader(headerTexts(t))) ?? null;
}

export function extractTeamsTable(doc: Document, config: ExtractConfig): TeamsTableResult {
	const log: LogEntry[] = [];
	const table = findTeamsTable(doc, config.tableFinder);
	if (!table) {
		log.push({ level: 'error', code: 'table-not-found' });
		return { table, grid: null, rows: [], log };
	}
	const grid = buildGrid(findAll(table, 'tr'));
	const values = grid.slots.map((row) => row.map((slot) => slot?.value ?? null));

	let pick: (row: (string | null)[]) => [string | null, string | null, string | null] | null;
	if (config.columnMap === 'position') {
		pick = (row) => [row[0] ?? null, row[1] ?? null, row[2] ?? null];
	} else {
		const headers = values[0].map((h) => pyStrip((h ?? '').replace(/\[.*?\]/g, '')).toLowerCase());
		const conf = headers.indexOf('conference');
		const div = headers.indexOf('division');
		const team = headers.findIndex((h) => h === 'team' || h === 'club');
		if (div < 0 || team < 0) {
			log.push({ level: 'error', code: 'columns-not-found' });
			return { table, grid, rows: [], log };
		}
		// Without a Conference column, the conference is a full-width row above its teams.
		let section: string | null = null;
		pick = (row) => {
			const distinct = new Set(row.filter((v) => v !== null));
			if (row.length > 1 && distinct.size === 1) {
				section = [...distinct][0];
				return null;
			}
			return [conf >= 0 ? row[conf] : section, row[div], row[team]];
		};
	}

	const rows: TeamsTableRow[] = [];
	for (const row of values.slice(1)) {
		const picked = pick(row);
		if (!picked) continue;
		const [conference, division, raw] = picked;
		const team_name = raw && config.cleanNames ? cleanTeamName(raw) : raw;
		rows.push({ conference, division, team_name });
	}
	return { table, grid, rows, log };
}
