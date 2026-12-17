// The claims the lesson text makes about its example, on both engines.
import { describe, expect, it } from 'vitest';
import { runPipeline } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import { REFERENCE } from '#lib/explorer/presets.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	COACHES,
	DAYS,
	MISSED,
	PLANS,
	SAMPLE,
	against,
	planIds,
	runPlan,
	runsOf,
	type Outcome,
	type PlanId
} from './example.ts';
import { python } from './python.ts';

describe.each(['sqlite', 'postgres'] as const)('backfill on %s', (dialect) => {
	const out = {} as Record<PlanId, Outcome>;

	it('runs every plan', async () => {
		const ctx = await nodeContext(dialect);
		for (const id of planIds) out[id] = await runPlan(id, ctx);
		const summary = planIds.map((id) => {
			const o = out[id];
			const a = against(out.onTime, o);
			return [id, o.runs, a.wrong, a.missing, a.extra, o.personnelRows, o.repeats];
		});
		expect(summary).toEqual([
			['onTime', 5, 0, 0, 0, 121, 0],
			['skip', 4, 0, 18, 0, 103, 0],
			['late', 5, 211, 0, 0, 132, 11],
			['lateRerun', 6, 0, 0, 0, 132, 11],
			['rebuild', 9, 0, 0, 0, 121, 0]
		]);
	}, 600000);

	it('skipping the day loses the people only 2022 recorded', () => {
		const lost = against(out.onTime, out.skip).diff.onlyA.map(
			(r) => `${r.team}: ${r.values.head_coach}`
		);
		expect(lost).toContain('Houston Texans: Lovie Smith');
		expect(lost).toContain('Denver Broncos: Nathaniel Hackett');
		expect(lost.some((l) => l.startsWith('New England Patriots'))).toBe(false);
	});

	it('the late backfill writes 2022 over the current tables', () => {
		const cells = against(out.onTime, out.late).diff.cells;
		const by = (t: string) => cells.filter((c) => c.table === t).length;
		expect([by('teams'), by('conferences'), by('championships')]).toEqual([180, 0, 31]);
		expect(cells.filter((c) => c.table === 'teams' && c.column === 'stadium')).toHaveLength(32);
		expect(Number(out.late.seahawksTitles)).toBe(1);
		expect(out.late.patriotsCity).toBeNull();
		const titles = (o: Outcome) =>
			[...o.view.championships.values()].reduce(
				(n, r) => n + Number(r.values.league_championships ?? 0),
				0
			);
		expect([titles(out.onTime), titles(out.late)]).toEqual([111, 86]);
		expect(Number(out.onTime.seahawksTitles)).toBe(2);
		expect(out.onTime.patriotsCity).toBe('Foxborough');
	});

	it('the row inserted last is not the latest one', () => {
		expect(out.late.coachLastInserted).toBe('Bill Belichick');
		expect(out.lateRerun.coachLastInserted).toBe('Bill Belichick');
		for (const id of planIds) expect(out[id].coachLatestDate).toBe('Mike Vrabel');
		expect(out.onTime.coachLastInserted).toBe('Mike Vrabel');
	});

	it('the sample values are what each day reads', async () => {
		const ctx = await nodeContext(dialect);
		for (const day of DAYS) {
			await ctx.db.reset();
			await runPipeline(REFERENCE, day, ctx);
			const q = async (sql: string) => {
				const o = await ctx.db.exec(sql);
				if (!o.ok) throw new Error(o.error);
				return o.results[0].rows[0]?.[0] ?? null;
			};
			expect(
				Number(
					await q(
						`SELECT c.league_championships FROM championships c JOIN teams t ON t.team_id = c.team_id WHERE t.team_name = 'Seattle Seahawks'`
					)
				)
			).toBe(SAMPLE[day].seahawks_titles);
			expect(await q(`SELECT city FROM teams WHERE team_name = 'New England Patriots'`)).toBe(
				SAMPLE[day].patriots_city
			);
			expect(
				await q(
					`SELECT p.head_coach FROM personnel p JOIN teams t ON t.team_id = p.team_id WHERE t.team_name = 'New England Patriots'`
				)
			).toBe(COACHES[day]);
		}
	}, 600000);
});

describe('plans', () => {
	it('lists the runs', () => {
		expect(runsOf('onTime').map((s) => s.day)).toEqual([...DAYS]);
		expect(PLANS.skip.find((s) => s.kind === 'missed')?.day).toBe(MISSED);
	});
});

describe.skipIf(!hasVenvPython())('python', () => {
	it('prints', async () => {
		const late = [DAYS[0], DAYS[1], DAYS[3], DAYS[4], DAYS[2]];
		const a = await runSnippet(python({ order: late, guard: false }), DAYS[4]);
		const b = await runSnippet(python({ order: late, guard: true }), DAYS[4]);
		expect(a).toContain(
			"in the end: {'seahawks_titles': 1, 'patriots_city': None} from 2022-09-01"
		);
		expect(b).toContain('2022-09-01: older than 2026-12-01, the current state is kept');
		expect(b).toContain(
			"in the end: {'seahawks_titles': 2, 'patriots_city': 'Foxborough'} from 2026-12-01"
		);
	});
});
