// The Explorer's state: the pipeline being edited, the days run so far and what the canvas shows.
// Runs go through one queue on the `explorer` database, day after day; any change to the pipeline
// or the dialect starts over. Call the methods from event handlers or effects only (browser code).

import { browserContext } from '#lib/etl/browser.ts';
import { cloneConfig } from '#lib/etl/config.ts';
import { readTables, runPipeline, type DayResult, type RunContext } from '#lib/etl/pipeline.ts';
import type { WorldEvent } from '#lib/etl/sources/world.ts';
import type { PipelineConfig } from '#lib/etl/types.ts';
import type { Dialect } from '#lib/sql/types.ts';
import { LAST_STEP, type NodeId, type ToggleId } from './layout.ts';
import { DAYS, PRESETS, type Preset } from './presets.ts';

/** How long data takes along one edge of the canvas. */
const STEP_MS = 260;

export class ExplorerSession {
	preset = $state<Preset>(PRESETS[0]);
	config = $state<PipelineConfig>(cloneConfig(PRESETS[0].config));
	events = $state.raw<WorldEvent[]>(PRESETS[0].events);
	selected = $state<NodeId>(PRESETS[0].focus);
	/** One result per day run, in day order. */
	results = $state.raw<DayResult[]>([]);
	/** Which run the canvas and inspector show (an index into `results`), -1 before any. */
	shown = $state(-1);
	/** Playback position on the canvas (see layout STEPS); Infinity when nothing moves. */
	step = $state(Infinity);
	busy = $state(false);
	error = $state<string | null>(null);
	/** The last start-over came from a change to the pipeline, not from a button. */
	restarted = $state(false);

	private dialect: Dialect = 'postgres';
	private queue: Promise<unknown> = Promise.resolve();
	private generation = 0;
	private context: { key: string; ctx: Promise<RunContext> } | null = null;
	private skipping = false;
	private wake: (() => void) | null = null;
	/** The database holds rows of an earlier run (so a start-over has to empty it). */
	private dirty = false;

	readonly days = DAYS;

	get result(): DayResult | null {
		return this.results[this.shown] ?? null;
	}
	get previous(): DayResult | null {
		return this.results[this.shown - 1] ?? null;
	}
	get edited(): boolean {
		return JSON.stringify(this.config) !== JSON.stringify(this.preset.config);
	}

	applyPreset(preset: Preset) {
		this.preset = preset;
		this.config = cloneConfig(preset.config);
		this.events = preset.events;
		this.selected = preset.focus;
		this.startOver();
	}

	/**
	 * Called whenever the config or the dialect may have changed (an effect tracks both). Starts
	 * over if runs were made with something else.
	 */
	sync(dialect: Dialect) {
		const changed = this.results.length > 0 || this.busy;
		this.dialect = dialect;
		this.startOver();
		this.restarted = changed;
	}

	toggle(id: ToggleId) {
		this.config[id].enabled = !this.config[id].enabled;
		if (this.config[id].enabled) this.selected = id;
		else if (this.selected === id || (id === 'validate' && this.selected === 'quarantine')) {
			this.selected = 'transform';
		}
	}

	startOver() {
		this.generation++;
		this.results = [];
		this.shown = -1;
		this.step = Infinity;
		this.busy = false;
		this.error = null;
		this.restarted = false;
		this.wake?.();
		if (this.dirty) {
			this.dirty = false;
			this.enqueue(async () => (await this.ctx()).db.reset());
		}
	}

	runNext() {
		if (this.results.length < DAYS.length) this.runUntil(this.results.length);
	}

	runAll() {
		this.runUntil(DAYS.length - 1);
	}

	/** Shows a day that has run, or runs every day up to it. */
	show(index: number) {
		if (index < this.results.length) {
			this.shown = index;
			this.step = Infinity;
		} else this.runUntil(index);
	}

	skip() {
		this.skipping = true;
		this.step = Infinity;
		this.wake?.();
	}

	private runUntil(last: number) {
		if (this.busy) return;
		const gen = this.generation;
		const config = $state.snapshot(this.config);
		this.busy = true;
		this.error = null;
		this.restarted = false;
		this.skipping = false;
		this.enqueue(async () => {
			for (let d = this.results.length; d <= last; d++) {
				if (gen !== this.generation) return;
				const ctx = await this.ctx();
				if (d === 0) await ctx.db.reset();
				this.dirty = true;
				const trace = await runPipeline(config, DAYS[d], ctx);
				const tables = await readTables(ctx.db);
				if (gen !== this.generation) return;
				this.results = [...this.results, { trace, tables }];
				this.shown = d;
				await this.animate(gen);
			}
		})
			.catch((e) => {
				if (gen === this.generation) this.error = e instanceof Error ? e.message : String(e);
			})
			.finally(() => {
				if (gen === this.generation) {
					this.busy = false;
					this.step = Infinity;
				}
			});
	}

	private enqueue(task: () => Promise<unknown>): Promise<unknown> {
		const run = this.queue.then(task);
		this.queue = run.catch(() => {});
		return run;
	}

	private ctx(): Promise<RunContext> {
		const key = `${this.dialect}|${JSON.stringify(this.events)}`;
		if (this.context?.key !== key) {
			this.context = { key, ctx: browserContext(this.dialect, this.events, 'explorer') };
		}
		return this.context.ctx;
	}

	/** Moves the data along the canvas one edge at a time (not at all with reduced motion). */
	private async animate(gen: number) {
		const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
		if (reduced || this.skipping) return;
		for (let s = 1; s <= LAST_STEP + 1; s++) {
			if (gen !== this.generation || this.skipping) return;
			this.step = s;
			await new Promise<void>((resolve) => {
				const timer = setTimeout(done, STEP_MS);
				function done() {
					clearTimeout(timer);
					resolve();
				}
				this.wake = done;
			});
		}
		this.wake = null;
		if (gen === this.generation) this.step = Infinity;
	}
}
