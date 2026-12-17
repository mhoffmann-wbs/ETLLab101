// runPipeline(config, day) → Trace: one record per stage, `skipped` when a stage is off or has
// nothing to work on. The UI renders traces and never re-implements a stage.

import type { Cell, Dialect } from '#lib/sql/types.ts';
import { schemaOptions } from './config.ts';
import { extractTeamPage, teamUrl } from './extract/team.ts';
import { extractTeamsTable } from './extract/teamsTable.ts';
import type { ParseHtml } from './html/dom.ts';
import { planLoad } from './load/sql.ts';
import { API_URL } from './sources/wikiApi.ts';
import type { World } from './sources/world.ts';
import { transform } from './transform/index.ts';
import type {
	Attempt,
	Counts,
	Db,
	ExtractDetail,
	FetchDetail,
	HttpConfig,
	LoadConfig,
	LoadDetail,
	LogEntry,
	PipelineConfig,
	HttpRequest,
	StageRecord,
	StageStatus,
	TableName,
	Tables,
	TeamExtract,
	Trace
} from './types.ts';
import { validate } from './validate/index.ts';

export const NFL_URL = 'https://en.wikipedia.org/wiki/National_Football_League';
export const tableNames: TableName[] = ['teams', 'conferences', 'personnel', 'championships'];

export interface RunContext {
	world: World;
	parse: ParseHtml;
	db: Db;
	dialect: Dialect;
}

// ---------------------------------------------------------------------------------------------
// fetch
// ---------------------------------------------------------------------------------------------

const RETRYABLE = new Set([429, 500, 502, 503]);

/**
 * Fetches pages for one run: retries, backoff, polite delay and the cache, on a simulated clock.
 * Exported for lessons that show one stage of the fetch on its own; the pipeline uses it the same way.
 */
export class Fetcher {
	requests: HttpRequest[] = [];
	ms = 0;
	hung = false;
	private cache = new Map<string, string | null>();

	constructor(
		private world: World,
		private day: string,
		private http: HttpConfig
	) {}

	async get(url: string): Promise<string | null> {
		if (this.http.cache && this.cache.has(url)) {
			const html = this.cache.get(url) ?? null;
			this.requests.push({ url, attempts: [], cached: true, ok: html !== null });
			return html;
		}
		const attempts: Attempt[] = [];
		let html: string | null = null;
		for (let attempt = 0; attempt <= this.http.retries; attempt++) {
			let wait = this.http.delayMs;
			const previous = attempts.at(-1);
			if (previous) {
				const backoff = this.http.backoff === 'exponential' ? 1000 * 2 ** (attempt - 1) : 1000;
				wait += this.lastRetryAfter ?? backoff;
			}
			const r = await this.world.request(this.day, url, {
				userAgent: this.http.userAgent,
				timeoutMs: this.http.timeoutMs,
				attempt
			});
			this.lastRetryAfter = r.retryAfterMs;
			const ms = wait + r.ms;
			this.ms += ms;
			attempts.push({ status: r.status, error: r.error, ms, wait, synthetic: r.synthetic });
			if (r.error === 'hang') {
				this.hung = true;
				break;
			}
			if (r.status === 200) {
				html = r.html ?? '';
				break;
			}
			if (r.status !== null && !RETRYABLE.has(r.status)) break;
		}
		this.lastRetryAfter = undefined;
		if (this.http.cache) this.cache.set(url, html);
		this.requests.push({ url, attempts, cached: false, ok: html !== null });
		return html;
	}

	private lastRetryAfter: number | undefined;

	detail(): FetchDetail {
		const sent = this.requests.reduce((n, r) => n + r.attempts.length, 0);
		return { requests: this.requests, sent, ms: this.ms };
	}
}

function fetchLog(requests: HttpRequest[]): LogEntry[] {
	const log: LogEntry[] = [];
	for (const r of requests) {
		if (r.ok || r.cached) continue;
		const last = r.attempts.at(-1);
		log.push({
			level: 'error',
			code:
				last?.error === 'hang'
					? 'fetch-hang'
					: last?.error === 'timeout'
						? 'fetch-timeout'
						: 'fetch-failed',
			params: { url: r.url, status: last?.status ?? null, attempts: r.attempts.length }
		});
	}
	for (const r of requests) {
		if (r.ok && r.attempts.length > 1) {
			log.push({
				level: 'info',
				code: 'fetch-retried',
				params: { url: r.url, attempts: r.attempts.length }
			});
		}
	}
	return log;
}

