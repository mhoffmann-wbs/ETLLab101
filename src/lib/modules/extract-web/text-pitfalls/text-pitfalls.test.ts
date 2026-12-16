// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { NOTEBOOK } from '#lib/etl/config.ts';
import { extractTeamPage, teamUrl } from '#lib/etl/extract/team.ts';
import { getText } from '#lib/etl/html/dom.ts';
import { snapshotPage } from '#lib/etl/testing.ts';
import { validate } from '#lib/etl/validate/index.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DAY,
	SEPARATORS,
	URL,
	join,
	piecesRead,
	readCount,
	superBowlItem,
	textPieces
} from './example.ts';
import { python } from './python.ts';

const doc = snapshotPage(DAY, teamUrl('New England Patriots'))!;
const li = superBowlItem(doc)!;
const pieces = textPieces(li);

describe('text-pitfalls example', () => {
	it('the page URL is the Patriots page and the li is found', () => {
		expect(URL).toBe(teamUrl('New England Patriots'));
		expect(li.localName).toBe('li');
	});

	it('the pieces joined agree with the engine getText for every separator', () => {
		for (const sep of Object.values(SEPARATORS)) {
			expect(join(pieces, sep)).toBe(getText(li, sep));
		}
	});

	it('glued: "6" and "2001" fuse and the regex reads 62001', () => {
		const glued = join(pieces, '');
		expect(glued).toBe(
			'Super Bowl championships:62001(XXXVI),2003(XXXVIII),2004(XXXIX),2014(XLIX),2016(LI),2018(LIII)'
		);
		expect(readCount(glued).value).toBe(62001);
		const i = pieces.filter((p) => p.kept).findIndex((p) => p.text === '6');
		const kept = pieces.filter((p) => p.kept);
		expect([kept[i].text, kept[i + 1].text]).toEqual(['6', '2001']);
		expect(kept[i].tag).toBe('li');
		expect(kept[i + 1].tag).toBe('a');
	});

	it('spaced: the regex reads 6', () => {
		const spaced = join(pieces, ' ');
		expect(spaced).toBe(
			'Super Bowl championships : 6 2001 ( XXXVI ), 2003 ( XXXVIII ), 2004 ( XXXIX ), 2014 ( XLIX ), 2016 ( LI ), 2018 ( LIII )'
		);
		expect(readCount(spaced).value).toBe(6);
	});

	it('with " | " the regex finds nothing', () => {
		const barred = join(pieces, ' | ');
		expect(barred.startsWith('Super Bowl championships | : | 6 | 2001')).toBe(true);
		expect(readCount(barred).value).toBeNull();
	});

	it('the pieces behind the number: 6 and 2001 fuse when glued, only 6 when spaced', () => {
		const names = (sep: string) =>
			piecesRead(pieces, sep, readCount(join(pieces, sep))).map((p) => p.text);
		expect(names('')).toEqual(['6', '2001']);
		expect(names(' ')).toEqual(['6']);
		expect(names(' | ')).toEqual([]);
	});

	it('the Owners cell reads "Kraft GroupRobert Kraft, Chairman" glued', () => {
		const th = [...doc.querySelectorAll('table.infobox th')].find(
			(t) => (t.textContent ?? '').trim() === 'Owners'
		)!;
		const td = th.parentElement!.querySelector('td')!;
		expect(getText(td, '')).toBe('Kraft GroupRobert Kraft, Chairman');
		expect(getText(td, ' ')).toBe('Kraft Group Robert Kraft , Chairman');
	});

	it('some pieces are dropped: empty after strip (the &nbsp; ones)', () => {
		const dropped = pieces.filter((p) => !p.kept);
		expect(dropped.length).toBeGreaterThan(0);
		expect(dropped.some((p) => p.raw.includes(' '))).toBe(true);
	});

	it('the engine agrees: 62001 glued, 6 spaced; validate flags 62001 as championship_range', () => {
		const run = (textMode: 'glued' | 'spaced') =>
			extractTeamPage(doc, 'New England Patriots', DAY, {
				...NOTEBOOK.extract,
				textMode
			}).championships;
		expect(run('glued').league_championships).toBe(62001);
		expect(run('spaced').league_championships).toBe(6);

		const tables = (c: ReturnType<typeof run>) => ({
			teams: [],
			conferences: [],
			personnel: [],
			championships: [c]
		});
		const rules = NOTEBOOK.validate;
		const bad = validate(tables(run('glued')), DAY, rules).violations;
		const good = validate(tables(run('spaced')), DAY, rules).violations;
		expect(bad.some((v) => v.rule === 'championship_range' && v.value === 62001)).toBe(true);
		expect(good.some((v) => v.rule === 'championship_range')).toBe(false);
	});
});

describe.skipIf(!hasVenvPython())('text-pitfalls python', () => {
	it.each([
		[
			'',
			"'Super Bowl championships:62001(XXXVI),2003(XXXVIII),2004(XXX'\nleague_championships = 62001\n"
		],
		[
			' ',
			"'Super Bowl championships : 6 2001 ( XXXVI ), 2003 ( XXXVIII '\nleague_championships = 6\n"
		],
		[
			' | ',
			"'Super Bowl championships | : | 6 | 2001 | ( | XXXVI | ), | 2'\nleague_championships = no match\n"
		]
	])('separator %j', (separator, expected) => {
		expect(runSnippet(python({ separator }))).toBe(expected);
	});

	it('the Owners variant from the exercise prints the glued owners', () => {
		const code = python({ separator: '' }).replace(
			/li = next\(.*\n/,
			"li = infobox.find('th', string='Owners').find_next_sibling('td')\n"
		);
		expect(runSnippet(code)).toBe(
			"'Kraft GroupRobert Kraft, Chairman'\nleague_championships = no match\n"
		);
	});
});
