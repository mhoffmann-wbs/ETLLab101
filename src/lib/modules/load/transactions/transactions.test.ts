// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { tableCounts } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	NEW,
	OLD,
	PATRIOTS_STATEMENTS,
	STATEMENT_COUNT,
	STOPS,
	TEAM,
	dropEvent,
	loadDay,
	patriotsWritten,
	prepare
} from './example.ts';
import { python } from './python.ts';

const CLEAN = { teams: 32, conferences: 32, personnel: 57, championships: 32 };
const BEFORE = { teams: 32, conferences: 32, personnel: 32, championships: 31 };

/** The Patriots' values when the first `written` of their three changes are in. */
function expectedPatriots(written: number) {
	return {
		stadium: written >= 1 ? NEW.stadium : OLD.stadium,
		head_coach: written >= 2 ? NEW.head_coach : OLD.head_coach,
		conference_championships:
			written >= 3 ? NEW.conference_championships : OLD.conference_championships
	};
}

describe.each(['sqlite', 'postgres'] as const)('transactions on %s', (dialect) => {
	it('a clean load: 124 statements in table order, the three Patriots changes', async () => {
		const ctx = await nodeContext(dialect);
		await prepare(ctx);
		expect(await tableCounts(ctx.db)).toEqual(BEFORE);
		const r = await loadDay(ctx, false);
		expect(r.statements).toHaveLength(STATEMENT_COUNT);
		expect(r.statements.every((s) => s.ok)).toBe(true);
		const tables = r.statements.map((s) => s.table);
		expect([
			tables[0],
			tables[33],
			tables[34],
			tables[65],
			tables[66],
			tables[97],
			tables[98],
			tables[123]
		]).toEqual([
			'teams',
			'teams',
			'conferences',
			'conferences',
			'personnel',
			'personnel',
			'championships',
			'championships'
		]);
		for (const [table, i] of Object.entries(PATRIOTS_STATEMENTS))
			expect([r.statements[i].table, r.statements[i].team]).toEqual([table, TEAM]);
		expect(r.patriots).toEqual(NEW);
		expect(r.counts).toEqual(CLEAN);
		await ctx.close();
	}, 120_000);

	for (const n of [...STOPS, 10, 80, 110])
		it(`dropped after ${n}: half a load without a transaction, nothing with one; a retry heals both`, async () => {
			for (const transaction of [false, true]) {
				const ctx = await nodeContext(dialect, [dropEvent(n)]);
				await prepare(ctx);
				const r = await loadDay(ctx, transaction);
				const data = r.statements.filter((s) => s.table !== null);
				expect(data.filter((s) => s.ran && s.ok)).toHaveLength(n);
				if (transaction) {
					expect(r.codes).toEqual(['db-dropped', 'rolled-back']);
					expect([r.committed, r.rolledBack]).toEqual([false, true]);
					expect(r.patriots).toEqual(OLD);
					expect(r.counts).toEqual(BEFORE);
				} else {
					expect(r.codes).toEqual(['db-dropped', 'partial-load']);
					expect(r.patriots).toEqual(expectedPatriots(patriotsWritten(n)));
				}
				// The next run, with a connection that holds, into the same database.
				const clean = await nodeContext(dialect);
				const retry = await loadDay({ ...clean, db: ctx.db }, transaction);
				expect(retry.patriots).toEqual(NEW);
				expect(retry.counts).toEqual(CLEAN);
				await clean.close();
				await ctx.close();
			}
		}, 120_000);
});

describe.skipIf(!hasVenvPython())('transactions python', () => {
	const last = (transaction: boolean, stop: number) =>
		runSnippet(python({ transaction, stop })).trim().split('\n');
	it('without a transaction the first statement stays', () => {
		expect(last(false, 1)).toEqual([
			'connection dropped after 1 statements',
			"('Gillette Stadium', 11, 'Jerod Mayo')"
		]);
	});
	it('with a transaction nothing stays', () => {
		expect(last(true, 2)).toEqual([
			'connection dropped after 2 statements -> rolled back',
			"(None, 11, 'Jerod Mayo')"
		]);
	});
	it('a connection that holds commits all three', () => {
		expect(last(true, 3)).toEqual(['committed', "('Gillette Stadium', 12, 'Mike Vrabel')"]);
	});
});