/** At most this many titles per API request (the API's limit). */
const API_TITLES = 50;

/**
 * Each title's Wikipedia page id, from the API (one request per 50 titles). The saved API answers
 * `prop=revisions` with content, so that is what is asked for; only `pageid` is used. A title the
 * API does not know is `missing` and gets no id. Without an answer: null, and the log says so once.
 */
async function fetchPageIds(
	fetcher: Fetcher,
	titles: string[],
	log: LogEntry[]
): Promise<Map<string, number> | null> {
	const ids = new Map<string, number>();
	for (let i = 0; i < titles.length && !fetcher.hung; i += API_TITLES) {
		const params = new URLSearchParams({
			action: 'query',
			prop: 'revisions',
			titles: titles.slice(i, i + API_TITLES).join('|'),
			rvprop: 'ids|content',
			rvslots: 'main',
			format: 'json',
			formatversion: '2'
		});
		const text = await fetcher.get(`${API_URL}?${params}`);
		const answer = text === null ? null : (JSON.parse(text) as ApiAnswer);
		if (!answer?.query) {
			log.push({ level: 'error', code: 'no-page-ids' });
			return null;
		}
		for (const page of answer.query.pages) {
			if (typeof page.pageid === 'number') ids.set(page.title, page.pageid);
		}
	}
	return ids;
}

interface ApiAnswer {
	query?: { pages: { title: string; pageid?: number }[] };
}

// ---------------------------------------------------------------------------------------------
// load
// ---------------------------------------------------------------------------------------------

async function runLoad(
	tables: Tables,
	config: LoadConfig,
	ctx: RunContext,
	day: string
): Promise<{ detail: LoadDetail; log: LogEntry[] }> {
	const shown = planLoad(tables, config, ctx.dialect, day);
	const run = ctx.dialect === 'mysql' ? planLoad(tables, config, 'postgres', day) : shown;
	const dropAfter = ctx.world.dbDropAfter(day);
	const statements: LoadDetail['statements'] = [];
	const log: LogEntry[] = [];
	const control = (sql: string) => ({
		table: null,
		team: null,
		sql,
		ran: true,
		ok: true,
		rowsAffected: null
	});

	if (config.transaction) {
		const begin = await ctx.db.exec('BEGIN');
		statements.push({ ...control('BEGIN;'), ok: begin.ok });
	}
	let failed = false;
	// The connection drop counts rows sent: a statement of n rows counts as n statements of one.
	let sent = 0;
	for (let i = 0; i < shown.length; i++) {
		const { table, team, teams, sql } = shown[i];
		const rows = teams?.length ?? 1;
		if (failed) {
			statements.push({ table, team, teams, sql, ran: false, ok: false, rowsAffected: null });
			continue;
		}
		if (dropAfter !== null && sent + rows > dropAfter) {
			failed = true;
			statements.push({
				table,
				team,
				teams,
				sql,
				ran: false,
				ok: false,
				rowsAffected: null,
				error: 'connection lost',
				synthetic: true
			});
			log.push({ level: 'error', code: 'db-dropped', params: { after: i } });
			continue;
		}
		const outcome = await ctx.db.exec(run[i].sql);
		sent += rows;
		if (outcome.ok) {
			const rowsAffected = outcome.results.at(-1)?.rowsAffected ?? null;
			statements.push({ table, team, teams, sql, ran: true, ok: true, rowsAffected });
			const insert = table !== 'personnel' && sql.startsWith('INSERT');
			if (insert && rowsAffected !== null && rowsAffected < rows) {
				log.push(
					teams
						? {
								level: 'warn',
								code: 'rows-not-inserted',
								params: { table, n: rows - rowsAffected, of: rows }
							}
						: { level: 'warn', code: 'no-row-inserted', params: { table, team } }
				);
			}
		} else {
			failed = true;
			statements.push({
				table,
				team,
				teams,
				sql,
				ran: true,
				ok: false,
				rowsAffected: null,
				error: outcome.error
			});
			log.push({
				level: 'error',
				code: 'statement-failed',
				params: { table, team, error: outcome.error }
			});
		}
	}

	let committed = !failed;
	let rolledBack = false;
	if (config.transaction) {
		const end = failed ? 'ROLLBACK' : 'COMMIT';
		const outcome = await ctx.db.exec(end);
		statements.push({
			...control(`${end};`),
			ok: outcome.ok,
			error: outcome.ok ? undefined : outcome.error
		});
		rolledBack = failed;
		committed = !failed && outcome.ok;
		if (failed) log.push({ level: 'info', code: 'rolled-back' });
	} else if (failed) {
		log.push({
			level: 'warn',
			code: 'partial-load',
			params: { done: statements.filter((s) => s.ran && s.ok).length }
		});
	}
	return { detail: { statements, committed, rolledBack }, log };
}

