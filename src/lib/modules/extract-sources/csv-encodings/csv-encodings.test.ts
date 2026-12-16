// The claims the lesson text makes about its example.
import { afterAll, describe, expect, it } from 'vitest';
import { ROBUST } from '#lib/etl/config.ts';
import { runPipeline } from '#lib/etl/pipeline.ts';
import { nodeContext } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	CHIEFS,
	TEAMS,
	bytesAround,
	csvText,
	decode,
	encode,
	parseCsv,
	roundTrip
} from './example.ts';
import { python } from './python.ts';

const MASCOT = 'Warpaint (1963–1988, 2009–2020) K. C. Wolf (1989–present)';
const NON_ASCII = /[^ -~\n]/;

describe('data', () => {
	const ready = nodeContext('sqlite');
	afterAll(async () => (await ready).close());

	it('is the teams table of 2026-12-01 and has exactly one non-ASCII value', async () => {
		const ctx = await ready;
		await ctx.db.reset();
		const trace = await runPipeline(ROBUST, '2026-12-01', ctx);
		const t = trace.stages.find((s) => s.id === 'transform')!;
		const teams = (
			t.detail as unknown as { tables: { teams: Record<string, string | number | null>[] } }
		).tables.teams;
		expect(teams).toHaveLength(32);
		expect(TEAMS.map(([name, city, stadium, mascot]) => [name, city, stadium, mascot])).toEqual(
			teams.map((r) => [r.team_name, r.city, r.stadium, r.mascot ?? ''])
		);
		const odd = teams.flatMap((r) =>
			Object.entries(r).filter(([, v]) => typeof v === 'string' && NON_ASCII.test(v))
		);
		expect(odd).toEqual([['mascot', MASCOT]]);
		expect(TEAMS[CHIEFS][0]).toBe('Kansas City Chiefs');
	});
});

describe('csv text', () => {
	it('quotes values with commas and parses back', () => {
		const text = csvText();
		expect(text).toContain(`Kansas City Chiefs,Kansas City,Arrowhead Stadium,"${MASCOT}"`);
		expect(text).toContain('Buffalo Bills,Orchard Park,Highmark Stadium,Billy Buffalo\n');
		expect(parseCsv(text).slice(1)).toEqual(TEAMS);
	});
});

describe('encodings', () => {
	it('the en dash is E2 80 93 in UTF-8 and 96 in Windows-1252', () => {
		const hex = (b: Uint8Array) =>
			bytesAround(b)
				.map((x) => x.hex)
				.join(' ');
		expect(hex(encode(csvText(), 'utf-8'))).toBe('31 39 36 33 E2 80 93 31 39 38 38');
		expect(hex(encode(csvText(), 'windows-1252'))).toBe('31 39 36 33 96 31 39 38 38');
		expect(bytesAround(encode(csvText(), 'utf-8')).filter((b) => b.hot)).toHaveLength(3);
		expect(bytesAround(encode(csvText(), 'windows-1252')).filter((b) => b.hot)).toHaveLength(1);
	});

	it('UTF-8 file is 3 dashes x 3 bytes, the Windows-1252 file 3 x 1 bytes (6 bytes shorter)', () => {
		expect(encode(csvText(), 'utf-8').length - encode(csvText(), 'windows-1252').length).toBe(6);
	});

	it('saved and read the same way: nothing changes', () => {
		for (const e of ['utf-8', 'windows-1252'] as const) {
			const r = roundTrip(e, e);
			expect(r.changed).toEqual([]);
			expect(r.mascot).toBe(MASCOT);
			expect(r.total).toBe(32);
		}
	});

	it('UTF-8 read as Windows-1252: mojibake, one row of 32', () => {
		const r = roundTrip('utf-8', 'windows-1252');
		expect(r.mascot).toBe('Warpaint (1963â€“1988, 2009â€“2020) K. C. Wolf (1989â€“present)');
		expect(r.mascot.startsWith('Warpaint (1963â€“1988, 2009')).toBe(true);
		expect(r.changed).toEqual([CHIEFS]);
		expect(r.total).toBe(32);
		expect(r.replaced).toBe(false);
	});

	it('Windows-1252 read as UTF-8: U+FFFD instead of the dash, one row of 32', () => {
		const r = roundTrip('windows-1252', 'utf-8');
		expect(r.mascot).toBe('Warpaint (1963�1988, 2009�2020) K. C. Wolf (1989�present)');
		expect(r.changed).toEqual([CHIEFS]);
		expect(r.replaced).toBe(true);
	});

	it('strict UTF-8 decoding throws on 0x96', () => {
		const bytes = encode(csvText(), 'windows-1252');
		expect(() => new TextDecoder('utf-8', { fatal: true }).decode(bytes)).toThrow();
		expect(decode(bytes, 'utf-8')).toContain('�');
	});
});

describe.skipIf(!hasVenvPython())('python', () => {
	const run = (saved: 'utf-8' | 'cp1252', read: 'utf-8' | 'cp1252') =>
		runSnippet(python({ saved, read })).trim();

	it('saved and read the same way: the dash survives', () => {
		expect(run('utf-8', 'utf-8')).toBe(MASCOT);
		expect(run('cp1252', 'cp1252')).toBe(MASCOT);
	});
	it('UTF-8 read as cp1252: mojibake', () => {
		expect(run('utf-8', 'cp1252')).toBe(
			'Warpaint (1963â€“1988, 2009â€“2020) K. C. Wolf (1989â€“present)'
		);
	});
	it('cp1252 read as UTF-8: UnicodeDecodeError on byte 0x96', () => {
		expect(run('cp1252', 'utf-8')).toBe('UnicodeDecodeError: invalid start byte 0x96');
	});
});
