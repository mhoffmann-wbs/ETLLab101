import type { Dialect } from '../types.ts';

/**
 * The target schema of the NFL pipeline (the four tables of the notebook), created empty: the
 * pipeline fills them. Per dialect only the auto-increment key differs (MySQL is notes mode and
 * runs the PostgreSQL text).
 */
export const targetTables = ['teams', 'conferences', 'personnel', 'championships'] as const;

function autoId(dialect: Dialect): string {
	if (dialect === 'sqlite') return 'INTEGER PRIMARY KEY AUTOINCREMENT';
	if (dialect === 'mysql') return 'INT PRIMARY KEY AUTO_INCREMENT';
	return 'INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY';
}

export function schemaScript(dialect: Dialect): string {
	const id = autoId(dialect);
	return `CREATE TABLE teams (
  team_id ${id},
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
  extraction_date DATE
);
CREATE TABLE championships (
  team_id INT PRIMARY KEY REFERENCES teams (team_id),
  league_championships INT,
  conference_championships INT,
  division_championships INT
);`;
}

/** Script a fresh database starts with. */
export function datasetScript(dialect: Dialect): string {
	return schemaScript(dialect);
}
