// Scenarios for the Explorer: a pipeline config, the World it runs in, the piece to look at first and
// what to notice. Every claim in `notice` is checked on both SQL engines in presets.test.ts.

import { cloneConfig, NOTEBOOK } from '#lib/etl/config.ts';
import type { WorldEvent } from '#lib/etl/sources/world.ts';
import type { PipelineConfig } from '#lib/etl/types.ts';
import type { Lang } from '#lib/i18n/langs.ts';
import type { NodeId } from './layout.ts';

/** The snapshot days, in order (presets.test.ts checks them against static/snapshots/index.json). */
export const DAYS = ['2019-09-01', '2020-09-15', '2022-09-01', '2024-09-01', '2026-12-01'] as const;

export interface Preset {
	id: string;
	config: PipelineConfig;
	events: WorldEvent[];
	/** The node the inspector opens on. */
	focus: NodeId;
	title: Record<Lang, string>;
	notice: Record<Lang, string>;
	tryThis: Record<Lang, string>;
}

function variant(change: (c: PipelineConfig) => void): PipelineConfig {
	const config = cloneConfig(NOTEBOOK);
	change(config);
	return config;
}

export const PRESETS: Preset[] = [
	{
		id: 'today',
		config: cloneConfig(NOTEBOOK),
		events: [],
		focus: 'extract',
		title: { en: 'Built for today’s page', de: 'Für die heutige Seite gebaut' },
		notice: {
			en: 'The extractor finds the teams table by its caption, and only the page of 2026 has that caption. On the four earlier days Extract stops at “teams table not found”, nothing reaches the tables, and no step crashes: the run just ends with empty tables.',
			de: 'Der Extraktor findet die Teamtabelle über ihre Beschriftung, und nur die Seite von 2026 hat diese Beschriftung. An den vier Tagen davor bleibt Extract bei „Teamtabelle nicht gefunden“ stehen, nichts kommt in den Tabellen an, und kein Schritt stürzt ab: Der Lauf endet einfach mit leeren Tabellen.'
		},
		tryThis: {
			en: 'Open Extract and find the table by its header names instead. Run all days again: every day now loads rows, and new problems show up in Validate.',
			de: 'Öffne Extract und finde die Tabelle stattdessen über die Spaltennamen. Lass alle Tage noch einmal laufen: Jetzt lädt jeder Tag Zeilen, und in Validate tauchen neue Probleme auf.'
		}
	},
	{
		id: 'wall-403',
		config: variant((c) => (c.http.userAgent = false)),
		events: [],
		focus: 'fetch',
		title: { en: 'The 403 wall', de: 'Die 403-Wand' },
		notice: {
			en: 'Without a User-Agent, Wikipedia answers 403 Forbidden. The very first request fails, so the pipeline never learns which team pages exist: one request per day, and all four tables stay empty on every day.',
			de: 'Ohne User-Agent antwortet Wikipedia mit 403 Forbidden. Schon die erste Anfrage scheitert, also erfährt die Pipeline nie, welche Teamseiten es gibt: eine Anfrage pro Tag, und alle vier Tabellen bleiben an jedem Tag leer.'
		},
		tryThis: {
			en: 'Open Fetch and raise the retries first: the count stays at one request, because a 403 is never retried. Then switch the User-Agent on and run all days again.',
			de: 'Öffne Fetch und erhöhe zuerst die Wiederholungen: Es bleibt bei einer Anfrage, denn ein 403 wird nie wiederholt. Schalte dann den User-Agent ein und lass alle Tage noch einmal laufen.'
		}
	},
	{
		id: 'glued-62001',
		config: variant((c) => (c.extract.textMode = 'glued')),
		events: [],
		focus: 'validate',
		title: { en: '62001 championships', de: '62001 Meisterschaften' },
		notice: {
			en: 'The championship cells are read as glued text, so “6 (2001, …)” becomes 62001. On 2026-12-01 the range rule catches 10 teams, but it is set to warn: the load goes ahead and the Patriots have 62001 league championships in the table.',
			de: 'Die Meisterschaftszellen werden als zusammengeklebter Text gelesen, also wird aus „6 (2001, …)“ die Zahl 62001. Am 2026-12-01 schlägt die Bereichsregel bei 10 Teams an, steht aber auf Warnen: Das Laden läuft weiter, und die Patriots haben 62001 Meisterschaften in der Tabelle.'
		},
		tryThis: {
			en: 'In Validate, set the championship range rule to quarantine: those 10 rows stay out of championships (22 instead of 32). Then fix the cause in Extract with spaced text.',
			de: 'Stell in Validate die Regel für den Meisterschaftsbereich auf Quarantäne: Diese 10 Zeilen bleiben aus championships draußen (22 statt 32). Behebe dann in Extract die Ursache mit Text mit Leerzeichen.'
		}
	}
];

export function getPreset(id: string): Preset | undefined {
	return PRESETS.find((p) => p.id === id);
}
