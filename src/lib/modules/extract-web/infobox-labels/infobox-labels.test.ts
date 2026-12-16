import { describe, expect, it } from 'vitest';
import { snapshotPage } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DAYS,
	LABEL_SETS,
	URL,
	diagnose,
	infoboxView,
	teamRecord,
	truncate,
	type Day,
	type LabelSet
} from './example.ts';
import { python } from './python.ts';

const doc = (day: Day) => snapshotPage(day, URL)!;
const run = (day: Day, set: LabelSet) => {
	const d = doc(day);
	const rows = infoboxView(d, LABEL_SETS[set]);
	const result = teamRecord(d, day, LABEL_SETS[set]);
	return { rows, ...result, diagnosis: diagnose(result.record, rows) };
};

describe('infobox-labels example', () => {
	it('lists the labels of each day in order', () => {
		const labels = (day: Day) => infoboxView(doc(day), LABEL_SETS.aliases).map((r) => r.label);
		expect(labels('2024-09-01')).toEqual([
			'Team colors',
			'Fight song',
			'Mascot',
			'Website',
			'Owner(s)',
			'CEO',
			'President',
			'General manager',
			'Head coach'
		]);
		expect(labels('2026-12-01')).toEqual([
			'Founded',
			'Stadium',
			'Headquartered',
			'Colors',
			'Fight songs',
			'Mascot',
			'Website',
			'Owners',
			'CEO',
			'General manager',
			'Head coach',
			'President'
		]);
	});

	it("2024 with today's labels: colors and owner are None, four labels are unknown", () => {
		const r = run('2024-09-01', 'today');
		expect(r.record.colors).toBeNull();
		expect(r.record.owner).toBeNull();
		expect(r.unknownLabels).toEqual(['Team colors', 'Fight song', 'Owner(s)', 'CEO']);
		expect(r.rows.filter((x) => x.field === null).map((x) => x.label)).toEqual(r.unknownLabels);
		expect(r.diagnosis.renamed).toEqual([
			{ field: 'colors', label: 'Team colors' },
			{ field: 'owner', label: 'Owner(s)' }
		]);
		expect(r.diagnosis.absent).toEqual(['established_year', 'stadium']);
	});

	it('2024 with the alias list: colors and owner are found, the year is not', () => {
		const r = run('2024-09-01', 'aliases');
		expect(r.record.colors).toBe('Nautical blue, red, new century silver, white');
		expect(r.record.owner).toBe('Robert Kraft');
		expect(r.record.mascot).toBe('Pat Patriot');
		expect(r.record.president).toBe('Jonathan Kraft');
		expect(r.record.general_manager).toBe('Eliot Wolf');
		expect(r.record.head_coach).toBe('Jerod Mayo');
		expect(r.unknownLabels).toEqual(['Fight song', 'CEO']);
		expect(r.diagnosis.renamed).toEqual([]);
	});

	it('established_year is None on 2024 with both label sets: no labelled row exists', () => {
		for (const set of ['today', 'aliases'] as const) {
			const r = run('2024-09-01', set);
			expect(r.record.established_year).toBeNull();
			expect(r.diagnosis.absent).toContain('established_year');
			expect(r.rows.some((x) => /found|establish/i.test(x.label))).toBe(false);
		}
		expect(doc('2024-09-01').body.textContent).toContain('Established November 16, 1959');
	});

	it('2026: both label sets give the same record, three labels stay unknown', () => {
		const a = run('2026-12-01', 'today');
		const b = run('2026-12-01', 'aliases');
		expect(a.record).toEqual(b.record);
		expect(a.record.established_year).toBe(1959);
		expect(a.record.head_coach).toBe('Mike Vrabel');
		expect(a.record.owner).toBe('Kraft Group Robert Kraft, Chairman');
		expect(a.unknownLabels).toEqual(['Headquartered', 'Fight songs', 'CEO']);
		expect(b.unknownLabels).toEqual(a.unknownLabels);
		expect(a.diagnosis.none).toEqual([]);
	});

	it('truncates long values', () => {
		expect(truncate('short')).toBe('short');
		expect(truncate('x'.repeat(100), 10)).toHaveLength(10);
	});
});

describe.skipIf(!hasVenvPython())('infobox-labels python', () => {
	const lines = (day: Day, set: LabelSet) =>
		runSnippet(python({ labels: set }), day)
			.trimEnd()
			.split('\n');

	it('agrees with the engine for 2 label sets x 2 days', () => {
		for (const day of DAYS) {
			for (const set of ['today', 'aliases'] as const) {
				const { record, unknownLabels } = run(day, set);
				expect(lines(day, set)).toEqual([
					`colors = ${record.colors ?? 'None'}`,
					`owner = ${record.owner ?? 'None'}`,
					`head_coach = ${record.head_coach ?? 'None'}`,
					`unknown labels: [${unknownLabels.map((l) => `'${l}'`).join(', ')}]`
				]);
			}
		}
	});

	it("prints None for the missing fields on 2024 with today's labels", () => {
		expect(lines('2024-09-01', 'today')).toEqual([
			'colors = None',
			'owner = None',
			'head_coach = Jerod Mayo',
			"unknown labels: ['Team colors', 'Fight song', 'Owner(s)', 'CEO']"
		]);
		expect(lines('2024-09-01', 'aliases')[3]).toBe("unknown labels: ['Fight song', 'CEO']");
		expect(lines('2026-12-01', 'today')[1]).toBe('owner = Kraft Group Robert Kraft, Chairman');
	});
});
