// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { NOTEBOOK } from '#lib/etl/config.ts';
import { extractTeamPage } from '#lib/etl/extract/team.ts';
import { NFL_URL } from '#lib/etl/pipeline.ts';
import { snapshotPage } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DAY,
	TEAM_URL,
	extractPatriots,
	loadPatriots,
	recordSections,
	tableSections,
	transformPatriots
} from './example.ts';
import { python } from './python.ts';

const nfl = () => snapshotPage(DAY, NFL_URL)!;
const team = () => snapshotPage(DAY, TEAM_URL)!;
const extracted = () => extractPatriots(nfl(), team());

describe('what-is-etl example', () => {
	it('extract reads the teams-table row and the team page as they are', () => {
		const e = extracted();
		expect(e.teamsRow).toEqual({
			conference: 'AFC',
			division: 'East',
			team_name: 'New England Patriots'
		});
		expect(e.infobox).toEqual([
			{
				label: 'Founded',
				value: 'November 16, 1959 ; 67 years ago ( November 16, 1959 )',
				field: 'established_year'
			},
			{
				label: 'Stadium',
				value: 'Gillette Stadium Foxborough, Massachusetts',
				field: 'stadium'
			},
			{ label: 'Owners', value: 'Kraft Group Robert Kraft, Chairman', field: 'owner' },
			{ label: 'Head coach', value: 'Mike Vrabel', field: 'head_coach' }
		]);
		const r = e.record;
		expect(r.static).toMatchObject({
			stadium: 'Gillette Stadium',
			city: 'Foxborough',
			state: 'Massachusetts',
			established_year: 1959
		});
		expect(r.personnel).toMatchObject({
			owner: 'Kraft Group Robert Kraft, Chairman',
			head_coach: 'Mike Vrabel',
			extraction_date: '2026-12-01'
		});
		expect(r.championships).toMatchObject({
			league_championships: 6,
			conference_championships: 12,
			division_championships: 23
		});
		expect(recordSections(e).map((s) => s.name)).toEqual([
			'teams_table_row',
			'static',
			'personnel',
			'championships'
		]);
	});

	it('the year 1959 is made in extract, not in transform', () => {
		const page = extractTeamPage(team(), 'New England Patriots', DAY, NOTEBOOK.extract);
		expect(page.static.established_year).toBe(1959);
		const t = transformPatriots(extracted());
		expect(t.teams[0].established_year).toBe(1959);
	});

	it('transform gives one row per table, and the conference comes from the teams table', () => {
		const t = transformPatriots(extracted());
		expect(Object.keys(t)).toEqual(['teams', 'conferences', 'personnel', 'championships']);
		for (const rows of Object.values(t)) expect(rows).toHaveLength(1);
		expect(t.conferences[0]).toEqual({
			conference: 'AFC',
			division: 'East',
			team_name: 'New England Patriots'
		});
		expect(t.teams[0].stadium).toBe('Gillette Stadium');
		expect(t.personnel[0].head_coach).toBe('Mike Vrabel');
		expect(t.championships[0]).toMatchObject({
			league_championships: 6,
			conference_championships: 12,
			division_championships: 23
		});
		const secs = tableSections(t);
		expect(secs.map((s) => s.name)).toEqual(['teams', 'conferences', 'personnel', 'championships']);
		expect(secs[1].columns).toEqual(['conference', 'division', 'team_name']);
		expect(secs[1].rows).toEqual([['AFC', 'East', 'New England Patriots']]);
	});

	it.each(['postgres', 'sqlite', 'mysql'] as const)(
		'load writes 4 statements, one per table, in %s',
		(dialect) => {
			const stmts = loadPatriots(transformPatriots(extracted()), dialect);
			expect(stmts.map((s) => s.table)).toEqual([
				'teams',
				'conferences',
				'personnel',
				'championships'
			]);
			const all = stmts.map((s) => s.sql).join('\n');
			expect(all).toContain("'Gillette Stadium'");
			expect(all).toContain("'Mike Vrabel'");
			expect(all).toContain('1959');
			expect(stmts[3].sql).toContain(
				dialect === 'mysql'
					? '6 AS league_championships, 12 AS conference_championships, 23 AS division_championships'
					: 'SELECT team_id, 6, 12, 23 FROM teams'
			);
			if (dialect === 'mysql') {
				expect(all).toContain('ON DUPLICATE KEY UPDATE');
				expect(all).not.toContain('ON CONFLICT');
				expect(all).toContain("DATE '2026-12-01'");
			} else {
				expect(all).toContain('ON CONFLICT (team_name) DO UPDATE SET');
				expect(all).not.toContain('ON DUPLICATE KEY');
			}
		}
	);

	it('only the dialect part of the SQL changes: the values stay the same', () => {
		const t = transformPatriots(extracted());
		const sql = (d: 'postgres' | 'sqlite' | 'mysql') => loadPatriots(t, d)[0].sql;
		expect(sql('postgres')).toContain('excluded'.toUpperCase() + '.city');
		expect(sql('sqlite')).toContain('excluded.city');
		expect(sql('mysql')).toContain('new.city');
		const values = (s: string) => s.split('\n')[1].replace(/ AS new$/, '');
		expect(values(sql('mysql'))).toBe(values(sql('postgres')));
		expect(values(sql('sqlite'))).toBe(values(sql('postgres')));
	});
});

describe.skipIf(!hasVenvPython())('what-is-etl python', () => {
	it('runs the whole journey for one team', () => {
		expect(runSnippet(python())).toBe(
			"[('New England Patriots', 'Gillette Stadium', 1959)]\n[('Mike Vrabel',)]\n"
		);
	});
});
