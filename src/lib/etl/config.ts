import type { SchemaOptions } from '#lib/sql/dataset/index.ts';
import type { ExtractConfig, Field, PipelineConfig, RuleAction, RuleId } from './types.ts';

/** The notebook's LABEL_ALIASES: every label Wikipedia has used for a field (2019–2026). */
export const LABEL_ALIASES: Record<Field, string[]> = {
	established_year: ['Founded', 'Established'],
	stadium: ['Stadium', 'Home field'],
	colors: ['Colors', 'Colours', 'Team colors'],
	mascot: ['Mascot', 'Mascots'],
	website: ['Website'],
	owner: ['Owner', 'Owners', 'Owner(s)'],
	president: ['President'],
	general_manager: ['General manager', 'GM'],
	head_coach: ['Head coach']
};

/** Only the labels the pages use today (2026): code written against the live page. */
export const LABELS_TODAY: Record<Field, string[]> = {
	established_year: ['Founded'],
	stadium: ['Stadium'],
	colors: ['Colors'],
	mascot: ['Mascot'],
	website: ['Website'],
	owner: ['Owner', 'Owners'],
	president: ['President'],
	general_manager: ['General manager'],
	head_coach: ['Head coach']
};

const NOTEBOOK_EXTRACT: ExtractConfig = {
	tableFinder: 'caption',
	columnMap: 'position',
	cleanNames: true,
	infoboxFinder: 'class',
	labels: LABEL_ALIASES,
	textMode: 'spaced',
	championshipPattern: 'colon',
	missingAsZero: true
};

const rules = (action: RuleAction): Record<RuleId, RuleAction> => ({
	team_count: action,
	conference_values: action,
	division_values: action,
	year_range: action,
	championship_range: action,
	has_established_year: action,
	has_stadium: action,
	has_head_coach: action
});

/**
 * The fixed notebook as a pipeline: its extraction functions (reproduces
 * `__fixtures__/python.json`), its upserts and its "insert personnel when changed". Validation is
 * on in report-only mode, like `validate_tables` after the load.
 */
export const NOTEBOOK: PipelineConfig = {
	http: {
		userAgent: true,
		timeoutMs: 15_000,
		retries: 3,
		backoff: 'exponential',
		delayMs: 100,
		cache: true
	},
	extract: NOTEBOOK_EXTRACT,
	transform: { conferenceNames: false },
	validate: { enabled: true, rules: rules('warn') },
	load: {
		enabled: true,
		strategy: 'upsert',
		personnel: 'changes',
		keyBy: 'name',
		transaction: false,
		rowsPerStatement: 1
	}
};

/** A pipeline that copes with every snapshot day: header-based table, text-based infobox. */
export const ROBUST: PipelineConfig = {
	...NOTEBOOK,
	extract: {
		...NOTEBOOK_EXTRACT,
		tableFinder: 'headers',
		columnMap: 'headers',
		infoboxFinder: 'text',
		championshipPattern: 'colon-or-parens',
		missingAsZero: false
	},
	transform: { conferenceNames: true },
	validate: {
		enabled: true,
		rules: {
			...rules('warn'),
			team_count: 'stop',
			conference_values: 'quarantine',
			division_values: 'quarantine',
			year_range: 'quarantine',
			championship_range: 'quarantine'
		}
	},
	load: { ...NOTEBOOK.load, keyBy: 'franchise', transaction: true }
};

/**
 * The columns a config needs beyond the notebook's schema; a database a pipeline runs on is reset
 * with them. No option needs one yet, so every config gets the notebook's schema.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- read once an option needs a column
export function schemaOptions(config: PipelineConfig): SchemaOptions {
	return {};
}

/** A deep copy, so callers can change a config without touching the shared presets. */
export function cloneConfig(config: PipelineConfig): PipelineConfig {
	return structuredClone(config);
}
