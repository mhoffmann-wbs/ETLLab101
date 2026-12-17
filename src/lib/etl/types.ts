// The contract of the ETL engine: the config a pipeline runs with and the Trace it returns.
// Pure data, no UI: the Explorer and the modules only render these.

import type { SchemaOptions } from '#lib/sql/dataset/index.ts';
import type { Dialect, ExecOutcome } from '#lib/sql/types.ts';

// ---------------------------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------------------------

/** The infobox fields a label can map to (the notebook's LABEL_ALIASES keys). */
export const fields = [
	'established_year',
	'stadium',
	'colors',
	'mascot',
	'website',
	'owner',
	'president',
	'general_manager',
	'head_coach'
] as const;
export type Field = (typeof fields)[number];

export interface HttpConfig {
	/** Send a descriptive User-Agent. Without one, Wikipedia answers 403 to every request. */
	userAgent: boolean;
	/** Give up on a request after this long; null waits forever (a hanging server stalls the run). */
	timeoutMs: number | null;
	/** Extra attempts after a 429, a 5xx or a timeout (never after 403/404). */
	retries: number;
	/** Wait before a retry: always 1 s, or 1 s, 2 s, 4 s … (a Retry-After header wins). */
	backoff: 'fixed' | 'exponential';
	/** Polite pause before every request. */
	delayMs: number;
	/** Fetch every URL once per run (the notebook's fetch_soup cache) instead of once per use. */
	cache: boolean;
}

export interface ExtractConfig {
	/** Find the teams table by its caption (notebook regex) or by its header names. */
	tableFinder: 'caption' | 'headers';
	/** Read conference/division/team from columns 0/1/2 (notebook) or by header name. */
	columnMap: 'position' | 'headers';
	/** Remove footnote markers and the `*`/`†` signs from team names ("Washington Commanders *"). */
	cleanNames: boolean;
	/** Find the team infobox by `th.infobox-header` "Personnel" (notebook) or by the text alone. */
	infoboxFinder: 'class' | 'text';
	/** Every label accepted per field. */
	labels: Record<Field, string[]>;
	/** How the championship rows are read as text: glued pieces give the 62001 bug. */
	textMode: 'glued' | 'spaced';
	/** "League championships: 6" only (notebook), or also "League championships (6)". */
	championshipPattern: 'colon' | 'colon-or-parens';
	/** A championship category without a matching row counts as 0 (notebook) or stays NULL. */
	missingAsZero: boolean;
}

export interface TransformConfig {
	/** "American Football Conference" → "AFC" (needed when the table has no Conference column). */
	conferenceNames: boolean;
}

export const ruleIds = [
	'team_count',
	'conference_values',
	'division_values',
	'year_range',
	'championship_range',
	'has_established_year',
	'has_stadium',
	'has_head_coach'
] as const;
export type RuleId = (typeof ruleIds)[number];
/** What a failing rule does: report it, keep the row out of the load, or stop before loading. */
export type RuleAction = 'off' | 'warn' | 'quarantine' | 'stop';

export interface ValidateConfig {
	enabled: boolean;
	rules: Record<RuleId, RuleAction>;
}

export interface LoadConfig {
	enabled: boolean;
	/** teams, conferences, championships: delete everything first, plain INSERT, or upsert. */
	strategy: 'replace' | 'append' | 'upsert';
	/** personnel: a row every run, a row only when something changed (notebook), or only the latest. */
	personnel: 'append' | 'changes' | 'latest';
	/**
	 * Identify a team by its name, by its franchise (a hand-kept list of renames updates the name), or
	 * by its Wikipedia page id (one API request per run; a rename keeps the id).
	 */
	keyBy: 'name' | 'franchise' | 'pageid';
	/** Wrap the whole load in BEGIN … COMMIT, rolled back on the first error. */
	transaction: boolean;
	/** One INSERT per row, or one per table (the rows as a list after VALUES). */
	rowsPerStatement: 1 | 32;
}

export interface PipelineConfig {
	http: HttpConfig;
	extract: ExtractConfig;
	transform: TransformConfig;
	validate: ValidateConfig;
	load: LoadConfig;
}

// ---------------------------------------------------------------------------------------------
// Extracted records (the notebook's dicts)
// ---------------------------------------------------------------------------------------------

export interface TeamsTableRow {
	conference: string | null;
	division: string | null;
	team_name: string | null;
}

export interface StaticInfo {
	team_name: string;
	city: string | null;
	state: string | null;
	stadium: string | null;
	established_year: number | null;
	colors: string | null;
	mascot: string | null;
	website: string | null;
	/** Only with `keyBy: 'pageid'`: the page id the API gave for the team's title (null: none). */
	page_id?: number | null;
}

