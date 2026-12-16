// The claims the lesson text makes about its example.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cellText, findTeamInfobox, infoboxRows, teamUrl } from '#lib/etl/extract/team.ts';
import { snapshotPage } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { datasetScript } from '#lib/sql/dataset/index.ts';
import { createNodeEngine } from '#lib/sql/engines/node.ts';
import type { Engine, Runnable } from '#lib/sql/types.ts';
import { DAY, RAW_ROWS, TEAMS, pivotSql, setupSql, summarize } from './example.ts';
import { python } from './python.ts';

const BEFORE = [
	['Buffalo Bills', null, 'Sean McDermott', null],
	['Miami Dolphins', null, 'Mike McDaniel', null],
	['New England Patriots', null, 'Jerod Mayo', null],
	['New York Jets', null, 'Robert Saleh', null]
];
const AFTER = [
	[
		'Buffalo Bills',
		'Terry Pegula Kim Pegula',
		'Sean McDermott',
		'Royal blue, red, gray, white, navy blue'
	],
	['Miami Dolphins', 'Stephen M. Ross', 'Mike McDaniel', 'Aqua, orange, white, marine blue'],
	[
		'New England Patriots',
		'Robert Kraft',
		'Jerod Mayo',
		'Nautical blue, red, new century silver, white'
	],
	[
		'New York Jets',
		'Woody and Christopher Johnson',
		'Robert Saleh',
		'Legacy green, legacy white, legacy black'
	]
];

describe('etl-vs-elt example', () => {
	it('RAW_ROWS are the infobox rows of the four teams on 2024-09-01', () => {
		const rows = TEAMS.flatMap((team) => {
			const infobox = findTeamInfobox(snapshotPage(DAY, teamUrl(team))!, 'class')!;
			return infoboxRows(infobox).map(([label, td]) => [team, label, cellText(td)]);
		});
		expect(RAW_ROWS).toEqual(rows);
		expect(RAW_ROWS).toHaveLength(34);
	});

	it('all four teams use "Owner(s)" and "Team colors", none uses today\'s labels', () => {
		for (const team of TEAMS) {
			const labels = RAW_ROWS.filter((r) => r[0] === team).map((r) => r[1]);
			expect(labels).toContain('Owner(s)');
			expect(labels).toContain('Team colors');
			expect(labels).not.toContain('Owners');
			expect(labels).not.toContain('Colors');
		}
	});
});

describe.each(['postgres', 'sqlite'] as Runnable[])('pivot on %s', (dialect) => {
	let engine: Engine;
	const select = async (fixed: boolean) => {
		const out = await engine.exec(setupSql() + '\n' + pivotSql(fixed));
		if (!out.ok) throw new Error(out.error);
		return out.results.at(-1)!;
	};

	beforeAll(async () => {
		engine = await createNodeEngine(dialect);
		await engine.reset(datasetScript(dialect));
	});
	afterAll(() => engine?.close());

	it('before the fix: owner and colors are NULL for all four teams', async () => {
		const res = await select(false);
		expect(res.columns.map((c) => c.name)).toEqual(['team_name', 'owner', 'head_coach', 'colors']);
		expect(res.rows).toEqual(BEFORE);
		expect(
			summarize(
				res.columns.map((c) => c.name),
				res.rows
			)
		).toEqual({ total: 4, noOwner: 4, noColors: 4 });
	});

	it('after adding "Owner(s)" and "Team colors": every value is there', async () => {
		const res = await select(true);
		expect(res.rows).toEqual(AFTER);
		expect(
			summarize(
				res.columns.map((c) => c.name),
				res.rows
			)
		).toEqual({ total: 4, noOwner: 0, noColors: 0 });
	});

	it('the setup can run again (after Reset or a second run)', async () => {
		await engine.exec(setupSql());
		const res = await select(true);
		expect(res.rows).toHaveLength(4);
	});
});

describe.skipIf(!hasVenvPython())('python snippet', () => {
	const tuples = (rows: unknown[][]) =>
		rows
			.map((r) => `(${r.map((v) => (v === null ? 'None' : pyStr(v as string))).join(', ')})`)
			.join('\n');
	const pyStr = (s: string) => (s.includes("'") ? `"${s}"` : `'${s}'`);

	it('fixed=false matches the SQL panel: owner and colors are None', () => {
		expect(runSnippet(python({ fixed: false }), DAY).trim()).toBe(tuples(BEFORE));
	});
	it('fixed=true matches the SQL panel', () => {
		expect(runSnippet(python({ fixed: true }), DAY).trim()).toBe(tuples(AFTER));
	});
});
