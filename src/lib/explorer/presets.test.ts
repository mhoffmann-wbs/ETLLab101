// The stories the presets tell (their `notice` and `tryThis`), run day after day on both engines.
import { afterAll, describe, expect, it } from 'vitest';
import { cloneConfig, schemaOptions } from '#lib/etl/config.ts';
import { runTimeline, type DayResult } from '#lib/etl/pipeline.ts';
import { nodeContext, snapshotIndex } from '#lib/etl/testing.ts';
import type { PipelineConfig, StageId, TableName } from '#lib/etl/types.ts';
import { stageOf } from './summary.ts';
import { tableChanges } from './changes.ts';
import { DAYS, DROP_AFTER, getPreset, PRESETS, REFERENCE, SETUPS } from './presets.ts';

const counts = (r: DayResult) =>
	Object.fromEntries(Object.entries(r.tables).map(([t, s]) => [t, s.rows.length]));
const stage = (r: DayResult, id: StageId) => r.trace.stages.find((s) => s.id === id)!;
const codes = (r: DayResult, id: StageId) => stage(r, id).log.map((l) => l.code);
const empty = { teams: 0, conferences: 0, personnel: 0, championships: 0 };

function column(r: DayResult, table: TableName, name: string) {
	const t = r.tables[table];
	const i = t.columns.indexOf(name);
	return t.rows.map((row) => row[i]);
}

it('the reference is a preset of its own and the first setup, listed once', () => {
	expect(getPreset('reference')!.config).toEqual(REFERENCE);
	expect(SETUPS[0].id).toBe('reference');
	expect(SETUPS.map((s) => s.id).sort()).toEqual(PRESETS.map((p) => p.id).sort());
});

it('every preset runs on the notebook’s schema (no extra columns)', () => {
	for (const p of PRESETS) expect(schemaOptions(p.config), p.id).toEqual({});
});

it('the days are the snapshot days, and every preset is complete', () => {
	expect([...DAYS]).toEqual(snapshotIndex.days.map((d) => d.day));
	expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
	for (const p of PRESETS) {
		for (const lang of ['en', 'de'] as const) {
			expect(p.title[lang] && p.notice[lang] && p.tryThis[lang]).toBeTruthy();
		}
	}
});

