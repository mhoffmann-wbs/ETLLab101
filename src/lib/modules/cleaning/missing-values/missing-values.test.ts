// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NOTEBOOK } from '#lib/etl/config.ts';
import { extractTeamPage, findTeamInfobox, teamUrl } from '#lib/etl/extract/team.ts';
import { findAll, getText } from '#lib/etl/html/dom.ts';
import { snapshotIndex, snapshotPage } from '#lib/etl/testing.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine } from '#lib/sql/types.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DAYS,
	LEAGUE_ROWS,
	QUERY,
	aggregate,
	apply,
	setupSql,
	type Day,
	type LeagueRow
} from './example.ts';
import { python } from './python.ts';

/** The league row of every team, straight from the snapshots. */
function leagueRows(day: Day): LeagueRow[] {
	return snapshotIndex.days
		.find((d) => d.day === day)!
		.teams.map((team) => {
			const box = findTeamInfobox(snapshotPage(day, teamUrl(team))!, 'text')!;
			const th = findAll(box, 'th').find((h) => getText(h, ' ') === 'Championships')!;
			const rows: string[] = [];
			for (let tr = th.closest('tr')!.nextElementSibling; tr; tr = tr.nextElementSibling) {
				if (tr.querySelector('th') && !tr.querySelector('td')) break;
				rows.push(getText(tr, ' '));
			}
			const league = rows.filter((r) => /^(League|Super Bowl) championships/.test(r));
			expect(league.length).toBeLessThanOrEqual(1);
			return [team, league[0] ?? null] as const;
		});
}

const of = (day: Day, policy: Parameters<typeof apply>[1]) => apply(LEAGUE_ROWS[day], policy);
const value = (day: Day, policy: Parameters<typeof apply>[1], team: string) =>
	of(day, policy).find((v) => v.team === team)!.value;

describe('missing-values example', () => {
	it('LEAGUE_ROWS are the league rows of the snapshots', () => {
		for (const day of DAYS) expect(LEAGUE_ROWS[day]).toEqual(leagueRows(day));
	});

	it('2022 writes the count in brackets; 2026 after a colon and leaves out titles never won', () => {
		const patriots = (day: Day) =>
			LEAGUE_ROWS[day].find(([t]) => t === 'New England Patriots')![1]!;
		expect(patriots('2022-09-01').startsWith('League championships (6)')).toBe(true);
		expect(patriots('2026-12-01').startsWith('Super Bowl championships : 6')).toBe(true);
		expect(LEAGUE_ROWS['2022-09-01'].every(([, r]) => r !== null)).toBe(true);
		expect(LEAGUE_ROWS['2026-12-01'].filter(([, r]) => r === null).map(([t]) => t)).toEqual([
			'Cincinnati Bengals',
			'Houston Texans',
			'Jacksonville Jaguars',
			'Atlanta Falcons',
			'Carolina Panthers'
		]);
		expect(LEAGUE_ROWS['2022-09-01'].find(([t]) => t === 'Cincinnati Bengals')![1]).toBe(
			'League championships (0)'
		);
	});

	it('the zero and null policies are the pipeline with missingAsZero on and off', () => {
		for (const day of DAYS) {
			for (const missingAsZero of [true, false]) {
				const policy = missingAsZero ? 'zero' : 'null';
				for (const v of of(day, policy)) {
					const page = extractTeamPage(snapshotPage(day, teamUrl(v.team)), v.team, day, {
						...NOTEBOOK.extract,
						infoboxFinder: 'text',
						missingAsZero
					});
					expect(v.value).toBe(page.championships.league_championships);
				}
			}
		}
	});

	it('2022, zero: 32 zeros, the Patriots 0, total 0, average 0', () => {
		expect(aggregate(of('2022-09-01', 'zero'))).toEqual({
			teams: 32,
			known: 32,
			zeros: 32,
			total: 0,
			average: 0
		});
		expect(value('2022-09-01', 'zero', 'New England Patriots')).toBe(0);
	});

	it('2022, null and explicit: all 32 unreadable, so all NULL', () => {
		for (const policy of ['null', 'explicit'] as const) {
			expect(of('2022-09-01', policy).every((v) => v.reason === 'unreadable')).toBe(true);
			expect(aggregate(of('2022-09-01', policy))).toEqual({
				teams: 32,
				known: 0,
				zeros: 0,
				total: null,
				average: null
			});
		}
	});

	it('2026, zero and explicit: 6 zeros (5 missing rows + the Vikings), total 111, average 3.47', () => {
		for (const policy of ['zero', 'explicit'] as const) {
			const a = aggregate(of('2026-12-01', policy));
			expect(a).toMatchObject({ teams: 32, known: 32, zeros: 6, total: 111 });
			expect(a.average!.toFixed(2)).toBe('3.47');
		}
		expect(value('2026-12-01', 'zero', 'New England Patriots')).toBe(6);
		expect(value('2026-12-01', 'zero', 'Minnesota Vikings')).toBe(0);
	});

	it('2026, null: 5 NULLs, total still 111, the average jumps to 4.11', () => {
		const a = aggregate(of('2026-12-01', 'null'));
		expect(a).toMatchObject({ teams: 32, known: 27, zeros: 1, total: 111 });
		expect(a.average!.toFixed(2)).toBe('4.11');
		expect(of('2026-12-01', 'null').filter((v) => v.reason === 'no-row')).toHaveLength(5);
	});
});

