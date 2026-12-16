// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { cellText, findTeamInfobox, infoboxRows, teamUrl } from '#lib/etl/extract/team.ts';
import { getText } from '#lib/etl/html/dom.ts';
import { snapshotIndex, snapshotPage } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { DAY, OWNERS, clean, summarize } from './example.ts';
import { python } from './python.ts';

/** The owner cell of every team on DAY, straight from the snapshots. */
const cells = snapshotIndex.days
	.find((d) => d.day === DAY)!
	.teams.map((team) => {
		const box = findTeamInfobox(snapshotPage(DAY, teamUrl(team))!, 'class')!;
		const [, td] = infoboxRows(box).find(([label]) => label === 'Owner' || label === 'Owners')!;
		return { team, td };
	});

describe('footnotes example', () => {
	it('OWNERS is the get_text(" ", strip=True) of every owner cell on the day', () => {
		expect(OWNERS).toEqual(cells.map(({ team, td }) => [team, getText(td, ' ')]));
		expect(OWNERS).toHaveLength(32);
	});

	it('18 of 32 owners carry a marker; 4 of them a letter note like [ a ]', () => {
		expect(OWNERS.filter(([, raw]) => raw.includes('[')).length).toBe(18);
		expect(OWNERS.filter(([, raw]) => /\[\s*[a-z]\s*\]/.test(raw)).map(([t]) => t)).toEqual([
			'Denver Broncos',
			'Green Bay Packers',
			'Tampa Bay Buccaneers',
			'Seattle Seahawks'
		]);
		expect(OWNERS.find(([t]) => t === 'Miami Dolphins')![1]).toBe('Stephen Ross [ 8 ]');
	});

	it('glued text has the browser form [8], spaced text has [ 8 ]', () => {
		const dolphins = cells.find((c) => c.team === 'Miami Dolphins')!.td;
		expect(getText(dolphins, '')).toBe('Stephen Ross[8]');
		expect(getText(dolphins, ' ')).toBe('Stephen Ross [ 8 ]');
	});

	it('\\[\\d+\\] changes nothing: 18 rows keep their marker', () => {
		expect(summarize(clean(OWNERS, 'browser', false))).toEqual({
			changed: 0,
			dirty: 18,
			tidied: 0
		});
	});

	it('\\[\\s*\\d+\\s*\\] cleans 15 rows and leaves the 4 letter notes', () => {
		const rows = clean(OWNERS, 'spaced', false);
		expect(summarize(rows)).toEqual({ changed: 15, dirty: 4, tidied: 0 });
		expect(rows.find((r) => r.team === 'Seattle Seahawks')!.clean).toBe('Neeru Khosla [ a ]  ');
	});

	it('\\[\\s*\\w+\\s*\\] cleans all 18, but leaves trailing spaces on all of them', () => {
		const rows = clean(OWNERS, 'any', false);
		expect(summarize(rows)).toEqual({ changed: 18, dirty: 0, tidied: 0 });
		expect(rows.filter((r) => r.clean !== r.clean.trim()).length).toBe(18);
		expect(rows.find((r) => r.team === 'Miami Dolphins')!.clean).toBe('Stephen Ross ');
		expect(rows.find((r) => r.team === 'Miami Dolphins')!.clean).not.toBe('Stephen Ross');
	});

	it('the tidy-up changes 20 rows: 18 trailing spaces and 2 " ," (Bills, Patriots)', () => {
		const rows = clean(OWNERS, 'any', true);
		expect(summarize(rows)).toEqual({ changed: 18, dirty: 0, tidied: 20 });
		expect(rows.find((r) => r.team === 'New England Patriots')!.clean).toBe(
			'Kraft Group Robert Kraft, Chairman'
		);
	});

	it('pattern + tidy-up gives exactly what dropping <sup> before get_text gives', () => {
		const rows = clean(OWNERS, 'any', true);
		expect(rows.map((r) => r.clean)).toEqual(cells.map(({ td }) => cellText(td)));
	});

	it('every <sup> in the owner cells is a marker: dropping them loses nothing else', () => {
		for (const { td } of cells) {
			for (const sup of td.querySelectorAll('sup')) {
				expect(getText(sup, ' ')).toMatch(/^\[ \w+ \]$/);
			}
		}
	});
});

describe.skipIf(!hasVenvPython())('footnotes python', () => {
	it('browser pattern: nothing removed', () => {
		const out = runSnippet(python({ pattern: 'browser', tidy: false }));
		expect(out).toContain("'Stephen Ross [ 8 ]'                   -> 'Stephen Ross [ 8 ]'");
	});

	it('spaced pattern + tidy: the letter note stays', () => {
		const out = runSnippet(python({ pattern: 'spaced', tidy: true }));
		expect(out).toContain("-> 'Neeru Khosla [ a ]'\n");
		expect(out).toContain("-> 'Stephen Ross'\n");
	});

	it('any pattern without tidy: trailing spaces; with tidy: clean', () => {
		expect(runSnippet(python({ pattern: 'any', tidy: false }))).toContain("-> 'Neeru Khosla   '\n");
		expect(runSnippet(python({ pattern: 'any', tidy: true }))).toBe(
			[
				"'Stephen Ross [ 8 ]'                   -> 'Stephen Ross'",
				"'Kraft Group Robert Kraft , Chairman'  -> 'Kraft Group Robert Kraft, Chairman'",
				"'Rob Walton [ a ]'                     -> 'Rob Walton'",
				"'Neeru Khosla [ a ] [ 7 ] [ 8 ]'       -> 'Neeru Khosla'",
				''
			].join('\n')
		);
	});
});
