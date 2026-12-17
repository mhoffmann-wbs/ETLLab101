// Testing a pipeline: six real bugs (the reference pipeline with one setting changed) against three
// kinds of test. Unit tests run the extractor on small hand-written pieces of HTML, modelled on the
// real pages. Golden tests run it on the saved pages of the snapshot days and compare every row with
// the reference's. Data tests are the validation rules on the rows of the run in production
// (2026-12-01). Pages from static/snapshots/ (Wikipedia, CC BY-SA 4.0). testing.test.ts pins every result.

import { cloneConfig } from '#lib/etl/config.ts';
import { extractTeamPage } from '#lib/etl/extract/team.ts';
import { extractTeamsTable } from '#lib/etl/extract/teamsTable.ts';
import type { ParseHtml } from '#lib/etl/html/dom.ts';
import { runPipeline, type RunContext } from '#lib/etl/pipeline.ts';
import { transform } from '#lib/etl/transform/index.ts';
import {
	ruleIds,
	type PipelineConfig,
	type RuleId,
	type TableName,
	type Tables,
	type TeamExtract
} from '#lib/etl/types.ts';
import { validate } from '#lib/etl/validate/index.ts';
import { DAYS, REFERENCE } from '#lib/explorer/presets.ts';

export { DAYS };

/** The day the pipeline runs in production; the days before it are the saved pages. */
export const PRODUCTION = DAYS[DAYS.length - 1];

export const changeIds = [
	'none',
	'caption',
	'markup',
	'names',
	'silentZero',
	'noClean',
	'glued'
] as const;
export type ChangeId = (typeof changeIds)[number];

export const CHANGES: Record<ChangeId, (c: PipelineConfig) => void> = {
	/** A refactoring that changes nothing. */
	none: () => {},
	/** The teams table found by its caption, which only 2026 has in that wording. */
	caption: (c) => (c.extract.tableFinder = 'caption'),
	/** The infobox found by its `infobox-header` class, which the pages of 2019 and 2020 lack. */
	markup: (c) => (c.extract.infoboxFinder = 'class'),
	/** No "American Football Conference" → "AFC": needed while the table had no Conference column. */
	names: (c) => (c.transform.conferenceNames = false),
	/** Only "League championships: 6", not "League championships (6)". */
	silentZero: (c) => (c.extract.championshipPattern = 'colon'),
	/** Team names keep their `*`, `†` and footnote markers. */
	noClean: (c) => (c.extract.cleanNames = false),
	/** The championship rows read as glued text: "6" + "2001" → 62001. */
	glued: (c) => (c.extract.textMode = 'glued')
};

export function configFor(id: ChangeId): PipelineConfig {
	const config = cloneConfig(REFERENCE);
	CHANGES[id](config);
	config.validate.enabled = false;
	config.load.enabled = false;
	return config;
}

// ---- unit tests ------------------------------------------------------------------------------

export const unitIds = [
	'noCaption',
	'footnote',
	'conferenceRow',
	'noHeaderClass',
	'parens',
	'colonThenYears'
] as const;
export type UnitId = (typeof unitIds)[number];

export interface Unit {
	/** What the test feeds the code: a piece of HTML in the shape of a real page. */
	html: string;
	expected: string;
	run: (config: PipelineConfig, parse: ParseHtml) => string;
}

const infobox = (header: string, rows: string) =>
	`<table class="infobox"><tbody>
<tr><th ${header}>Personnel</th></tr>
<tr><th scope="row">Head coach</th><td>Mike Vrabel</td></tr>
<tr><th ${header}>Championships</th></tr>
${rows}
</tbody></table>`;

const HEADER = 'class="infobox-header" colspan="2"';

const page = (html: string, config: PipelineConfig, parse: ParseHtml) =>
	extractTeamPage(parse(html), 'New England Patriots', PRODUCTION, config.extract);

const teamsTable = (html: string, config: PipelineConfig, parse: ParseHtml) =>
	extractTeamsTable(parse(html), config.extract).rows;

const show = (v: unknown) => (v === undefined ? 'nothing' : JSON.stringify(v));

export const UNITS: Record<UnitId, Unit> = {
	noCaption: {
		html: `<table class="wikitable">
<tr><th>Conference</th><th>Division</th><th>Club</th></tr>
<tr><td>AFC</td><td>East</td><td>New England Patriots</td></tr>
</table>`,
		expected: show('New England Patriots'),
		run: (c, p) => show(teamsTable(UNITS.noCaption.html, c, p)[0]?.team_name)
	},
	footnote: {
		html: `<table class="wikitable">
<tr><th>Conference</th><th>Division</th><th>Club</th></tr>
<tr><td>NFC</td><td>East</td><td><a>Washington Commanders</a>*<sup>[a]</sup></td></tr>
</table>`,
		expected: show('Washington Commanders'),
		run: (c, p) => show(teamsTable(UNITS.footnote.html, c, p)[0]?.team_name)
	},
	conferenceRow: {
		html: `<table class="wikitable">
<tr><th>Division</th><th>Team</th></tr>
<tr><th colspan="2">American Football Conference</th></tr>
<tr><td>East</td><td>New England Patriots</td></tr>
</table>`,
		expected: show('AFC'),
		run: (c, p) => {
			const rows = teamsTable(UNITS.conferenceRow.html, c, p);
			const team = page(infobox(HEADER, ''), c, p);
			const teams: TeamExtract[] = [
				{
					team_name: 'New England Patriots',
					url: '',
					fetched: true,
					...team,
					unknownLabels: []
				}
			];
			const out = transform({ tableFound: true, teamsTable: rows, teams }, c.transform);
			return show(out.tables.conferences[0]?.conference);
		}
	},
	noHeaderClass: {
		html: infobox('colspan="2"', ''),
		expected: show('Mike Vrabel'),
		run: (c, p) => show(page(UNITS.noHeaderClass.html, c, p).personnel.head_coach)
	},
	parens: {
		html: infobox(
			HEADER,
			`<tr><td colspan="2"><b><a>League championships</a> (6)</b><br/></td></tr>`
		),
		expected: show(6),
		run: (c, p) => show(page(UNITS.parens.html, c, p).championships.league_championships)
	},
	colonThenYears: {
		html: infobox(
			HEADER,
			`<tr><td colspan="2"><ul><li><b><a>Super Bowl championships</a>:</b> 6<br/><a>2001</a> (<a>XXXVI</a>)</li></ul></td></tr>`
		),
		expected: show(6),
		run: (c, p) => show(page(UNITS.colonThenYears.html, c, p).championships.league_championships)
	}
};

