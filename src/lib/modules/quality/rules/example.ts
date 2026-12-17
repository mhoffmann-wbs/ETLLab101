// Five checks on the rows a pipeline is about to load, and five real extract bugs to try them on.
// Each bug is the Explorer's reference pipeline with one setting changed, run on the day it shows
// (pages from static/snapshots/, Wikipedia, CC BY-SA 4.0). rules.test.ts pins every result.

import { cloneConfig } from '#lib/etl/config.ts';
import { runPipeline, type RunContext } from '#lib/etl/pipeline.ts';
import type { PipelineConfig, Tables } from '#lib/etl/types.ts';
import { REFERENCE } from '#lib/explorer/presets.ts';

export const scenarioIds = ['clean', 'caption', 'markup', 'names', 'glued', 'silentZero'] as const;
export type ScenarioId = (typeof scenarioIds)[number];

export interface Scenario {
	id: ScenarioId;
	day: string;
	change: (c: PipelineConfig) => void;
}

export const SCENARIOS: Record<ScenarioId, Scenario> = {
	clean: { id: 'clean', day: '2026-12-01', change: () => {} },
	/** The teams table found by its caption: 2024 says "clubs", the regex wants "teams". */
	caption: { id: 'caption', day: '2024-09-01', change: (c) => (c.extract.tableFinder = 'caption') },
	/** The infobox found by its `infobox-header` class, which the pages of 2019 do not have yet. */
	markup: { id: 'markup', day: '2019-09-01', change: (c) => (c.extract.infoboxFinder = 'class') },
	/** 2019 has no Conference column, only "American Football Conference" rows, and they stay long. */
	names: { id: 'names', day: '2019-09-01', change: (c) => (c.transform.conferenceNames = false) },
	/** The championship rows read as glued text: "6" + "2001" → 62001. */
	glued: { id: 'glued', day: '2026-12-01', change: (c) => (c.extract.textMode = 'glued') },
	/** Only "League championships: 6"; 2024 writes "(6)", and a miss counts as 0. */
	silentZero: {
		id: 'silentZero',
		day: '2024-09-01',
		change: (c) => (c.extract.championshipPattern = 'colon')
	}
};

/** The scenario's pipeline, stopped before validation and load: it only produces the rows. */
export function configFor(id: ScenarioId): PipelineConfig {
	const config = cloneConfig(REFERENCE);
	SCENARIOS[id].change(config);
	config.validate.enabled = false;
	config.load.enabled = false;
	return config;
}

/** The rows the scenario's pipeline would load on its day (the transform stage's tables). */
export async function rowsFor(id: ScenarioId, ctx: RunContext): Promise<Tables> {
	const trace = await runPipeline(configFor(id), SCENARIOS[id].day, ctx);
	const stage = trace.stages.find((s) => s.id === 'transform');
	if (stage?.id !== 'transform' || !stage.detail) throw new Error('no transform stage');
	return stage.detail.tables;
}

// ---- the checks --------------------------------------------------------------------------------

export const ruleIds = ['count', 'notNull', 'allowed', 'range', 'aggregate'] as const;
export type RuleId = (typeof ruleIds)[number];

/** Row checks look at one row at a time; table checks at the batch as a whole. */
export const RULE_KIND: Record<RuleId, 'row' | 'table'> = {
	count: 'table',
	notNull: 'row',
	allowed: 'row',
	range: 'row',
	aggregate: 'table'
};

export interface Failure {
	team: string | null;
	value: string | number | null;
}

export interface RuleResult {
	rule: RuleId;
	/** Rows the check looked at (a table check looks at the whole batch: 1). */
	checked: number;
	failures: Failure[];
	/** The batch-level number a table check compares (row count, sum). */
	measure?: number;
}

const CONFERENCES = ['AFC', 'NFC'];
const LEAGUE = 'league_championships';

export function check(rule: RuleId, t: Tables): RuleResult {
	switch (rule) {
		case 'count': {
			const n = t.teams.length;
			return { rule, checked: 1, measure: n, failures: n === 32 ? [] : [{ team: null, value: n }] };
		}
		case 'notNull':
			return {
				rule,
				checked: t.personnel.length,
				failures: t.personnel
					.filter((r) => r.head_coach === null)
					.map((r) => ({ team: r.team_name, value: null }))
			};
		case 'allowed':
			return {
				rule,
				checked: t.conferences.length,
				failures: t.conferences
					.filter((r) => !CONFERENCES.includes(r.conference ?? ''))
					.map((r) => ({ team: r.team_name, value: r.conference }))
			};
		case 'range':
			return {
				rule,
				checked: t.championships.length,
				failures: t.championships
					.filter((r) => r[LEAGUE] !== null && (r[LEAGUE] < 0 || r[LEAGUE] > 50))
					.map((r) => ({ team: r.team_name, value: r[LEAGUE] }))
			};
		case 'aggregate': {
			const sum = t.championships.reduce((s, r) => s + (r[LEAGUE] ?? 0), 0);
			return {
				rule,
				checked: 1,
				measure: sum,
				failures: sum > 0 ? [] : [{ team: null, value: sum }]
			};
		}
	}
}

export const checkAll = (t: Tables) => ruleIds.map((r) => check(r, t));
