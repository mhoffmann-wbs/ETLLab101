import type { Dialect } from '../types.ts';

/**
 * The target schema of the NFL pipeline (the four tables of the notebook), created empty: the
 * pipeline fills them. Per dialect only the auto-increment key differs (MySQL is notes mode and
 * runs the PostgreSQL text). Without options it is the notebook's schema, which every lesson uses.
 */
export const targetTables = ['teams', 'conferences', 'personnel', 'championships'] as const;

function autoId(dialect: Dialect): string {
	if (dialect === 'sqlite') return 'INTEGER PRIMARY KEY AUTOINCREMENT';
	if (dialect === 'mysql') return 'INT PRIMARY KEY AUTO_INCREMENT';
	return 'INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY';
}

/**
 * Columns that only some pipeline configs need (see `schemaOptions` in etl/config.ts). Each one left
 * out (or false) keeps the notebook's schema for that table.
 */
export interface SchemaOptions {
	/** `teams.page_id`: the Wikipedia page id, a key that stays the same through a rename. */
	pageId?: boolean;
	/** personnel as SCD2: `valid_from` / `valid_to` instead of `extraction_date`. */
	scd2?: boolean;
}

export function schemaScript(dialect: Dialect, options: SchemaOptions = {}): string {
	const id = autoId(dialect);
	const pageId = options.pageId ? '\n  page_id INT UNIQUE,' : '';
	const dates = options.scd2
		? 'valid_from DATE NOT NULL,\n  valid_to DATE'
		: 'extraction_date DATE';
	return `CREATE TABLE teams (
  team_id ${id},${pageId}
  team_name VARCHAR(255) NOT NULL UNIQUE,
  city VARCHAR(255),
  state VARCHAR(255),
  stadium VARCHAR(255),
  established_year INT,
  colors TEXT,
  mascot VARCHAR(255),
  website VARCHAR(255)
);
CREATE TABLE conferences (
  team_id INT PRIMARY KEY REFERENCES teams (team_id),
  conference VARCHAR(255),
  division VARCHAR(255)
);
CREATE TABLE personnel (
  personnel_id ${id},
  team_id INT REFERENCES teams (team_id),
  owner TEXT,
  president TEXT,
  head_coach TEXT,
  general_manager TEXT,
  ${dates}
);
CREATE TABLE championships (
  team_id INT PRIMARY KEY REFERENCES teams (team_id),
  league_championships INT,
  conference_championships INT,
  division_championships INT
);`;
}

/** Script a fresh database starts with. */
export function datasetScript(dialect: Dialect, options: SchemaOptions = {}): string {
	return schemaScript(dialect, options);
}