describe('missing-values SQL', () => {
	const engines: Partial<Record<'postgres' | 'sqlite', Engine>> = {};
	beforeAll(async () => {
		engines.postgres = await createNodeEngine('postgres');
		engines.sqlite = await createNodeEngine('sqlite');
	});
	afterAll(async () => {
		for (const e of Object.values(engines)) await e?.close();
	});

	it.each(['postgres', 'sqlite'] as const)('%s agrees with aggregate()', async (dialect) => {
		for (const day of DAYS) {
			for (const policy of ['zero', 'null', 'explicit'] as const) {
				const values = of(day, policy);
				const outcome = await engines[dialect]!.exec(`${setupSql(values)}\n${QUERY}`);
				expect(outcome.ok).toBe(true);
				if (!outcome.ok) return;
				const [teams, known, total, average] = outcome.results.at(-1)!.rows[0];
				const a = aggregate(values);
				expect(Number(teams)).toBe(a.teams);
				expect(Number(known)).toBe(a.known);
				expect(total === null ? null : Number(total)).toBe(a.total);
				if (a.average === null) expect(average).toBeNull();
				else expect(Number(average)).toBeCloseTo(a.average, 10);
			}
		}
	});
});

describe.skipIf(!hasVenvPython())('missing-values python', () => {
	const tail = (out: string) => out.split('\n\n')[1];

	it('2022, zero: every count 0, mean 0.0', () => {
		const out = runSnippet(python({ policy: 'zero' }), '2022-09-01');
		expect(out).toContain(
			'New England Patriots League championships (6) Sup                     0'
		);
		expect(tail(out)).toBe('known: 5 of 5\nsum:   0\nmean:  0.0\n');
	});

	it('2022, explicit: all <NA>; pandas sums nothing to 0, the mean stays <NA>', () => {
		const out = runSnippet(python({ policy: 'explicit' }), '2022-09-01');
		expect(out.match(/<NA>/g)).toHaveLength(6);
		expect(tail(out)).toBe('known: 0 of 5\nsum:   0\nmean:  <NA>\n');
	});

	it('2026: zero and explicit give 0 for the missing rows, null gives <NA>', () => {
		expect(tail(runSnippet(python({ policy: 'zero' }), '2026-12-01'))).toBe(
			'known: 5 of 5\nsum:   8\nmean:  1.6\n'
		);
		expect(tail(runSnippet(python({ policy: 'explicit' }), '2026-12-01'))).toBe(
			'known: 5 of 5\nsum:   8\nmean:  1.6\n'
		);
		const out = runSnippet(python({ policy: 'null' }), '2026-12-01');
		expect(out).toContain('Cincinnati Bengals                     (no row)                  <NA>');
		expect(tail(out)).toBe('known: 3 of 5\nsum:   8\nmean:  2.6666666666666665\n');
	});
});
