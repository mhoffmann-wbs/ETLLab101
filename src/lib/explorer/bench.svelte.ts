// A/B compare and the scoreboard: they run whole pipelines over all days on the `bench` database,
// one run at a time, so the canvas and its `explorer` tables are never touched. Browser code: call
// the methods from event handlers only.

import { browserContext } from '#lib/etl/browser.ts';
import { schemaOptions } from '#lib/etl/config.ts';
import { readTables, runPipeline, type DayResult } from '#lib/etl/pipeline.ts';
import type { WorldEvent } from '#lib/etl/sources/world.ts';
import type { PipelineConfig } from '#lib/etl/types.ts';
import type { Dialect } from '#lib/sql/types.ts';
import { diff, score, view, type Diff, type ScoreRow } from './compare.ts';
import { DAYS, SETUPS, type Setup } from './presets.ts';
import type { ExplorerSession } from './session.svelte.ts';

let queue: Promise<unknown> = Promise.resolve();

/** Runs a pipeline over every day from the empty schema on the bench database. */
export function runOnBench(
	config: PipelineConfig,
	events: WorldEvent[],
	dialect: Dialect,
	onDay: (day: string) => void = () => {}
): Promise<DayResult[]> {
	const run = queue.then(async () => {
		const ctx = await browserContext(dialect, events, 'bench');
		await ctx.db.reset(schemaOptions(config));
		const results: DayResult[] = [];
		for (const day of DAYS) {
			onDay(day);
			const trace = await runPipeline(config, day, ctx);
			results.push({ trace, tables: await readTables(ctx.db) });
		}
		return results;
	});
	queue = run.catch(() => {});
	return run;
}

const key = (config: PipelineConfig, events: WorldEvent[], dialect: Dialect) =>
	JSON.stringify([config, events, dialect]);

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export class CompareState {
	/** A setup id, or 'swapped' for the pipeline that was A before a swap. */
	bId = $state('reference');
	bConfig = $state.raw<PipelineConfig>(SETUPS[0].config);
	results = $state.raw<{ a: DayResult[]; b: DayResult[]; key: string } | null>(null);
	/** The day whose differences are listed (an index into DAYS). */
	day = $state(DAYS.length - 1);
	busy = $state(false);
	progress = $state<{ side: 'A' | 'B'; day: string } | null>(null);
	error = $state<string | null>(null);

	constructor(private session: ExplorerSession) {}

	private get key() {
		return (
			key(this.session.config, this.session.events, this.session.dialectInUse) +
			key(this.bConfig, [], this.session.dialectInUse)
		);
	}

	get stale(): boolean {
		return this.results !== null && this.results.key !== this.key;
	}

	pickB(id: string) {
		const setup = SETUPS.find((s) => s.id === id);
		if (!setup) return;
		this.bId = id;
		this.bConfig = setup.config;
	}

	swap() {
		const a = $state.snapshot(this.session.config) as PipelineConfig;
		this.session.useConfig(this.bConfig);
		this.bConfig = a;
		this.bId = 'swapped';
	}

	async run() {
		if (this.busy) return;
		this.busy = true;
		this.error = null;
		const key = this.key;
		const dialect = this.session.dialectInUse;
		const events = this.session.events;
		try {
			const a = await runOnBench(
				$state.snapshot(this.session.config) as PipelineConfig,
				events,
				dialect,
				(day) => {
					this.progress = { side: 'A', day };
				}
			);
			const b = await runOnBench(this.bConfig, events, dialect, (day) => {
				this.progress = { side: 'B', day };
			});
			this.results = { a, b, key };
		} catch (e) {
			this.error = message(e);
		} finally {
			this.busy = false;
			this.progress = null;
		}
	}

	/** What differs between A's and B's tables after each day. */
	get diffs(): Diff[] {
		const r = this.results;
		return r ? r.a.map((a, i) => diff(view(a.tables), view(r.b[i].tables))) : [];
	}
}

export class ScoreboardState {
	rows = $state.raw<ScoreRow[] | null>(null);
	/** The pipeline on the canvas when it is none of the setups (scored as its own row). */
	private yoursKey = $state<string | null>(null);
	busy = $state(false);
	progress = $state<{ name: string; i: number; n: number } | null>(null);
	error = $state<string | null>(null);

	constructor(private session: ExplorerSession) {}

	/** The canvas pipeline, unless it is exactly one of the setups. */
	get yours(): Setup | null {
		const config = JSON.stringify(this.session.config);
		if (SETUPS.some((s) => JSON.stringify(s.config) === config)) return null;
		return {
			id: 'yours',
			title: { en: '', de: '' },
			config: $state.snapshot(this.session.config) as PipelineConfig,
			events: this.session.events
		};
	}

	get stale(): boolean {
		const yours = this.yours;
		const now = yours ? key(yours.config, yours.events, this.session.dialectInUse) : null;
		return this.rows !== null && now !== this.yoursKey;
	}

	async run(names: (setup: Setup) => string) {
		if (this.busy) return;
		this.busy = true;
		this.error = null;
		const dialect = this.session.dialectInUse;
		const yours = this.yours;
		const setups = yours ? [...SETUPS, yours] : SETUPS;
		try {
			const runs: DayResult[][] = [];
			for (const [i, setup] of setups.entries()) {
				this.progress = { name: names(setup), i: i + 1, n: setups.length };
				runs.push(await runOnBench(setup.config, setup.events, dialect));
			}
			const reference = runs[0].map((r) => view(r.tables));
			this.rows = setups.map((setup, i) => score(setup, runs[i], reference));
			this.yoursKey = yours ? key(yours.config, yours.events, dialect) : null;
		} catch (e) {
			this.error = message(e);
		} finally {
			this.busy = false;
			this.progress = null;
		}
	}
}
