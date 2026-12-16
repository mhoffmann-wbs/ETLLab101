import { describe, expect, it } from 'vitest';
import { langs } from '#lib/i18n/langs.ts';
import { chapters } from './chapters.ts';
import { loadContent, modules } from './registry.ts';

describe('module registry', () => {
	it('has unique chapter ids numbered 0..n-1', () => {
		expect(new Set(chapters.map((c) => c.id)).size).toBe(chapters.length);
		expect(chapters.map((c) => c.number)).toEqual(chapters.map((_, i) => i));
	});

	// Skipped until the first module exists (Phase 4).
	it.skipIf(modules.length === 0)('puts every module in a known chapter', () => {
		const ids = new Set(chapters.map((c) => c.id));
		for (const m of modules) expect(ids.has(m.chapter), `${m.chapter}/${m.slug}`).toBe(true);
	});

	it.skipIf(modules.length === 0)(
		'has content in every language for every module',
		async () => {
			for (const m of modules) {
				for (const lang of langs) {
					await expect(loadContent(m, lang)).resolves.toBeTruthy();
				}
			}
		},
		60_000
	); // compiles every module; slow on CI
});
