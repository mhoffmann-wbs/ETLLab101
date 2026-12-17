// Schema drift between two snapshot days: a fingerprint of the source's shape (the teams table and the
// 32 team infoboxes), and a profile of the reference pipeline's output (NULLs per column). Pages from
// static/snapshots/ (Wikipedia, CC BY-SA 4.0). schema-drift.test.ts pins every change.

import { cloneConfig } from '#lib/etl/config.ts';
import { findTeamInfobox, infoboxRows, teamUrl } from '#lib/etl/extract/team.ts';
import { findAll, hasClass } from '#lib/etl/html/dom.ts';
import { NFL_URL, runPipeline, type RunContext } from '#lib/etl/pipeline.ts';
import type { TableName, Tables } from '#lib/etl/types.ts';
import { DAYS, REFERENCE } from '#lib/explorer/presets.ts';
import { describeTable, teamsTableOf } from '../../extract-web/html-selectors/example.ts';

export { DAYS };
export type Day = (typeof DAYS)[number];

/** The four steps from one snapshot day to the next. */
export const STEPS = DAYS.slice(1).map((to, i) => ({ from: DAYS[i], to })) as {
	from: Day;
	to: Day;
}[];

// ---- the source's shape ------------------------------------------------------------------------

export const itemIds = ['caption', 'headers', 'infoboxClass', 'labels'] as const;
export type ItemId = (typeof itemIds)[number];

export interface Fingerprint {
	/** The caption of the teams table (found by its header names), or null without one. */
	caption: string | null;
	/** The header names of the teams table, cleaned and lowercase. */
	headers: string[];
	/** Team pages whose infobox has a `th.infobox-header`. */
	infoboxClass: number;
	/** Every label of the 32 team infoboxes, sorted. */
	labels: string[];
}

export type LoadPage = (url: string) => Promise<Document | null>;

export async function fingerprint(teams: string[], load: LoadPage): Promise<Fingerprint> {
	const nfl = await load(NFL_URL);
	const table = nfl ? teamsTableOf(nfl) : null;
	const source = table ? describeTable(table) : null;
	let infoboxClass = 0;
	const labels = new Set<string>();
	for (const team of teams) {
		const page = await load(teamUrl(team));
		const box = page ? findTeamInfobox(page, 'text') : null;
		if (!box) continue;
		if (findAll(box, 'th').some((th) => hasClass(th, 'infobox-header'))) infoboxClass++;
		for (const [label] of infoboxRows(box)) labels.add(label);
	}
	return {
		caption: source?.caption ?? null,
		headers: source?.headers.map((h) => h.name) ?? [],
		infoboxClass,
		labels: [...labels].sort()
	};
}

export interface ItemDiff {
	item: ItemId;
	changed: boolean;
	from: string;
	to: string;
	/** For lists: what is new and what is gone. */
	added: string[];
	removed: string[];
}

const listDiff = (a: string[], b: string[]) => ({
	added: b.filter((x) => !a.includes(x)),
	removed: a.filter((x) => !b.includes(x))
});

export function diff(a: Fingerprint, b: Fingerprint, pages: number): ItemDiff[] {
	const show = (v: string | null) => (v === null ? '–' : v);
	const headers = listDiff(a.headers, b.headers);
	const labels = listDiff(a.labels, b.labels);
	return [
		{
			item: 'caption',
			changed: a.caption !== b.caption,
			from: show(a.caption),
			to: show(b.caption),
			added: [],
			removed: []
		},
		{
			item: 'headers',
			changed: a.headers.join('|') !== b.headers.join('|'),
			from: a.headers.join(', '),
			to: b.headers.join(', '),
			...headers
		},
		{
			item: 'infoboxClass',
			changed: a.infoboxClass !== b.infoboxClass,
			from: `${a.infoboxClass} / ${pages}`,
			to: `${b.infoboxClass} / ${pages}`,
			added: [],
			removed: []
		},
		{
			item: 'labels',
			changed: labels.added.length + labels.removed.length > 0,
			from: String(a.labels.length),
			to: String(b.labels.length),
			...labels
		}
	];
}

// ---- the output's profile ----------------------------------------------------------------------

/** The columns the profile counts NULLs in (conference and division are never NULL). */
export const PROFILE: { table: TableName; column: string }[] = [
	...['city', 'state', 'stadium', 'established_year', 'colors', 'mascot', 'website'].map(
		(column) => ({ table: 'teams' as const, column })
	),
	...['owner', 'president', 'general_manager', 'head_coach'].map((column) => ({
		table: 'personnel' as const,
		column
	})),
	...['league_championships', 'conference_championships', 'division_championships'].map(
		(column) => ({ table: 'championships' as const, column })
	)
];

export interface Profile {
	rows: number;
	/** NULLs per `table.column`. */
	nulls: Record<string, number>;
}

export function profileOf(t: Tables): Profile {
	const nulls: Record<string, number> = {};
	for (const { table, column } of PROFILE) {
		const rows = t[table] as unknown as Record<string, unknown>[];
		nulls[`${table}.${column}`] = rows.filter((r) => r[column] === null).length;
	}
	return { rows: t.teams.length, nulls };
}

/** The reference pipeline's rows on a day (no load). */
export async function referenceRows(day: string, ctx: RunContext): Promise<Tables> {
	const config = cloneConfig(REFERENCE);
	config.validate.enabled = false;
	config.load.enabled = false;
	const trace = await runPipeline(config, day, ctx);
	const t = trace.stages.find((s) => s.id === 'transform');
	if (t?.id !== 'transform' || !t.detail) throw new Error('no transform stage');
	return t.detail.tables;
}

export const profile = async (day: string, ctx: RunContext): Promise<Profile> =>
	profileOf(await referenceRows(day, ctx));

/** The columns whose NULL count moved by at least `threshold` rows. */
export const moved = (a: Profile, b: Profile, threshold: number) =>
	PROFILE.map(({ table, column }) => `${table}.${column}`).filter(
		(k) => Math.abs(b.nulls[k] - a.nulls[k]) >= threshold
	);