export interface UnitResult {
	pass: boolean;
	expected: string;
	got: string;
}

export function runUnit(id: UnitId, change: ChangeId, parse: ParseHtml): UnitResult {
	const unit = UNITS[id];
	const got = unit.run(configFor(change), parse);
	return { pass: got === unit.expected, expected: unit.expected, got };
}

// ---- golden and data tests -------------------------------------------------------------------

const TABLES: TableName[] = ['teams', 'conferences', 'personnel', 'championships'];

export interface GoldenDiff {
	/** Rows that differ from the reference's rows of that day (missing and extra rows included). */
	rows: number;
	/** The first difference, for the details: a column of a row, or a whole row (column null). */
	first: {
		table: TableName;
		team: string | null;
		column: string | null;
		expected: unknown;
		got: unknown;
	} | null;
}

type Row = Record<string, unknown> & { team_name: string | null };

export function golden(reference: Tables, tables: Tables): GoldenDiff {
	let rows = 0;
	let first: GoldenDiff['first'] = null;
	for (const table of TABLES) {
		const a = reference[table] as unknown as Row[];
		const b = tables[table] as unknown as Row[];
		for (let i = 0; i < Math.max(a.length, b.length); i++) {
			if (JSON.stringify(a[i]) === JSON.stringify(b[i])) continue;
			rows++;
			if (first) continue;
			const team = a[i]?.team_name ?? b[i]?.team_name ?? null;
			const column = a[i] && b[i] ? Object.keys(a[i]).find((k) => a[i][k] !== b[i][k])! : null;
			first = {
				table,
				team,
				column,
				expected: column ? a[i][column] : a[i] ? 'a row' : 'no row',
				got: column ? b[i][column] : b[i] ? 'a row' : 'no row'
			};
		}
	}
	return { rows, first };
}

/** The validation rules, all reporting, on the rows of one run. */
export function dataTests(tables: Tables, day: string): Partial<Record<RuleId, number>> {
	const rules = Object.fromEntries(ruleIds.map((r) => [r, 'warn'])) as Record<RuleId, 'warn'>;
	const out: Partial<Record<RuleId, number>> = {};
	for (const v of validate(tables, day, { enabled: true, rules }).violations) {
		out[v.rule] = (out[v.rule] ?? 0) + 1;
	}
	return out;
}

export async function rowsOf(id: ChangeId, day: string, ctx: RunContext): Promise<Tables> {
	const trace = await runPipeline(configFor(id), day, ctx);
	const stage = trace.stages.find((s) => s.id === 'transform');
	if (stage?.id !== 'transform' || !stage.detail) throw new Error('no transform stage');
	return stage.detail.tables;
}

export interface Measured {
	golden: Record<ChangeId, Record<string, GoldenDiff>>;
	data: Record<ChangeId, Partial<Record<RuleId, number>>>;
}

/** Every change on every day: what the golden tests and the data tests see. No database is written. */
export async function measure(ctx: RunContext): Promise<Measured> {
	const reference: Record<string, Tables> = {};
	for (const day of DAYS) reference[day] = await rowsOf('none', day, ctx);
	const out: Measured = {
		golden: {} as Measured['golden'],
		data: {} as Measured['data']
	};
	for (const id of changeIds) {
		out.golden[id] = {};
		for (const day of DAYS) {
			const tables = id === 'none' ? reference[day] : await rowsOf(id, day, ctx);
			out.golden[id][day] = golden(reference[day], tables);
			if (day === PRODUCTION) out.data[id] = dataTests(tables, day);
		}
	}
	return out;
}

export interface Verdict {
	unit: UnitId[];
	golden: string[];
	data: RuleId[];
}

/** Which tests fail for a change: the unit tests that exist, the golden tests on the saved days. */
export function verdict(
	id: ChangeId,
	m: Measured,
	units: readonly UnitId[],
	saved: readonly string[],
	parse: ParseHtml
): Verdict {
	return {
		unit: units.filter((u) => !runUnit(u, id, parse).pass),
		golden: saved.filter((d) => m.golden[id][d].rows > 0),
		data: ruleIds.filter((r) => (m.data[id][r] ?? 0) > 0)
	};
}