export interface PersonnelInfo {
	team_name: string;
	owner: string | null;
	president: string | null;
	head_coach: string | null;
	general_manager: string | null;
	extraction_date: string;
}

export interface ChampionshipInfo {
	team_name: string;
	league_championships: number | null;
	conference_championships: number | null;
	division_championships: number | null;
}

// ---------------------------------------------------------------------------------------------
// Trace
// ---------------------------------------------------------------------------------------------

export type StageId = 'fetch' | 'extract' | 'transform' | 'validate' | 'load' | 'report';
export const stageIds: StageId[] = ['fetch', 'extract', 'transform', 'validate', 'load', 'report'];
export type StageStatus = 'ok' | 'warn' | 'error' | 'skipped';

/**
 * One log line, as a code plus parameters so the UI can word it in either language.
 * `team` / `url` / `table` name what it is about.
 */
export interface LogEntry {
	level: 'info' | 'warn' | 'error';
	code: string;
	params?: Record<string, string | number | null>;
}

export interface Attempt {
	/** HTTP status, or null when there was no answer (timeout, hang). */
	status: number | null;
	error?: 'timeout' | 'hang';
	/** Simulated time this attempt took, the pause before it included. */
	ms: number;
	/** The pause before sending (polite delay + backoff or Retry-After), part of `ms`. */
	wait: number;
	/** The answer came from a synthetic World event, not from the real snapshot. */
	synthetic?: boolean;
}

export interface HttpRequest {
	url: string;
	attempts: Attempt[];
	/** Served from the run's cache: no request went out. */
	cached: boolean;
	ok: boolean;
}

export interface FetchDetail {
	requests: HttpRequest[];
	/** Requests that actually went out (attempts summed, cache hits excluded). */
	sent: number;
	/** Simulated duration of all requests. */
	ms: number;
}

export interface TeamExtract {
	team_name: string;
	url: string;
	/** The page could not be fetched: every field is None, as in the notebook. */
	fetched: boolean;
	infobox: boolean;
	static: StaticInfo;
	personnel: PersonnelInfo;
	championships: ChampionshipInfo;
	/** Infobox labels that map to no field (the notebook's unknown_labels). */
	unknownLabels: string[];
}

export interface ExtractDetail {
	tableFound: boolean;
	teamsTable: TeamsTableRow[];
	teams: TeamExtract[];
}

export interface Tables {
	teams: StaticInfo[];
	conferences: TeamsTableRow[];
	personnel: PersonnelInfo[];
	championships: ChampionshipInfo[];
}
export type TableName = keyof Tables;

export interface TransformDetail {
	tables: Tables;
	/** Conference names the normalisation changed: raw → short. */
	renamed: { from: string; to: string }[];
}

export interface Violation {
	rule: RuleId;
	action: Exclude<RuleAction, 'off'>;
	table: TableName;
	team: string | null;
	column: string | null;
	value: string | number | null;
}

export interface ValidateDetail {
	violations: Violation[];
	/** Rows kept out of the load. */
	quarantined: { table: TableName; team: string }[];
	/** Rows that go on to the load. */
	tables: Tables;
	stopped: boolean;
}

export interface Statement {
	table: TableName | null;
	/** The team a row-by-row statement is about. */
	team: string | null;
	/** The teams a statement with several rows covers (then `team` is null). */
	teams?: string[];
	/** The text in the selected dialect (what the reader sees). */
	sql: string;
	/** What ran: the same, except for MySQL, which runs the PostgreSQL text. */
	ran: boolean;
	ok: boolean;
	rowsAffected: number | null;
	error?: string;
	/** Failed because of a synthetic World event (the connection dropped). */
	synthetic?: boolean;
}

export interface LoadDetail {
	statements: Statement[];
	committed: boolean;
	rolledBack: boolean;
}

export type Counts = Record<TableName, number>;

export interface ReportDetail {
	before: Counts;
	after: Counts;
}

interface StageBase<I extends StageId, D> {
	id: I;
	status: StageStatus;
	log: LogEntry[];
	detail: D | null;
}

export type StageRecord =
	| StageBase<'fetch', FetchDetail>
	| StageBase<'extract', ExtractDetail>
	| StageBase<'transform', TransformDetail>
	| StageBase<'validate', ValidateDetail>
	| StageBase<'load', LoadDetail>
	| StageBase<'report', ReportDetail>;

export interface Trace {
	day: string;
	dialect: Dialect;
	stages: StageRecord[];
}

/** The database a pipeline loads into: one of the named browser databases, or a Node engine in tests. */
export interface Db {
	exec(sql: string): Promise<ExecOutcome>;
	/** Back to the empty target schema, with the columns `schema` adds (see `schemaOptions`). */
	reset(schema?: SchemaOptions): Promise<void>;
}
