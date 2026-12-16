// The claims the lesson text makes about its example (retries 3, exponential backoff, timeout 15 s).
import { describe, expect, it } from 'vitest';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import { DAY, fetchPage, HANG_MS, seconds, statusKey, type Controls } from './example.ts';
import { python } from './python.ts';

const base: Controls = {
	userAgent: true,
	server: 'normal',
	retries: 3,
	backoff: 'exponential',
	timeoutMs: 15_000
};
const run = async (c: Partial<Controls>) => {
	const r = await fetchPage({ ...base, ...c });
	return { ...r, shape: r.attempts.map((a) => [a.error ?? a.status, a.ms]) };
};

describe('http-requests example', () => {
	it('without a User-Agent: one attempt, 403, no retry, even with retries left', async () => {
		const r = await run({ userAgent: false });
		expect(r.ok).toBe(false);
		expect(r.shape).toEqual([[403, 202]]);
		expect((await run({ userAgent: false, retries: 0 })).shape).toEqual([[403, 202]]);
	});

	it('a normal server answers 200 on the first attempt', async () => {
		const r = await run({});
		expect(r.ok).toBe(true);
		expect(r.shape).toEqual([[200, 406]]);
		expect(r.attempts.every((a) => !a.synthetic)).toBe(true);
	});

	it('a busy server: 429 twice, then 200; waits 1 s, then 2 s; 4.2 s in total', async () => {
		const r = await run({ server: 'busy' });
		expect(r.ok).toBe(true);
		expect(r.shape).toEqual([
			[429, 406],
			[429, 1406],
			[200, 2406]
		]);
		expect(r.attempts.map((a) => a.wait)).toEqual([100, 1100, 2100]);
		expect(r.ms).toBe(4218);
		expect(seconds(r.ms)).toBe('4.2 s');
		expect(seconds(r.ms, ',')).toBe('4,2 s');
	});

	it('a busy server with no retries fails after one 429', async () => {
		const r = await run({ server: 'busy', retries: 0 });
		expect(r.ok).toBe(false);
		expect(r.shape).toEqual([[429, 406]]);
	});

	it('Retry-After 5 s: slower than backoff, still two 429 and a 200; 11.2 s', async () => {
		const r = await run({ server: 'polite' });
		expect(r.ok).toBe(true);
		expect(r.shape).toEqual([
			[429, 406],
			[429, 5406],
			[200, 5406]
		]);
		expect(r.ms).toBe(11218);
		expect(seconds(r.ms)).toBe('11.2 s');
	});

	it('a server that is down: 4 attempts of 503, then give up', async () => {
		const exp = await run({ server: 'down' });
		expect(exp.ok).toBe(false);
		expect(exp.shape).toEqual([
			[503, 406],
			[503, 1406],
			[503, 2406],
			[503, 4406]
		]);
		expect(exp.ms).toBe(8624);
		const fixed = await run({ server: 'down', backoff: 'fixed' });
		expect(fixed.shape.map((s) => s[1])).toEqual([406, 1406, 1406, 1406]);
		expect(fixed.ms).toBe(4624);
		expect(statusKey(exp.attempts[3])).toBe('5xx');
	});

	it('a slow server with a 15 s timeout: timeout, then 200; 16.5 s', async () => {
		const r = await run({ server: 'slow' });
		expect(r.ok).toBe(true);
		expect(r.shape).toEqual([
			['timeout', 15100],
			[200, 1406]
		]);
		expect(r.ms).toBe(16506);
		expect(statusKey(r.attempts[0])).toBe('timeout');
	});

	it('a slow server with no timeout: one hang of 10 minutes, then the run gives up', async () => {
		const r = await run({ server: 'slow', timeoutMs: null });
		expect(r.ok).toBe(false);
		expect(r.hung).toBe(true);
		expect(r.shape).toEqual([['hang', 600100]]);
		expect(HANG_MS).toBe(600_000);
		expect(seconds(HANG_MS)).toBe('10 min');
		expect(statusKey(r.attempts[0])).toBe('timeout');
	});
});

describe.skipIf(!hasVenvPython())('http-requests python', () => {
	it('with a User-Agent: attempt 1 is 200', () => {
		expect(runSnippet(python({ userAgent: true }), DAY)).toBe('attempt 1: 200\npage received\n');
	});

	it('without one: 403, and the loop stops', () => {
		expect(runSnippet(python({ userAgent: false }), DAY)).toBe(
			"attempt 1: 403\n403: retrying won't help\n"
		);
	});
});
