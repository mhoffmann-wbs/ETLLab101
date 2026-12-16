// get_static_team_data / get_personnel_data / get_championship_data from the notebook, on one
// parsed team page. A null page means the fetch failed: every field stays None, as in the notebook.

import {
	bsString,
	findAll,
	findParent,
	getText,
	hasClass,
	nextSibling,
	pyStrip,
	squash,
	stripChars
} from '../html/dom.ts';
import type {
	ChampionshipInfo,
	ExtractConfig,
	Field,
	LogEntry,
	PersonnelInfo,
	StaticInfo
} from '../types.ts';

export function teamUrl(teamName: string): string {
	return `https://en.wikipedia.org/wiki/${teamName.replaceAll(' ', '_')}`;
}

/** A `th` that is a section header: by class + exact `.string` (notebook), or by its text alone. */
function isSectionHeader(
	th: Element,
	title: string,
	finder: ExtractConfig['infoboxFinder']
): boolean {
	if (finder === 'class') return hasClass(th, 'infobox-header') && bsString(th) === title;
	return pyStrip(getText(th, ' ')) === title;
}

/** The main infobox of a team page: the one with a "Personnel" section. */
export function findTeamInfobox(
	doc: Document,
	finder: ExtractConfig['infoboxFinder']
): Element | null {
	for (const box of findAll(doc, 'table').filter((t) => hasClass(t, 'infobox'))) {
		if (findAll(box, 'th').some((th) => isSectionHeader(th, 'Personnel', finder))) return box;
	}
	return null;
}

/** The notebook's cell_text: pieces with a space between, no footnote markers like [1] or [a]. */
export function cellText(cell: Element): string {
	const copy = cell.cloneNode(true) as Element;
	for (const sup of findAll(copy, 'sup')) sup.remove();
	return pyStrip(squash(getText(copy, ' ')).replaceAll(' ,', ','));
}

/** (label, td) for every label/value row of an infobox. */
export function infoboxRows(infobox: Element): [string, Element][] {
	const out: [string, Element][] = [];
	for (const row of findAll(infobox, 'tr')) {
		const th = row.querySelector('th');
		const td = row.querySelector('td');
		if (th && td) out.push([getText(th, ' '), td]);
	}
	return out;
}

export function fieldFor(label: string, labels: Record<Field, string[]>): Field | null {
	for (const [field, names] of Object.entries(labels) as [Field, string[]][]) {
		if (names.includes(label)) return field;
	}
	return null;
}

export interface TeamPageResult {
	infobox: boolean;
	static: StaticInfo;
	personnel: PersonnelInfo;
	championships: ChampionshipInfo;
	unknownLabels: string[];
	log: LogEntry[];
}

const YEAR = /\b(1[89]\d{2}|20\d{2})\b/;

function staticInfo(team_name: string, infobox: Element | null, config: ExtractConfig): StaticInfo {
	const info: StaticInfo = {
		team_name,
		city: null,
		state: null,
		stadium: null,
		established_year: null,
		colors: null,
		mascot: null,
		website: null
	};
	if (!infobox) return info;
	for (const [label, td] of infoboxRows(infobox)) {
		const field = fieldFor(label, config.labels);
		if (field === 'established_year') {
			const match = YEAR.exec(cellText(td));
			if (match) info.established_year = Number(match[1]);
		} else if (field === 'stadium') {
			const link = td.querySelector('a');
			let text = cellText(td);
			if (link) {
				info.stadium = getText(link, ' ');
				text = text.replace(info.stadium, '');
			}
			let location = stripChars(text, ' ,');
			const parens = /\(([^)]*)\)/.exec(location);
			if (parens) location = parens[1];
			const parts = location
				.split(',')
				.map(pyStrip)
				.filter((p) => p !== '');
			if (parts.length >= 1) info.city = parts[0];
			if (parts.length >= 2) info.state = parts[1];
		} else if (field === 'colors') {
			info.colors = cellText(td) || null;
		} else if (field === 'mascot') {
			info.mascot = cellText(td) || null;
		} else if (field === 'website') {
			const link = findAll(td, 'a').find((a) => hasClass(a, 'external text'));
			if (link) info.website = link.getAttribute('href');
		}
	}
	return info;
}

