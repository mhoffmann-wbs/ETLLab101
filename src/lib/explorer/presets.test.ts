// The stories the presets tell (their `notice` and `tryThis`), run day after day on both engines.
import { afterAll, describe, expect, it } from 'vitest';
import { cloneConfig } from '#lib/etl/config.ts';
import { runTimeline, type DayResult } from '#lib/etl/pipeline.ts';
import { nodeContext, snapshotIndex } from '#lib/etl/testing.ts';
import type { PipelineConfig, StageId, TableName } from '#lib/etl/types.ts';
import { stageOf } from './summary.ts';
import { DAYS, getPreset, PRESETS } from './presets.ts';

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
});