export async function tableCounts(db: Db): Promise<Counts> {
	const sql = `SELECT ${tableNames.map((t) => `(SELECT COUNT(*) FROM ${t}) AS ${t}`).join(', ')}`;
	const outcome = await db.exec(sql);
	if (!outcome.ok) throw new Error(outcome.error);
	const row = outcome.results[0].rows[0];
	return Object.fromEntries(tableNames.map((t, i) => [t, Number(row[i])])) as Counts;
}

// ---------------------------------------------------------------------------------------------
// the run
// ---------------------------------------------------------------------------------------------

const worst = (log: LogEntry[], fallback: StageStatus = 'ok'): StageStatus =>
	log.some((l) => l.level === 'error')
		? 'error'
		: log.some((l) => l.level === 'warn')
			? 'warn'
			: fallback;

export async function runPipeline(
	config: PipelineConfig,
	day: string,
	ctx: RunContext
): Promise<Trace> {
	const stages: StageRecord[] = [];
	const trace: Trace = { day, dialect: ctx.dialect, stages };
	const skipRest = (from: number) => {
		for (const id of (
			['fetch', 'extract', 'transform', 'validate', 'load', 'report'] as const
		).slice(from)) {
			stages.push({ id, status: 'skipped', log: [], detail: null } as StageRecord);
		}
	};

	// fetch + extract (interleaved: the team list comes from the parsed teams table)
	const fetcher = new Fetcher(ctx.world, day, config.http);
	const docs = new Map<string, Document>();
	const parse = (html: string) => {
		let doc = docs.get(html);
		if (!doc) {
			doc = ctx.parse(html);
			docs.set(html, doc);
		}
		return doc;
	};
	const extractLog: LogEntry[] = [];
	const nflHtml = await fetcher.get(NFL_URL);
	const extract: ExtractDetail = { tableFound: false, teamsTable: [], teams: [] };
	if (nflHtml !== null) {
		const result = extractTeamsTable(parse(nflHtml), config.extract);
		extract.tableFound = result.table !== null;
		extract.teamsTable = result.rows;
		extractLog.push(...result.log);
	} else {
		extractLog.push({ level: 'error', code: 'no-page', params: { url: NFL_URL } });
	}

	const names = [
		...new Set(extract.teamsTable.map((r) => r.team_name).filter((n): n is string => !!n?.trim()))
	];
	const pageIds =
		config.load.keyBy === 'pageid' && names.length
			? await fetchPageIds(fetcher, names, extractLog)
			: null;
	for (const team_name of names) {
		if (fetcher.hung) break;
		const url = teamUrl(team_name);
		// Without the cache, each of the notebook's three functions downloads the page itself.
		const parts = config.http.cache ? 1 : 3;
		const results = [];
		for (let k = 0; k < parts && !fetcher.hung; k++) {
			const html = await fetcher.get(url);
			results.push({
				html,
				page: extractTeamPage(html === null ? null : parse(html), team_name, day, config.extract)
			});
		}
		if (fetcher.hung) break;
		const [a, b = a, c = a] = results;
		const team: TeamExtract = {
			team_name,
			url,
			fetched: results.every((r) => r.html !== null),
			infobox: a.page.infobox,
			static: a.page.static,
			personnel: b.page.personnel,
			championships: c.page.championships,
			unknownLabels: a.page.unknownLabels
		};
		if (config.load.keyBy === 'pageid') {
			team.static.page_id = pageIds?.get(team_name) ?? null;
			if (team.static.page_id === null && pageIds) {
				extractLog.push({ level: 'warn', code: 'no-page-id', params: { team: team_name } });
			}
		}
		extract.teams.push(team);
		extractLog.push(...a.page.log);
	}
	if (extract.tableFound && extract.teamsTable.length === 0) {
		extractLog.push({ level: 'error', code: 'no-rows' });
	}

	const fetchDetail = fetcher.detail();
	const fetchLogEntries = fetchLog(fetchDetail.requests);
	stages.push({
		id: 'fetch',
		status:
			fetcher.hung || nflHtml === null
				? 'error'
				: fetchLogEntries.some((l) => l.level === 'error')
					? 'warn'
					: 'ok',
		log: fetchLogEntries,
		detail: fetchDetail
	});
	if (fetcher.hung) {
		skipRest(1);
		return trace;
	}
	stages.push({ id: 'extract', status: worst(extractLog), log: extractLog, detail: extract });

	// transform
	const shaped = transform(extract, config.transform);
	stages.push({ id: 'transform', status: 'ok', log: [], detail: shaped });

	// validate
	let tables = shaped.tables;
	let stopped = false;
	if (config.validate.enabled) {
		const result = validate(tables, day, config.validate);
		tables = result.tables;
		stopped = result.stopped;
		const log: LogEntry[] = result.violations.map((v) => ({
			level: v.action === 'stop' ? 'error' : 'warn',
			code: `rule-${v.rule}`,
			params: { table: v.table, team: v.team, column: v.column, value: v.value, action: v.action }
		}));
		stages.push({ id: 'validate', status: stopped ? 'error' : worst(log), log, detail: result });
	} else {
		stages.push({ id: 'validate', status: 'skipped', log: [], detail: null });
	}

	// load
	const before = await tableCounts(ctx.db);
	if (!config.load.enabled) {
		stages.push({
			id: 'load',
			status: 'skipped',
			log: [{ level: 'info', code: 'load-off' }],
			detail: null
		});
	} else if (stopped) {
		stages.push({
			id: 'load',
			status: 'skipped',
			log: [{ level: 'error', code: 'stopped-by-validation' }],
			detail: null
		});
	} else if (tables.teams.length === 0) {
		stages.push({
			id: 'load',
			status: 'skipped',
			log: [{ level: 'warn', code: 'nothing-to-load' }],
			detail: null
		});
	} else {
		const { detail, log } = await runLoad(tables, config.load, ctx, day);
		stages.push({ id: 'load', status: worst(log), log, detail });
	}

	// report
	const after = await tableCounts(ctx.db);
	stages.push({ id: 'report', status: 'ok', log: [], detail: { before, after } });
	return trace;
}

