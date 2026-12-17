// The step player's captions on real runs: they name what the trace shows, in both languages.
import { afterAll, describe, expect, it } from 'vitest';
import { cloneConfig } from '#lib/etl/config.ts';
import { runTimeline, type DayResult } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import type { PipelineConfig } from '#lib/etl/types.ts';
import { caption, nodeAtStep, playerSteps } from './captions.ts';
import { DAYS, DROP_AFTER, getPreset } from './presets.ts';
import { text } from './text.ts';

it('stops once per piece on the canvas, and the inspector follows', () => {
	const config = cloneConfig(getPreset('today')!.config);
	expect(playerSteps(config)).toEqual([1, 2, 3, 4, 5, 6, 7]);
	expect(playerSteps(config).map(nodeAtStep)).toEqual([
		'source',
		'fetch',
		'extract',
		'transform',
		'validate',
		'load',
		'teams'
	]);
	config.validate.enabled = false;
	expect(playerSteps(config).map(nodeAtStep)).not.toContain('validate');
	config.load.enabled = false;
	expect(playerSteps(config).map(nodeAtStep)).toEqual([
		'source',
		'fetch',
		'extract',
		'transform',
		'teams'
	]);
});

describe('captions on sqlite', () => {
	const ready = nodeContext('sqlite');
	afterAll(async () => (await ready).close());

	async function runs(id: string, change: (c: PipelineConfig) => void = () => {}) {
		const preset = getPreset(id)!;
		const config = cloneConfig(preset.config);
		change(config);
		if (preset.events.length === 0) return runTimeline(config, [...DAYS], await ready);
		const ctx = await nodeContext('sqlite', preset.events);
		try {
			return await runTimeline(config, [...DAYS], ctx);
		} finally {
			await ctx.close();
		}
	}

	/** Every step's caption of one day, in both languages. */
	function captions(results: DayResult[], day: number, config: PipelineConfig) {
		return Object.fromEntries(
			(['en', 'de'] as const).map((lang) => [
				lang,
				playerSteps(config).map((s) =>
					caption(s, results[day], results[day - 1] ?? null, day + 1, text[lang], lang)
				)
			])
		);
	}

	it('the 403 wall: Fetch names the status, and nothing else is asked for', async () => {
		const config = getPreset('wall-403')!.config;
		const c = captions(await runs('wall-403'), 0, config);
		expect(c.en[0].text).toContain('Day 1, 2019-09-01');
		expect(c.en[1]).toMatchObject({ title: 'Fetch', focus: 'fetch' });
		expect(c.en[1].text).toContain('answered 403');
		expect(c.de[1].text).toContain('mit 403 beantwortet');
		expect(c.en.at(-1)!.text).toContain('teams 0 (±0)');
	}, 60_000);

	it('62001: Validate counts the 10 range hits and says the rows are loaded anyway', async () => {
		const config = getPreset('glued-62001')!.config;
		const c = captions(await runs('glued-62001'), 4, config);
		const validate = c.en.find((x) => x.focus === 'validate')!;
		expect(validate.text).toContain('Rule hits (10): Championships between 0 and 50 (10×)');
		expect(validate.text).toContain('only warn');
	}, 60_000);

	it('partial failure: Load says where the connection dropped and that what ran stays', async () => {
		const c = captions(await runs('partial-failure'), 4, getPreset('partial-failure')!.config);
		const load = c.en.find((x) => x.focus === 'load')!.text;
		expect(load).toBe(
			`124 SQL statements run. The connection drops after ${DROP_AFTER} statements. Without a transaction, what ran so far stays written: a partial load.`
		);
		const tx = await runs('partial-failure', (x) => (x.load.transaction = true));
		const rolled = captions(tx, 4, getPreset('partial-failure')!.config);
		expect(rolled.en.find((x) => x.focus === 'load')!.text).toContain('rolls everything back');
	}, 60_000);

	it('run it twice: Load names the failing statement and its team on the second day', async () => {
		const config = getPreset('run-twice')!.config;
		const results = await runs('run-twice');
		expect(captions(results, 0, config).en.find((x) => x.focus === 'load')!.text).toContain(
			'committed'
		);
		const load = captions(results, 1, config).en.find((x) => x.focus === 'load')!.text;
		expect(load).toMatch(/Statement \d+ fails \(Buffalo Bills\): .*UNIQUE/);
		expect(load).toContain('rolls everything back');
	}, 60_000);
});