describe.each(['postgres', 'sqlite'] as const)('presets on %s', (dialect) => {
	const ready = nodeContext(dialect);
	afterAll(async () => (await ready).close());

	async function timeline(config: PipelineConfig) {
		return runTimeline(config, [...DAYS], await ready);
	}

	/** The preset's own World (its events), on a fresh engine of this dialect. */
	async function timelineIn(id: string, change: (c: PipelineConfig) => void = () => {}) {
		const preset = getPreset(id)!;
		const config = cloneConfig(preset.config);
		change(config);
		const ctx = await nodeContext(dialect, preset.events);
		try {
			return await runTimeline(config, [...DAYS], ctx);
		} finally {
			await ctx.close();
		}
	}

	/** One team's value in a table on that day (the first row, in id order). */
	function teamValues(r: DayResult, table: TableName, team: string, name: string) {
		const id = column(r, 'teams', 'team_id')[column(r, 'teams', 'team_name').indexOf(team)];
		const ids = column(r, table, 'team_id');
		return column(r, table, name).filter((_, i) => ids[i] === id);
	}

	it('today: only 2026 loads; before, Extract stops at "table not found" and nothing crashes', async () => {
		const runs = await timeline(getPreset('today')!.config);
		for (const r of runs.slice(0, 4)) {
			expect(stage(r, 'extract').status).toBe('error');
			expect(codes(r, 'extract')).toEqual(['table-not-found']);
			expect(codes(r, 'load')).toEqual(['nothing-to-load']);
			expect(counts(r)).toEqual(empty);
		}
		expect(counts(runs[4]).teams).toBe(32);
	}, 60_000);

	it('today, tried: by header names every day loads rows, and Validate warns on the earlier days', async () => {
		const config = cloneConfig(getPreset('today')!.config);
		config.extract.tableFinder = 'headers';
		const runs = await timeline(config);
		for (const r of runs) expect(stage(r, 'load').status).toBe('ok');
		expect(runs.map((r) => stage(r, 'validate').status)).toEqual([
			'warn',
			'warn',
			'warn',
			'warn',
			'ok'
		]);
		expect(counts(runs[0]).teams).toBeGreaterThan(0);
	}, 60_000);

	it('the 403 wall: one request a day, retries or not, and empty tables', async () => {
		const preset = getPreset('wall-403')!;
		for (const retries of [preset.config.http.retries, 5]) {
			const config = cloneConfig(preset.config);
			config.http.retries = retries;
			for (const r of await timeline(config)) {
				const fetch = stageOf(r, 'fetch')!;
				expect(fetch.status).toBe('error');
				expect(fetch.detail && fetch.detail.sent).toBe(1);
				expect(fetch.detail?.requests[0].attempts[0].status).toBe(403);
				expect(counts(r)).toEqual(empty);
			}
		}
	}, 60_000);

	it('the 403 wall, tried: with a User-Agent the last day loads 32 teams', async () => {
		const config = cloneConfig(getPreset('wall-403')!.config);
		config.http.userAgent = true;
		expect(counts((await timeline(config))[4]).teams).toBe(32);
	}, 60_000);

	it('62001: 10 range warnings on 2026-12-01, loaded anyway; quarantine keeps them out (22 rows)', async () => {
		const preset = getPreset('glued-62001')!;
		const last = (await timeline(preset.config))[4];
		const validate = stage(last, 'validate');
		expect(validate.log).toHaveLength(10);
		expect(new Set(codes(last, 'validate'))).toEqual(new Set(['rule-championship_range']));
		expect(stage(last, 'load').status).toBe('ok');
		expect(counts(last).championships).toBe(32);
		expect(column(last, 'championships', 'league_championships')).toContain(62001);

		const config = cloneConfig(preset.config);
		config.validate.rules.championship_range = 'quarantine';
		const quarantined = (await timeline(config))[4];
		expect(counts(quarantined).championships).toBe(22);
		expect(column(quarantined, 'championships', 'league_championships')).not.toContain(62001);

		config.extract.textMode = 'spaced';
		const fixed = (await timeline(config))[4];
		expect(stage(fixed, 'validate').log).toHaveLength(0);
		expect(counts(fixed).championships).toBe(32);
	}, 60_000);

	it('markup drift: no infobox on 2019 and 2020, NULLs loaded with 32 coach warnings; by text fixes it', async () => {
		const runs = await timeline(getPreset('markup-drift')!.config);
		for (const r of runs.map((r) => r).slice(0, 2)) {
			expect(codes(r, 'extract').filter((c) => c === 'infobox-not-found')).toHaveLength(32);
			expect(counts(r).teams).toBe(32);
			expect(counts(r).championships).toBe(0);
			expect(codes(r, 'validate').filter((c) => c === 'rule-has_head_coach')).toHaveLength(32);
			expect(stage(r, 'load').status).toBe('ok');
			for (const name of ['stadium'])
				expect(column(r, 'teams', name).every((v) => v === null)).toBe(true);
			for (const name of ['owner', 'head_coach']) {
				expect(column(r, 'personnel', name).every((v) => v === null)).toBe(true);
			}
		}
		expect(codes(runs[2], 'extract')).not.toContain('infobox-not-found');

		const config = cloneConfig(getPreset('markup-drift')!.config);
		config.extract.infoboxFinder = 'text';
		const fixed = await timeline(config);
		for (const r of fixed) expect(codes(r, 'extract')).not.toContain('infobox-not-found');
		expect(column(fixed[0], 'personnel', 'head_coach').filter((v) => v === null)).toHaveLength(0);
		expect(counts(fixed[0]).championships).toBeGreaterThan(0);
	}, 60_000);

	it('label drift: colors and owner NULL until 2024 without a warning; 32 new personnel rows on 2026', async () => {
		const runs = await timeline(getPreset('label-drift')!.config);
		for (const r of runs.slice(0, 4)) {
			expect(column(r, 'teams', 'colors').every((v) => v === null)).toBe(true);
			expect(column(r, 'personnel', 'owner').every((v) => v === null)).toBe(true);
			const ruleCodes = codes(r, 'validate');
			expect(ruleCodes.some((c) => /owner|colors/.test(c))).toBe(false);
			expect(stage(r, 'extract').status).toBe('ok');
			const teams = stage(r, 'extract').detail as { teams: { unknownLabels: string[] }[] };
			const unknown = new Set(teams.teams.flatMap((t) => t.unknownLabels));
			expect(unknown.has('Team colors') && unknown.has('Owner(s)')).toBe(true);
		}
		expect(column(runs[4], 'teams', 'colors').some((v) => v === null)).toBe(false);
		expect(counts(runs[4]).personnel - counts(runs[3]).personnel).toBe(32);

		const config = cloneConfig(getPreset('label-drift')!.config);
		config.extract.labels = structuredClone(getPreset('rename')!.config.extract.labels);
		const fixed = await timeline(config);
		expect(column(fixed[0], 'teams', 'colors').some((v) => v === null)).toBe(false);
		expect(column(fixed[0], 'personnel', 'owner').some((v) => v === null)).toBe(false);
	}, 60_000);

	it('the silent zero: 0 league titles for all 32 teams until 2024, no warning; NULL → quarantined; "(6)" fixes', async () => {
		const runs = await timeline(getPreset('silent-zero')!.config);
		for (const r of runs.slice(0, 4)) {
			const league = column(r, 'championships', 'league_championships');
			expect(league).toHaveLength(32);
			expect(league.every((v) => v === 0)).toBe(true);
			expect(codes(r, 'validate')).not.toContain('rule-championship_range');
		}
		expect(
			teamValues(runs[4], 'championships', 'New England Patriots', 'league_championships')
		).toEqual([6]);

		const nulls = await timeline(
			(() => {
				const c = cloneConfig(getPreset('silent-zero')!.config);
				c.extract.missingAsZero = false;
				return c;
			})()
		);
		for (const r of nulls.slice(0, 4)) {
			expect(codes(r, 'validate')).toContain('rule-championship_range');
			expect(counts(r).championships).toBe(0);
		}
		expect(counts(nulls[4]).championships).toBeGreaterThan(0);

		const config = cloneConfig(getPreset('silent-zero')!.config);
		config.extract.championshipPattern = 'colon-or-parens';
		const fixed = await timeline(config);
		expect(
			teamValues(fixed[0], 'championships', 'New England Patriots', 'league_championships')
		).toEqual([6]);
	}, 60_000);

	it('the rename: keyed by name, teams grows 32 → 34 → 35 and keeps the three old names; by franchise or page id 32', async () => {
		const runs = await timeline(getPreset('rename')!.config);
		expect(runs.map((r) => counts(r).teams)).toEqual([32, 34, 35, 35, 35]);
		const names = column(runs[4], 'teams', 'team_name');
		for (const old of ['Oakland Raiders', 'Washington Redskins', 'Washington Football Team']) {
			expect(names).toContain(old);
		}

		const config = cloneConfig(getPreset('rename')!.config);
		config.load.keyBy = 'franchise';
		const franchise = await timeline(config);
		expect(franchise.map((r) => counts(r).teams)).toEqual([32, 32, 32, 32, 32]);
		expect(franchise.map((r) => stageOf(r, 'fetch')!.detail!.sent)).toEqual([33, 33, 33, 33, 33]);

		const byPage = await timelineIn('rename', (c) => (c.load.keyBy = 'pageid'));
		expect(byPage.map((r) => counts(r).teams)).toEqual([32, 32, 32, 32, 32]);
		expect(byPage.map((r) => stageOf(r, 'fetch')!.detail!.sent)).toEqual([34, 34, 34, 34, 34]);
		expect(column(byPage[4], 'teams', 'team_name')).toEqual(
			column(franchise[4], 'teams', 'team_name')
		);
	}, 60_000);

	it('coach carousel: latest keeps 32 rows and only Vrabel; changes 121 with three Patriots coaches; append 160', async () => {
		const coaches = (r: DayResult) =>
			teamValues(r, 'personnel', 'New England Patriots', 'head_coach');
		const runs = await timeline(getPreset('coach-carousel')!.config);
		for (const r of runs) expect(counts(r).personnel).toBe(32);
		expect(coaches(runs[4])).toEqual(['Mike Vrabel']);
		expect(coaches(runs[2])).toEqual(['Bill Belichick']);
		expect(coaches(runs[3])).toEqual(['Jerod Mayo']);

		const config = cloneConfig(getPreset('coach-carousel')!.config);
		config.load.personnel = 'changes';
		const changes = (await timeline(config))[4];
		expect(counts(changes).personnel).toBe(121);
		expect(coaches(changes)).toEqual(['Bill Belichick', 'Jerod Mayo', 'Mike Vrabel']);
		config.load.personnel = 'append';
		expect(counts((await timeline(config))[4]).personnel).toBe(160);
	}, 60_000);

	it('run it twice: append fails and rolls back from day 2, frozen at 2019; upsert loads; replace renumbers', async () => {
		const runs = await timeline(getPreset('run-twice')!.config);
		expect(stage(runs[0], 'load').status).toBe('ok');
		for (const r of runs.slice(1)) {
			expect(stage(r, 'load').status).toBe('error');
			expect(codes(r, 'load')).toEqual(['statement-failed', 'rolled-back']);
			expect(r.tables).toEqual(runs[0].tables);
		}
		expect(teamValues(runs[4], 'personnel', 'New England Patriots', 'head_coach')).toEqual([
			'Bill Belichick'
		]);

		const config = cloneConfig(getPreset('run-twice')!.config);
		config.load.strategy = 'upsert';
		for (const r of await timeline(config)) expect(stage(r, 'load').status).toBe('ok');
		config.load.strategy = 'replace';
		const ids = column((await timeline(config))[4], 'teams', 'team_id').map(Number);
		expect([Math.min(...ids), Math.max(...ids)]).toEqual([129, 160]);
	}, 60_000);

	it('partial failure: the drop after 82 of 130 leaves 2026 teams, AFC-only personnel, 2024 championships', async () => {
		const runs = await timelineIn('partial-failure');
		const [day2024, last] = [runs[3], runs[4]];
		const load = stageOf(last, 'load')!;
		expect(load.detail!.statements.filter((s) => s.table)).toHaveLength(130);
		expect(load.detail!.statements.filter((s) => s.ran && s.ok)).toHaveLength(DROP_AFTER);
		expect(codes(last, 'load')).toEqual(['db-dropped', 'partial-load']);
		const ran = load.detail!.statements.filter((s) => s.ran);
		const personnelTeams = ran.filter((s) => s.table === 'personnel').map((s) => s.team!);
		expect(personnelTeams).toHaveLength(16);
		const conference = (team: string) => teamValues(last, 'conferences', team, 'conference')[0];
		expect(personnelTeams.every((t) => conference(t) === 'AFC')).toBe(true);
		expect(ran.some((s) => s.table === 'championships')).toBe(false);
		expect(last.tables.championships).toEqual(day2024.tables.championships);
		expect(column(last, 'teams', 'city').every((v) => v !== null)).toBe(true);
		expect(teamValues(last, 'personnel', 'New England Patriots', 'head_coach').at(-1)).toBe(
			'Mike Vrabel'
		);

		const tx = await timelineIn('partial-failure', (c) => (c.load.transaction = true));
		expect(codes(tx[4], 'load')).toEqual(['db-dropped', 'rolled-back']);
		expect(tx[4].tables).toEqual(tx[3].tables);
		expect(column(tx[4], 'teams', 'city').every((v) => v === null)).toBe(true);
	}, 60_000);

	const NEW_ = ['New England Patriots', 'New York Jets', 'New York Giants', 'New Orleans Saints'];

	it('too many requests: no retry, so four 429s become NULLs over 2024; championships keeps its numbers', async () => {
		const runs = await timelineIn('busy-429');
		const [day2024, last] = [runs[3], runs[4]];
		for (const r of runs.slice(0, 4)) expect(stage(r, 'fetch').status).toBe('ok');
		const fetch = stageOf(last, 'fetch')!;
		expect(fetch.status).toBe('warn');
		expect(fetch.detail!.sent).toBe(33);
		const failed = fetch.detail!.requests.filter((q) => !q.ok);
		expect(failed.map((q) => q.url.split('/').at(-1)!.replaceAll('_', ' ')).sort()).toEqual(
			[...NEW_].sort()
		);
		for (const q of failed) {
			expect(q.attempts).toEqual([expect.objectContaining({ status: 429, synthetic: true })]);
		}
		expect(stage(last, 'validate').status).toBe('warn');
		expect(stage(last, 'load').status).toBe('ok');
		for (const team of NEW_) {
			for (const name of ['colors', 'website']) {
				expect(teamValues(day2024, 'teams', team, name)[0]).not.toBeNull();
				expect(teamValues(last, 'teams', team, name)).toEqual([null]);
			}
			for (const name of ['owner', 'head_coach']) {
				expect(teamValues(last, 'personnel', team, name).at(-1)).toBeNull();
			}
			expect(teamValues(last, 'championships', team, 'league_championships')).toEqual(
				teamValues(day2024, 'championships', team, 'league_championships')
			);
		}
		expect(stageOf(last, 'validate')!.detail!.quarantined).toEqual(
			NEW_.map((team) => ({ table: 'championships', team }))
		);
		expect(column(last, 'teams', 'colors').filter((v) => v === null)).toHaveLength(4);

		const tried = await timelineIn('busy-429', (c) => (c.http.retries = 1));
		const f = stageOf(tried[4], 'fetch')!;
		expect(f.detail!.sent).toBe(37);
		expect(codes(tried[4], 'fetch')).toEqual(Array(4).fill('fetch-retried'));
		expect(stage(tried[4], 'validate').status).toBe('ok');
		expect(column(tried[4], 'teams', 'colors').every((v) => v !== null)).toBe(true);
	}, 60_000);

	it('the hang: no timeout, the run gives up after 22 requests and 10 minutes; 103 personnel rows', async () => {
		const runs = await timelineIn('hang');
		const day = runs[2];
		const fetch = stageOf(day, 'fetch')!;
		expect(fetch.status).toBe('error');
		expect(codes(day, 'fetch')).toEqual(['fetch-hang']);
		expect(fetch.detail!.sent).toBe(22);
		expect(fetch.detail!.requests.at(-1)!.url).toContain('Chicago_Bears');
		expect(fetch.detail!.ms).toBeGreaterThanOrEqual(10 * 60_000);
		for (const id of ['extract', 'transform', 'validate', 'load', 'report'] as const) {
			expect(stage(day, id).status).toBe('skipped');
		}
		expect(day.tables).toEqual(runs[1].tables);
		expect(runs.map((r) => counts(r).personnel)).toEqual([32, 49, 49, 78, 103]);

		const tried = await timelineIn('hang', (c) => (c.http.timeoutMs = 15_000));
		const f = stageOf(tried[2], 'fetch')!;
		expect(codes(tried[2], 'fetch')).toEqual(['fetch-retried']);
		expect(f.detail!.sent).toBe(34);
		const extra = f.detail!.ms - stageOf(runs[1], 'fetch')!.detail!.ms;
		expect(extra / 1000).toBeGreaterThan(15);
		expect(extra / 1000).toBeLessThan(17);
		expect(tried.map((r) => counts(r).personnel)).toEqual([32, 49, 75, 96, 121]);
	}, 60_000);

	it('columns by position: until 2022 the city is read as the team, 404s, 34 teams stop the load', async () => {
		const runs = await timelineIn('columns-by-position');
		for (const r of runs.slice(0, 3)) {
			const fetch = stageOf(r, 'fetch')!;
			const pages = fetch.detail!.requests.slice(1);
			expect(pages.every((q) => !q.ok && q.attempts.length === 1)).toBe(true);
			expect(pages.every((q) => q.attempts[0].status === 404 && !q.attempts[0].synthetic)).toBe(
				true
			);
			expect(stage(r, 'load').status).toBe('skipped');
			expect(counts(r)).toEqual(empty);
		}
		const first = stageOf(runs[0], 'fetch')!.detail!.requests.map((q) => q.url);
		expect(first).toHaveLength(35);
		expect(first).toContain('https://en.wikipedia.org/wiki/Orchard_Park,_New_York');
		const count = stageOf(runs[0], 'validate')!.detail!.violations.find(
			(v) => v.rule === 'team_count'
		);
		expect(count).toMatchObject({ action: 'stop', value: 34 });
		for (const r of runs.slice(3)) expect(counts(r).teams).toBe(32);

		const tried = await timelineIn('columns-by-position', (c) => (c.extract.columnMap = 'headers'));
		for (const r of tried) {
			expect(stageOf(r, 'fetch')!.detail!.sent).toBe(33);
			expect(counts(r).teams).toBe(32);
		}
	}, 60_000);

	it('one INSERT per table: the same tables as row by row in every preset but the partial failure', async () => {
		for (const p of PRESETS.filter((p) => p.id !== 'partial-failure')) {
			const rows = await timelineIn(p.id);
			const bulk = await timelineIn(p.id, (c) => (c.load.rowsPerStatement = 32));
			for (let d = 0; d < DAYS.length; d++) {
				expect(bulk[d].tables, `${p.id} ${DAYS[d]}`).toEqual(rows[d].tables);
				expect(stage(bulk[d], 'load').status, `${p.id} ${DAYS[d]}`).toBe(
					stage(rows[d], 'load').status
				);
			}
		}
	}, 120_000);

	it('partial failure in bulk: the drop cuts the personnel statement, a whole table at a time', async () => {
		const runs = await timelineIn('partial-failure', (c) => (c.load.rowsPerStatement = 32));
		const [day2024, last] = [runs[3], runs[4]];
		const load = stageOf(last, 'load')!.detail!;
		expect(load.statements.map((s) => [s.table, s.ran && s.ok])).toEqual([
			['teams', true],
			['teams', true],
			['teams', true],
			['conferences', true],
			['personnel', false],
			['championships', false]
		]);
		expect(codes(last, 'load')).toEqual(['db-dropped', 'partial-load']);
		expect(column(last, 'teams', 'city').every((v) => v !== null)).toBe(true);
		expect(last.tables.personnel).toEqual(day2024.tables.personnel);
		expect(last.tables.championships).toEqual(day2024.tables.championships);
	}, 60_000);

	it('reference: 32 teams with 33 requests every day; warnings only until 2024; outlined changes', async () => {
		const runs = await timelineIn('reference');
		for (const r of runs) {
			expect(counts(r).teams).toBe(32);
			expect(stageOf(r, 'fetch')!.detail!.sent).toBe(33);
			expect(stage(r, 'load').status).toBe('ok');
			expect(stageOf(r, 'validate')!.detail!.quarantined).toHaveLength(0);
		}
		expect(runs.map((r) => counts(r).personnel)).toEqual([32, 49, 75, 96, 121]);
		for (const r of runs.slice(0, 4)) {
			const rules = stageOf(r, 'validate')!.detail!.violations.map((v) => v.rule);
			expect(new Set(rules)).toEqual(new Set(['has_stadium', 'has_established_year']));
			expect(rules).toHaveLength(64);
		}
		expect(stage(runs[4], 'validate').status).toBe('ok');
		expect(teamValues(runs[4], 'personnel', 'New England Patriots', 'head_coach')).toEqual([
			'Bill Belichick',
			'Jerod Mayo',
			'Mike Vrabel'
		]);

		// 2020-09-15 against 2019-09-01, as the outline on the teams and personnel tables shows it
		const [before, after] = [runs[0].tables, runs[1].tables];
		const teams = tableChanges('teams', after.teams, before.teams);
		const byColumn: Record<string, number> = {};
		for (const row of teams.rows)
			for (const i of row.old.keys()) {
				const name = after.teams.columns[i];
				byColumn[name] = (byColumn[name] ?? 0) + 1;
			}
		expect(byColumn).toEqual({ team_name: 2, colors: 15, mascot: 3 });
		expect([teams.added, teams.removed]).toEqual([0, 0]);
		const name = after.teams.columns.indexOf('team_name');
		expect(
			teams.rows
				.filter((r) => r.old.has(name))
				.map((r) => [r.old.get(name), after.teams.rows[r.index][name]])
		).toEqual([
			['Oakland Raiders', 'Las Vegas Raiders'],
			['Washington Redskins', 'Washington Football Team']
		]);
		const personnel = tableChanges('personnel', after.personnel, before.personnel);
		expect([personnel.cells, personnel.added, personnel.removed]).toEqual([0, 17, 0]);
	}, 60_000);
});