// ---------------------------------------------------------------------------------------------
// timeline
// ---------------------------------------------------------------------------------------------

export interface TableState {
	columns: string[];
	rows: Cell[][];
}

export interface DayResult {
	trace: Trace;
	/** Every target table after the day's run. */
	tables: Record<TableName, TableState>;
}

const ORDER: Record<TableName, string> = {
	teams: 'team_id',
	conferences: 'team_id',
	personnel: 'personnel_id',
	championships: 'team_id'
};

export async function readTables(db: Db): Promise<Record<TableName, TableState>> {
	const out = {} as Record<TableName, TableState>;
	for (const table of tableNames) {
		const outcome = await db.exec(`SELECT * FROM ${table} ORDER BY ${ORDER[table]}`);
		if (!outcome.ok) throw new Error(outcome.error);
		const r = outcome.results[0];
		out[table] = { columns: r.columns.map((c) => c.name), rows: r.rows };
	}
	return out;
}

/** Runs the pipeline day after day on one database, from the empty schema. */
export async function runTimeline(
	config: PipelineConfig,
	days: string[],
	ctx: RunContext
): Promise<DayResult[]> {
	await ctx.db.reset(schemaOptions(config));
	const results: DayResult[] = [];
	for (const day of days) {
		const trace = await runPipeline(config, day, ctx);
		results.push({ trace, tables: await readTables(ctx.db) });
	}
	return results;
}
