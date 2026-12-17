// The claims the lesson text makes about its example.
import { beforeAll, describe, expect, it } from 'vitest';
import { nodeContext, snapshotIndex, snapshotPage } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DAYS,
	STEPS,
	diff,
	fingerprint,
	moved,
	profile,
	referenceRows,
	type Day,
	type Fingerprint,
	type ItemId,
	type Profile
} from './example.ts';
import { python } from './python.ts';

const teamsOf = (day: string) => snapshotIndex.days.find((d) => d.day === day)!.teams;
const fp = {} as Record<Day, Fingerprint>;
const pr = {} as Record<Day, Profile>;
let coachChanges = 0;

beforeAll(async () => {
	const ctx = await nodeContext('sqlite');
	await ctx.db.reset();
	for (const day of DAYS) {
		fp[day] = await fingerprint(teamsOf(day), async (url) => snapshotPage(day, url));
		pr[day] = await profile(day, ctx);
	}
	const [a, b] = [await referenceRows(DAYS[0], ctx), await referenceRows(DAYS[1], ctx)];
	const coach = new Map(a.personnel.map((p) => [p.team_name, p.head_coach]));
	coachChanges = b.personnel.filter(
		(p) => coach.has(p.team_name) && coach.get(p.team_name) !== p.head_coach
	).length;
	await ctx.close();
}, 120_000);

const changed = (i: number) =>
	diff(fp[STEPS[i].from], fp[STEPS[i].to], 32)
		.filter((d) => d.changed)
		.map((d) => d.item);

describe('schema drift', () => {
	it('the shape: quiet, then the class, then table and labels, then caption, header and labels', () => {
		expect(changed(0)).toEqual([]);
		expect(changed(1)).toEqual(['infoboxClass']);
		expect(changed(2)).toEqual(['caption', 'headers', 'labels']);
		expect(changed(3)).toEqual(['caption', 'headers', 'labels']);
	});

	it('2019 → 2020: the shape is quiet although head coaches changed', () => {
		expect(changed(0)).toEqual([]);
		expect(coachChanges).toBeGreaterThanOrEqual(4);
	});

	it('the details the text names', () => {
		expect([fp['2020-09-15'].infoboxClass, fp['2022-09-01'].infoboxClass]).toEqual([0, 32]);
		const d24 = diff(fp['2022-09-01'], fp['2024-09-01'], 32);
		expect(d24[0].to).toBe('National Football League clubs');
		expect(d24[1].added).toEqual(['conference', 'firstseason', 'headcoach']);
		expect(d24[1].removed).toEqual(['coordinates', 'first season', 'head coach']);
		expect(d24[3].added).toEqual(['Website']);
		const d26 = diff(fp['2024-09-01'], fp['2026-12-01'], 32);
		expect(d26[0].to).toBe('National Football League teams');
		expect([d26[1].added, d26[1].removed]).toEqual([['team'], ['club']]);
		expect(d26[3].added).toEqual([
			'Colors',
			'Fight songs',
			'Founded',
			'Headquartered',
			'Owner',
			'Owners',
			'Stadium'
		]);
		expect(d26[3].removed).toEqual(['Chairman', 'Owner(s)', 'Team colors']);
		expect(fp['2026-12-01'].labels).toHaveLength(14);
	});

	it('the profile: website fills on 2024, four columns on 2026; a threshold of 1 sees noise', () => {
		const at = (i: number, t: number) => moved(pr[STEPS[i].from], pr[STEPS[i].to], t);
		expect([0, 1, 2, 3].map((i) => at(i, 8))).toEqual([
			[],
			[],
			['teams.website'],
			['teams.city', 'teams.state', 'teams.stadium', 'teams.established_year']
		]);
		expect(at(0, 1)).toEqual(['teams.mascot', 'personnel.general_manager']);
		expect([
			pr['2022-09-01'].nulls['teams.website'],
			pr['2024-09-01'].nulls['teams.website']
		]).toEqual([32, 1]);
		expect(pr['2024-09-01'].nulls['teams.stadium']).toBe(32);
		expect(pr['2026-12-01'].nulls['teams.stadium']).toBe(0);
		for (const day of DAYS) expect(pr[day].rows).toBe(32);
	});
});

describe.skipIf(!hasVenvPython())('schema drift python', () => {
	const run = (i: number, reliesOn: ItemId[]) => {
		const { from, to } = STEPS[i];
		return runSnippet(python({ from, to, last: fp[from], teams: teamsOf(to), reliesOn }), to)
			.trim()
			.split('\n');
	};
	it('2019 → 2020: the same shape', () => {
		expect(run(0, ['headers', 'labels'])).toEqual([
			'caption        same',
			'headers        same',
			'infobox_class  same',
			'labels         same'
		]);
	}, 60_000);
	it('2024 → 2026: a note for the caption, alarms for headers and labels', () => {
		expect(run(3, ['headers', 'labels'])).toEqual([
			'caption        note',
			'    National Football League clubs -> National Football League teams',
			'headers        ALARM',
			"    new:  ['team']",
			"    gone: ['club']",
			'infobox_class  same',
			'labels         ALARM',
			"    new:  ['Colors', 'Fight songs', 'Founded', 'Headquartered', 'Owner', 'Owners', 'Stadium']",
			"    gone: ['Chairman', 'Owner(s)', 'Team colors']"
		]);
	}, 60_000);
});
