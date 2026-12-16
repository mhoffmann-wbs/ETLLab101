// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { NFL_URL } from '#lib/etl/pipeline.ts';
import { findTeamsTable } from '#lib/etl/extract/teamsTable.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { snapshotIndex, snapshotPage } from '#lib/etl/testing.ts';
import {
	DAYS,
	FINDERS,
	SELECTORS,
	describeTable,
	outcome,
	teamsTableOf,
	type SelectorId
} from './example.ts';
import { python } from './python.ts';

const doc = (day: string) => snapshotPage(day, NFL_URL)!;
const foundDays = (s: SelectorId) => DAYS.filter((d) => FINDERS[s](doc(d)) !== null);

describe('html-selectors example', () => {
	it('uses exactly the snapshot days', () => {
		expect(DAYS).toEqual(snapshotIndex.days.map((d) => d.day));
	});

	it('the notebook selector finds the table on 1 of 5 days (2026), the widened one on 2, headers on 5', () => {
		expect(foundDays('notebook')).toEqual(['2026-12-01']);
		expect(foundDays('widened')).toEqual(['2024-09-01', '2026-12-01']);
		expect(foundDays('headers')).toEqual(DAYS);
	});

	it('the notebook and header selectors give the same element as the engine on every day', () => {
		for (const d of DAYS) {
			expect(FINDERS.notebook(doc(d))).toBe(findTeamsTable(doc(d), 'caption'));
			expect(FINDERS.headers(doc(d))).toBe(findTeamsTable(doc(d), 'headers'));
		}
	});

	it('a found table is always the same table', () => {
		for (const d of DAYS) {
			for (const s of SELECTORS) {
				const t = FINDERS[s](doc(d));
				if (t) expect(t).toBe(teamsTableOf(doc(d)));
			}
		}
	});

	it('2019, 2020 and 2022 have no caption; 2024 says "clubs", 2026 says "teams"', () => {
		const captions = DAYS.map((d) => describeTable(teamsTableOf(doc(d))!).caption);
		expect(captions).toEqual([
			null,
			null,
			null,
			'National Football League clubs',
			'National Football League teams'
		]);
	});

	it('the first header is Division before 2024 and Conference after; the club column is Club, then Team', () => {
		const names = DAYS.map((d) => describeTable(teamsTableOf(doc(d))!).headers.map((h) => h.name));
		for (const n of names.slice(0, 3)) expect(n.slice(0, 2)).toEqual(['division', 'club']);
		expect(names[3].slice(0, 3)).toEqual(['conference', 'division', 'club']);
		expect(names[4].slice(0, 3)).toEqual(['conference', 'division', 'team']);
	});

	it('the headers carry footnote markers such as [57] that the selector strips', () => {
		const h = describeTable(teamsTableOf(doc('2019-09-01'))!).headers;
		expect(h[0].raw).toBe('Division[57]');
		expect(h[0].name).toBe('division');
		expect(h.some((x) => /\[\d+\]/.test(x.raw))).toBe(true);
	});

	it('outcomes per day for the notebook selector', () => {
		expect(DAYS.map((d) => outcome('notebook', doc(d)).kind)).toEqual([
			'no-caption',
			'no-caption',
			'no-caption',
			'caption-miss',
			'caption-match'
		]);
		expect(DAYS.map((d) => outcome('widened', doc(d)).kind)).toEqual([
			'no-caption',
			'no-caption',
			'no-caption',
			'caption-match',
			'caption-match'
		]);
	});
});

describe.skipIf(!hasVenvPython())('html-selectors python', () => {
	const run = (s: SelectorId, day: string) => runSnippet(python({ selector: s }), day).trim();
	const NONE = 'table found: False';
	const caption = (c: string | null) => `table found: True\n${c ?? 'no caption'}`;
	const CLUBS = 'National Football League clubs';
	const TEAMS = 'National Football League teams';

	it('notebook selector', () => {
		expect(DAYS.map((d) => run('notebook', d))).toEqual([NONE, NONE, NONE, NONE, caption(TEAMS)]);
	});
	it('widened selector', () => {
		expect(DAYS.map((d) => run('widened', d))).toEqual([
			NONE,
			NONE,
			NONE,
			caption(CLUBS),
			caption(TEAMS)
		]);
	});
	it('header selector', () => {
		expect(DAYS.map((d) => run('headers', d))).toEqual([
			caption(null),
			caption(null),
			caption(null),
			caption(CLUBS),
			caption(TEAMS)
		]);
	});
});
