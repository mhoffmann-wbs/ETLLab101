// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { NOTEBOOK } from '#lib/etl/config.ts';
import {
	cellText,
	extractTeamPage,
	findTeamInfobox,
	infoboxRows,
	teamUrl
} from '#lib/etl/extract/team.ts';
import { snapshotIndex, snapshotPage } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { DAY, FOUNDED, parse, parsers, summarize, type Parser } from './example.ts';
import { python } from './python.ts';

const teams = snapshotIndex.days.find((d) => d.day === DAY)!.teams;
const ok = (parser: Parser) => {
	const outcome = parse(FOUNDED, parser);
	if (outcome.kind !== 'ok') throw new Error(`${parser} failed`);
	return outcome.rows;
};
const byTeam = (parser: Parser, team: string) => ok(parser).find((r) => r.team === team)!;

describe('type-coercion example', () => {
	it('FOUNDED is the cell text (no <sup>) of every Founded cell on the day', () => {
		expect(FOUNDED).toEqual(
			teams.map((team) => {
				const box = findTeamInfobox(snapshotPage(DAY, teamUrl(team))!, 'class')!;
				const [, td] = infoboxRows(box).find(([label]) => label === 'Founded')!;
				return [team, cellText(td)];
			})
		);
	});

	it('the cells come in three shapes; the Bills come first', () => {
		expect(FOUNDED[0]).toEqual(['Buffalo Bills', 'October 28, 1959 ; 67 years ago ( 1959-10-28 )']);
		expect(FOUNDED.find(([t]) => t === 'New England Patriots')![1]).toBe(
			'November 16, 1959 ; 67 years ago ( November 16, 1959 )'
		);
		expect(FOUNDED.find(([t]) => t === 'Detroit Lions')![1]).toBe('1928 ; 98 years ago ( 1928 )');
		expect(FOUNDED.find(([t]) => t === 'Arizona Cardinals')![1]).toBe(
			'1898 ; 128 years ago ( 1898 )'
		);
		// "N years ago" is worked out from the date the page was rendered
		expect(FOUNDED.every(([, f]) => / ; \d+ years ago /.test(f))).toBe(true);
	});

	it('astype(int) fails on the first row', () => {
		expect(parse(FOUNDED, 'astype')).toEqual({
			kind: 'error',
			message:
				"ValueError: invalid literal for int() with base 10: 'October 28, 1959 ; 67 years ago ( 1959-10-28 )'"
		});
	});

	it('to_numeric(errors="coerce") turns all 32 into NaN', () => {
		expect(summarize(ok('numeric'))).toEqual({ parsed: 0, missing: 32, outOfRange: 0 });
	});

	it('the first number is the day of the month for 30 teams; only the Lions and Cardinals pass', () => {
		expect(summarize(ok('first'))).toEqual({ parsed: 32, missing: 0, outOfRange: 30 });
		expect(byTeam('first', 'Buffalo Bills').value).toBe(28);
		expect(
			ok('first')
				.filter((r) => !r.outOfRange)
				.map((r) => [r.team, r.value])
		).toEqual([
			['Detroit Lions', 1928],
			['Arizona Cardinals', 1898]
		]);
	});

	it('four digits: all 32 years, and they agree with the pipeline', () => {
		expect(summarize(ok('four'))).toEqual({ parsed: 32, missing: 0, outOfRange: 0 });
		for (const r of ok('four')) {
			const page = extractTeamPage(
				snapshotPage(DAY, teamUrl(r.team)),
				r.team,
				DAY,
				NOTEBOOK.extract
			);
			expect(r.value).toBe(page.static.established_year);
		}
	});

	it('to_datetime(coerce): 30 dates, NaT for the Lions and the Cardinals', () => {
		expect(summarize(ok('date'))).toEqual({ parsed: 30, missing: 2, outOfRange: 0 });
		expect(byTeam('date', 'Buffalo Bills').value).toBe('1959-10-28');
		expect(byTeam('date', 'Detroit Lions').value).toBeNull();
		expect(byTeam('date', 'Arizona Cardinals').value).toBeNull();
		// where it has a value, its year is the four-digit year
		for (const r of ok('date'))
			if (r.year !== null) expect(r.year).toBe(byTeam('four', r.team).value);
	});

	it('every parser is covered', () => {
		expect(parsers).toEqual(['astype', 'numeric', 'first', 'four', 'date']);
	});
});

describe.skipIf(!hasVenvPython())('type-coercion python', () => {
	const result = (out: string) => out.split('\n\n')[1];

	it('astype(int) raises the ValueError the lesson shows', () => {
		expect(() => runSnippet(python({ parser: 'astype' }))).toThrow(
			"ValueError: invalid literal for int() with base 10: 'October 28, 1959 ; 67 years ago ( 1959-10-28 )'"
		);
	});

	it('to_numeric: all NaN, float64', () => {
		const out = result(runSnippet(python({ parser: 'numeric' })));
		expect(out.match(/NaN/g)).toHaveLength(4);
		expect(out).toContain('dtype: float64');
	});

	it('first number: 28 and 16, then 1928 and 1898', () => {
		expect(result(runSnippet(python({ parser: 'first' })))).toBe(
			[
				'           team_name  established',
				'       Buffalo Bills           28',
				'New England Patriots           16',
				'       Detroit Lions         1928',
				'   Arizona Cardinals         1898',
				'dtype: int64',
				''
			].join('\n')
		);
	});

	it('four digits: 1959 1959 1928 1898', () => {
		const out = result(runSnippet(python({ parser: 'four' })));
		expect(out.match(/\b(1959|1928|1898)\b/g)).toEqual(['1959', '1959', '1928', '1898']);
		expect(out).toContain('dtype: int64');
	});

	it('to_datetime: two dates, NaT for the Lions and the Cardinals', () => {
		const out = result(runSnippet(python({ parser: 'date' })));
		expect(out).toContain('Buffalo Bills  1959-10-28');
		expect(out.match(/NaT/g)).toHaveLength(2);
		expect(out).toMatch(/dtype: datetime64\[(ns|us)\]/);
	});

	it("to_datetime with format='mixed' turns 1928 into 1928-01-01", () => {
		const code = [
			'import pandas as pd',
			"s = pd.Series(['October 28, 1959', '1928'])",
			"print(pd.to_datetime(s, format='mixed').dt.strftime('%Y-%m-%d').tolist())"
		].join('\n');
		expect(runSnippet(code)).toContain("['1959-10-28', '1928-01-01']");
	});
});
