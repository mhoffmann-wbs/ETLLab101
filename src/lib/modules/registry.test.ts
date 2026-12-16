import { describe, expect, it } from 'vitest';
import { langs } from '#lib/i18n/langs.ts';
import { chapters } from './chapters.ts';
import { loadContent, modules } from './registry.ts';

describe('module registry', () => {
	it('has unique chapter ids numbered 0..n-1', () => {
		expect(new Set(chapters.map((c) => c.id)).size).toBe(chapters.length);
		expect(chapters.map((c) => c.number)).toEqual(chapters.map((_, i) => i));
	});

	it('puts every module in a known chapter', () => {
		const ids = new Set(chapters.map((c) => c.id));
		for (const m of modules) expect(ids.has(m.chapter), `${m.chapter}/${m.slug}`).toBe(true);
	});

	it('has content in every language for every module', async () => {
		for (const m of modules) {
			for (const lang of langs) {
				await expect(loadContent(m, lang)).resolves.toBeTruthy();
			}
		}
	}, 60_000); // compiles every module; slow on CI

	it('content links only to modules and chapters that exist, never from the start of a line', () => {
		const files = import.meta.glob<string>('./*/*/content.*.md', {
			eager: true,
			query: '?raw',
			import: 'default'
		});
		const known = new Set([
			...chapters.map((c) => c.id),
			...modules.map((m) => `${m.chapter}/${m.slug}`)
		]);
		for (const [path, text] of Object.entries(files)) {
			// mdsvex turns a line that starts with a component into a block and splits the paragraph.
			expect(text, path).not.toMatch(/^\s*<ModuleLink/m);
			for (const [, to] of text.matchAll(/<ModuleLink to="([^"]+)"/g)) {
				expect(known.has(to), `${path} → ${to}`).toBe(true);
			}
			// The pages stand on their own: no references to the source notebook.
			expect(text, path).not.toMatch(/notebook/i);
		}
	});
});