function personnelInfo(
	team_name: string,
	infobox: Element | null,
	day: string,
	config: ExtractConfig
): PersonnelInfo {
	const info: PersonnelInfo = {
		team_name,
		owner: null,
		president: null,
		head_coach: null,
		general_manager: null,
		extraction_date: day
	};
	if (!infobox) return info;
	for (const [label, td] of infoboxRows(infobox)) {
		const field = fieldFor(label, config.labels);
		if (
			field === 'owner' ||
			field === 'president' ||
			field === 'head_coach' ||
			field === 'general_manager'
		) {
			info[field] = cellText(td) || null;
		}
	}
	return info;
}

type Category = 'league' | 'super_bowl' | 'conference' | 'division';
const CATEGORY_TITLES: Record<Category, string> = {
	league: 'League championships',
	super_bowl: 'Super Bowl championships',
	conference: 'Conference championships',
	division: 'Division championships'
};

function patternFor(category: Category, kind: ExtractConfig['championshipPattern']): RegExp {
	const title = CATEGORY_TITLES[category];
	return kind === 'colon'
		? new RegExp(`${title}\\s*:\\s*(\\d+)`)
		: new RegExp(`${title}\\s*(?::\\s*(\\d+)|\\(\\s*(\\d+)\\s*\\))`);
}

/** Where the championships section ends: the next section header. */
function endsSection(row: Element, finder: ExtractConfig['infoboxFinder']): boolean {
	if (finder === 'class') return findAll(row, 'th').some((th) => hasClass(th, 'infobox-header'));
	return row.querySelector('th') !== null && row.querySelector('td') === null;
}

function championshipInfo(
	team_name: string,
	infobox: Element | null,
	config: ExtractConfig
): ChampionshipInfo {
	const info: ChampionshipInfo = {
		team_name,
		league_championships: null,
		conference_championships: null,
		division_championships: null
	};
	const header = infobox
		? findAll(infobox, 'th').find((th) =>
				isSectionHeader(th, 'Championships', config.infoboxFinder)
			)
		: undefined;
	if (!header) return info;

	// The section exists, so (in the notebook) a category without a row means zero titles.
	const zero = config.missingAsZero ? 0 : null;
	const counts: Record<Category, number | null> = {
		league: null,
		super_bowl: null,
		conference: zero,
		division: zero
	};
	const separator = config.textMode === 'glued' ? '' : ' ';
	const headerRow = findParent(header, 'tr');
	let row = headerRow ? nextSibling(headerRow, 'tr') : null;
	while (row && !endsSection(row, config.infoboxFinder)) {
		const text = getText(row, separator);
		for (const category of Object.keys(counts) as Category[]) {
			const match = patternFor(category, config.championshipPattern).exec(text);
			if (match) counts[category] = Number(match[1] ?? match[2]);
		}
		row = nextSibling(row, 'tr');
	}
	const league = counts.league ?? counts.super_bowl;
	info.league_championships = league ?? zero;
	info.conference_championships = counts.conference;
	info.division_championships = counts.division;
	return info;
}

/** Runs the three notebook functions on one page (null: the fetch failed). */
export function extractTeamPage(
	doc: Document | null,
	team_name: string,
	day: string,
	config: ExtractConfig
): TeamPageResult {
	const log: LogEntry[] = [];
	const infobox = doc ? findTeamInfobox(doc, config.infoboxFinder) : null;
	if (doc && !infobox)
		log.push({ level: 'warn', code: 'infobox-not-found', params: { team: team_name } });
	const unknownLabels = infobox
		? [...new Set(infoboxRows(infobox).map(([label]) => label))].filter(
				(label) => fieldFor(label, config.labels) === null
			)
		: [];
	return {
		infobox: infobox !== null,
		static: staticInfo(team_name, infobox, config),
		personnel: personnelInfo(team_name, infobox, day, config),
		championships: championshipInfo(team_name, infobox, config),
		unknownLabels,
		log
	};
}
