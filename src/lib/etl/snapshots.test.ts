import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import fixtures from './__fixtures__/python.json' with { type: 'json' };

interface PageEntry {
	file: string;
	title: string;
	revision: number | null;
	captured: string;
}
interface Day {
	day: string;
	teams: string[];
	pages: Record<string, PageEntry>;
}

const index: { days: Day[] } = JSON.parse(readFileSync('static/snapshots/index.json', 'utf8'));

describe('snapshots', () => {
	it('every day has 32 teams and the NFL article', () => {
		for (const day of index.days) {
			expect(day.teams, day.day).toHaveLength(32);
			expect(
				day.pages['https://en.wikipedia.org/wiki/National_Football_League'],
				day.day
			).toBeDefined();
		}
	});

	it('every indexed file exists and credits its Wikipedia revision', () => {
		for (const day of index.days) {
			for (const entry of Object.values(day.pages)) {
				const path = `static/snapshots/${entry.file}`;
				expect(existsSync(path), path).toBe(true);
				expect(entry.revision, path).toBeTypeOf('number');
				expect(readFileSync(path, 'utf8')).toContain(`oldid=${entry.revision}`);
			}
		}
	});

	it('the fixtures cover the same days', () => {
		expect(fixtures.days.map((d) => d.day)).toEqual(index.days.map((d) => d.day));
	});
});
