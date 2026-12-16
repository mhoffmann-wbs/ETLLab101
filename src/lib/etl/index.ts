// The ETL engine's public surface (UI-free). Browser glue lives in ./browser.ts.

export * from './types.ts';
export { LABEL_ALIASES, LABELS_TODAY, NOTEBOOK, ROBUST, cloneConfig } from './config.ts';
export {
	runPipeline,
	runTimeline,
	Fetcher,
	readTables,
	tableCounts,
	NFL_URL,
	tableNames
} from './pipeline.ts';
export type { DayResult, RunContext, TableState } from './pipeline.ts';
export { createWorld, HANG_MS } from './sources/world.ts';
export type {
	SnapshotIndex,
	SnapshotDay,
	World,
	WorldEvent,
	WorldResponse
} from './sources/world.ts';
export { buildGrid, cellSpecs, placeCells, gridValues, gridCellText } from './html/grid.ts';
export type { CellSpec, Grid, GridSlot } from './html/grid.ts';
export { extractTeamsTable, findTeamsTable, cleanTeamName } from './extract/teamsTable.ts';
export {
	extractTeamPage,
	findTeamInfobox,
	infoboxRows,
	cellText,
	fieldFor,
	teamUrl
} from './extract/team.ts';
export { transform, CONFERENCE_NAMES } from './transform/index.ts';
export { validate } from './validate/index.ts';
export { planLoad, literal, FRANCHISES } from './load/sql.ts';
