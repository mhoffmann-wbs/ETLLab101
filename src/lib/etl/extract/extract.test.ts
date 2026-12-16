// The TS extractors with the NOTEBOOK config must return exactly what the notebook's functions
// returned on the same snapshots (scripts/gen_fixtures.py → __fixtures__/python.json).

import { describe, expect, it } from 'vitest';
import fixtures from '../__fixtures__/python.json' with { type: 'json' };
import { NOTEBOOK, ROBUST } from '../config.ts';
import { loadDay, parseHtml } from '../testing.ts';
import { extractTeamPage, teamUrl } from './team.ts';
import { extractTeamsTable } from './teamsTable.ts';

describe.each(fixtures.days.map((d) => [d.day, d] as const))(
	'%s matches the notebook',
	(day, fixture) => {
		const { pages } = loadDay(day);

		it('teams table', () => {
			const doc = parseHtml(pages['https://en.wikipedia.org/wiki/National_Football_League']);
			const result = extractTeamsTable(doc, NOTEBOOK.extract);
			expect(result.rows).toEqual(fixture.teams_table);
			expect(result.log.some((l) => l.code === 'table-not-found')).toBe(
				(fixture.log as string[]).includes('Error: Could not find the NFL teams table on the page.')
			);
		});

		it('every team page: static, personnel, championships', () => {
			for (const team of fixture.teams) {
				const html = pages[teamUrl(team.team_name)];
				const result = extractTeamPage(
					html ? parseHtml(html) : null,
					team.team_name,
					day,
					NOTEBOOK.extract
				);
				expect(result.static, team.team_name).toEqual(team.static);
				expect(result.personnel, team.team_name).toEqual(team.personnel);
				expect(result.championships, team.team_name).toEqual(team.championships);
				expect(result.infobox, team.team_name).toBe(
					!(fixture.log as string[]).includes(`Could not find infobox for ${team.team_name}`)
				);
			}
		});
	}
);

describe('the robust extractors', () => {
	it('find all 32 teams with conference and division on every day', () => {
		for (const { day } of fixtures.days) {
			const { pages } = loadDay(day);
			const doc = parseHtml(pages['https://en.wikipedia.org/wiki/National_Football_League']);
			const { rows } = extractTeamsTable(doc, ROBUST.extract);
			expect(rows, day).toHaveLength(32);
			for (const row of rows) {
				expect(row.conference, day).toMatch(
					/^(AFC|NFC|American Football Conference|National Football Conference)$/
				);
				expect(row.division, day).toMatch(/^(East|North|South|West)$/);
				expect(pages[teamUrl(row.team_name!)], `${day} ${row.team_name}`).toBeDefined();
			}
		}
	});

	it('read the 2019 Patriots infobox: Owner(s), head coach and 6 league titles from "(6)"', () => {
		const { pages } = loadDay('2019-09-01');
		const page = parseHtml(pages[teamUrl('New England Patriots')]);
		const result = extractTeamPage(page, 'New England Patriots', '2019-09-01', ROBUST.extract);
		expect(result.infobox).toBe(true);
		expect(result.personnel).toMatchObject({ owner: 'Robert Kraft', head_coach: 'Bill Belichick' });
		expect(result.championships).toMatchObject({
			league_championships: 6,
			conference_championships: 11,
			division_championships: 20
		});
	});

	it('glued text reproduces the 62001 bug', () => {
		const { pages } = loadDay('2026-12-01');
		const page = parseHtml(pages[teamUrl('New England Patriots')]);
		const glued = { ...NOTEBOOK.extract, textMode: 'glued' as const };
		const result = extractTeamPage(page, 'New England Patriots', '2026-12-01', glued);
		expect(result.championships.league_championships).toBe(62001);
	});
});
