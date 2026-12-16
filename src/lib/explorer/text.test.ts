import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getChapter, modules } from '#lib/modules/registry.ts';
import { ruleIds } from '#lib/etl/types.ts';
import { LINKS } from './links.ts';
import { describeLog, logCodes, text } from './text.ts';

function sources(dir: string): string[] {
	return readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		if (statSync(p).isDirectory()) return sources(p);
		return p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : [];
	});
}

function keys(o: object, prefix = ''): string[] {
	return Object.entries(o).flatMap(([k, v]) =>
		v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]
	);
}

describe('Explorer text', () => {
	it('words every log code the engine emits, in both languages', () => {
		const code = sources('src/lib/etl')
			.map((p) => readFileSync(p, 'utf8'))
			.join('\n');
		const emitted = new Set([...code.matchAll(/code: '([a-z-]+)'/g)].map((m) => m[1]));
		for (const c of ['fetch-failed', 'fetch-timeout', 'fetch-hang']) emitted.add(c);
		for (const r of ruleIds) emitted.add(`rule-${r}`);
		expect(new Set(logCodes)).toEqual(emitted);
	});

	it('has the same keys in English and German, none empty except the tables’ how/sub', () => {
		expect(keys(text.de)).toEqual(keys(text.en));
		for (const lang of ['en', 'de'] as const) {
			for (const k of keys(text[lang])) {
				if (/^nodes\.(teams|conferences|personnel|championships)\.(sub|how)$/.test(k)) continue;
				const value = k
					.split('.')
					.reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], text[lang]);
				expect(value, `${lang}: ${k}`).not.toBe('');
			}
		}
	});

	it('fills every placeholder of a log entry', () => {
		const line = describeLog(
			{
				level: 'error',
				code: 'fetch-failed',
				params: {
					url: 'https://en.wikipedia.org/wiki/New_England_Patriots',
					status: 403,
					attempts: 1
				}
			},
			text.en
		);
		expect(line).toBe('New England Patriots: HTTP 403, gave up after 1 attempt(s).');
		const rule = describeLog(
			{
				level: 'warn',
				code: 'rule-championship_range',
				params: {
					team: 'New England Patriots',
					column: 'league_championships',
					value: 62001,
					action: 'warn'
				}
			},
			text.de
		);
		expect(rule).toBe('New England Patriots: league_championships = 62001 (warnen).');
	});

	it('links only to modules and chapters that exist', () => {
		for (const targets of Object.values(LINKS)) {
			for (const to of targets) {
				const [chapter, slug] = to.split('/');
				if (slug)
					expect(
						modules.some((m) => m.chapter === chapter && m.slug === slug),
						to
					).toBe(true);
				else expect(getChapter(chapter), to).toBeTruthy();
			}
		}
	});
});
