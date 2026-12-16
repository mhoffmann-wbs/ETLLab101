// The infobox of the New England Patriots page on 2024-09-01 and 2026-12-01, from
// static/snapshots/<day>/New_England_Patriots.html. Wikipedia, CC BY-SA 4.0.

import { LABELS_TODAY, LABEL_ALIASES, NOTEBOOK } from '#lib/etl/config.ts';
import {
	cellText,
	extractTeamPage,
	fieldFor,
	findTeamInfobox,
	infoboxRows,
	teamUrl
} from '#lib/etl/extract/team.ts';
import type { Field } from '#lib/etl/types.ts';

export const TEAM = 'New England Patriots';
export const URL = teamUrl(TEAM);
export const DAYS = ['2024-09-01', '2026-12-01'] as const;
export type Day = (typeof DAYS)[number];

export type LabelSet = 'today' | 'aliases';
export const LABEL_SETS: Record<LabelSet, Record<Field, string[]>> = {
	today: LABELS_TODAY,
	aliases: LABEL_ALIASES
};

/** The fields the lesson shows, in display order. */
export const RECORD_FIELDS = [
	'established_year',
	'stadium',
	'colors',
	'mascot',
	'website',
	'owner',
	'president',
	'general_manager',
	'head_coach'
] as const;
export type RecordField = (typeof RECORD_FIELDS)[number];
export type TeamRecord = Record<RecordField, string | number | null>;

export interface InfoRow {
	label: string;
	value: string;
	/** The field the label maps to, or null: an unknown label. */
	field: Field | null;
}

/** The label/value rows of the infobox, each with the field the label set maps it to. */
export function infoboxView(doc: Document, labels: Record<Field, string[]>): InfoRow[] {
	const box = findTeamInfobox(doc, 'class');
	if (!box) return [];
	return infoboxRows(box).map(([label, td]) => ({
		label,
		value: cellText(td),
		field: fieldFor(label, labels)
	}));
}

/** Shortens long cell text for display. */
export function truncate(text: string, max = 48): string {
	return text.length <= max ? text : text.slice(0, max - 1).trimEnd() + '…';
}

/** The record the extraction code builds from this page, plus its unknown labels. */
export function teamRecord(
	doc: Document,
	day: string,
	labels: Record<Field, string[]>
): { record: TeamRecord; unknownLabels: string[] } {
	const page = extractTeamPage(doc, TEAM, day, { ...NOTEBOOK.extract, labels });
	const all = { ...page.static, ...page.personnel };
	const record = Object.fromEntries(RECORD_FIELDS.map((f) => [f, all[f]])) as TeamRecord;
	return { record, unknownLabels: page.unknownLabels };
}

export interface Diagnosis {
	/** Fields that are None. */
	none: RecordField[];
	/** None because a row exists under a label the mapping does not know (but the alias list does). */
	renamed: { field: RecordField; label: string }[];
	/** None and no row of this kind on the page at all: no alias can find it. */
	absent: RecordField[];
}

/** Why each None field is None: a renamed label (an alias would fix it) or no row at all. */
export function diagnose(record: TeamRecord, rows: InfoRow[]): Diagnosis {
	const none = RECORD_FIELDS.filter((f) => record[f] === null);
	const renamed: Diagnosis['renamed'] = [];
	const absent: RecordField[] = [];
	for (const field of none) {
		const row = rows.find((r) => r.field === null && LABEL_ALIASES[field].includes(r.label));
		if (row) renamed.push({ field, label: row.label });
		else absent.push(field);
	}
	return { none, renamed, absent };
}
