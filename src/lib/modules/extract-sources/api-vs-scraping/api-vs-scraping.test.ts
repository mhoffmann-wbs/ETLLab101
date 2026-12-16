// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { snapshotPage, wikiApi } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	DAYS,
	TEAM,
	URL,
	apiParams,
	changes,
	classFinderFinds,
	cleanWikitext,
	fieldRows,
	pageView,
	summarize,
	teamTitles,
	templateName,
	templateParams,
	wikitextOf,
	wikitextsOf,
	type Day
} from './example.ts';
import { python } from './python.ts';

const wikitext = async (day: Day) => wikitextOf(await wikiApi(day, apiParams(TEAM)))!;
const view = async (day: Day) => pageView(snapshotPage(day, URL), await wikitext(day));
const field = async (day: Day, id: string) => fieldRows(await view(day)).find((r) => r.id === id)!;

describe('api-vs-scraping example', () => {
	it('the HTML labels change on 2026, the API parameters do not', async () => {
		const labels = async (day: Day) =>
			['owner', 'colors', 'head_coach'].map(async (id) => (await field(day, id)).label);
		expect(await Promise.all(await labels('2019-09-01'))).toEqual([
			'Owner(s)',
			'Team colors',
			'Head coach'
		]);
		expect(await Promise.all(await labels('2024-09-01'))).toEqual([
			'Owner(s)',
			'Team colors',
			'Head coach'
		]);
		expect(await Promise.all(await labels('2026-12-01'))).toEqual([
			'Owners',
			'Colors',
			'Head coach'
		]);
		for (const day of DAYS) {
			const names = (await view(day)).params.map(([n]) => n);
			expect(names).toEqual(expect.arrayContaining(['owner', 'colors', 'coach']));
		}
	});

	it('the template is renamed on 2026 only', async () => {
		expect(templateName(await wikitext('2019-09-01'))).toBe('Infobox NFL team');
		expect(templateName(await wikitext('2024-09-01'))).toBe('Infobox NFL team');
		expect(templateName(await wikitext('2026-12-01'))).toBe('Infobox gridiron football team');
	});

	it('changes against the previous day', async () => {
		const [a, b, c] = await Promise.all(DAYS.map(view));
		expect(changes(null, a)).toEqual({ labels: [], params: [], templateChanged: false });
		expect(changes(a, b)).toEqual({ labels: [], params: [], templateChanged: false });
		expect(changes(b, c)).toEqual({
			labels: ['owner', 'colors'],
			params: [],
			templateChanged: true
		});
	});

	it("on 2019 the notebook's class finder finds no infobox, the text finder and the API do", async () => {
		expect(classFinderFinds(snapshotPage('2019-09-01', URL)!)).toBe(false);
		expect(classFinderFinds(snapshotPage('2024-09-01', URL)!)).toBe(true);
		const v = await view('2019-09-01');
		expect(v.rows.length).toBeGreaterThan(0);
		expect(v.template).toBe('Infobox NFL team');
	});

	it('raw values: links and footnotes on 2019', async () => {
		expect((await field('2019-09-01', 'owner')).raw).toBe('[[Robert Kraft]]');
		const colors = (await field('2019-09-01', 'colors')).raw!;
		expect(colors).toContain('<ref>');
		expect(colors).toContain('{{color box|');
		expect(colors).toContain('<br />');
		expect((await field('2019-09-01', 'colors')).cleaned).toBe(
			'Nautical blue, red, New Century silver, white'
		);
		expect((await field('2019-09-01', 'head_coach')).cleaned).toBe('Bill Belichick');
	});

	it('cleaned API values match the HTML text where the page is plain', async () => {
		for (const day of DAYS) {
			for (const id of ['colors', 'head_coach', 'mascot']) {
				const f = await field(day, id);
				expect(f.cleaned).toBe(f.htmlValue);
			}
		}
		const owner = await field('2026-12-01', 'owner');
		expect(owner.raw).toContain('<!--');
		expect(owner.cleaned).toBe('Kraft Group Robert Kraft, Chairman');
		expect(owner.htmlValue).toBe('Kraft Group Robert Kraft, Chairman');
	});

	it('parser details: top-level split, nested templates, multi-line values', () => {
		const w =
			'{{Infobox X\n| a = [[b|c]]\n| e = {{f|g=h}} z\n| list =\n* one\n* two\n| last = 1\n}}\n text | not = a param';
		expect(templateName(w)).toBe('Infobox X');
		expect(templateParams(w)).toEqual([
			['a', '[[b|c]]'],
			['e', '{{f|g=h}} z'],
			['list', '* one\n* two'],
			['last', '1']
		]);
		expect(cleanWikitext('[[a|b]] and [[c]]<ref name="n"/><br />{{t|{{u}}}}!')).toBe('b and c !');
		expect(cleanWikitext("''x''<ref>a</ref><!-- note -->")).toBe('x');
	});

	it('all 32 teams: template names and parameters per day', async () => {
		const summary = async (day: Day) =>
			summarize(wikitextsOf(await wikiApi(day, apiParams(teamTitles(day).join('|')))));
		for (const day of ['2019-09-01', '2024-09-01'] as const) {
			const s = await summary(day);
			expect(s.pages).toBe(32);
			expect(s.templates).toEqual({ 'Infobox NFL team': 32 });
			expect(s.has).toEqual({ owner: 32, coach: 32, colors: 32, city: 32, stadium: 0 });
		}
		const s = await summary('2026-12-01');
		expect(s.pages).toBe(32);
		expect(s.templates).toEqual({ 'Infobox gridiron football team': 14, 'Infobox NFL team': 18 });
		expect(s.has.city).toBe(0);
		expect(s.has.stadium).toBe(32);
		expect(s.has.coach).toBe(32);
		expect(s.has.colors).toBe(32);
		expect(s.has.owner).toBe(32);
	});
});

describe.skipIf(!hasVenvPython())('api-vs-scraping python', () => {
	it('agrees with the TS parser on every day', async () => {
		for (const day of DAYS) {
			const f = (id: string) => field(day, id);
			const [owner, coach, colors] = await Promise.all(['owner', 'head_coach', 'colors'].map(f));
			const out = runSnippet(python({ day }), day).trimEnd().split('\n');
			expect(out).toEqual([
				`template = ${(await view(day)).template}`,
				`owner = ${owner.cleaned}`,
				`coach = ${coach.cleaned}`,
				`colors = ${colors.cleaned}`
			]);
		}
	});

	it('pins the output', () => {
		expect(
			runSnippet(python({ day: '2019-09-01' }), '2019-09-01')
				.trimEnd()
				.split('\n')
		).toEqual([
			'template = Infobox NFL team',
			'owner = Robert Kraft',
			'coach = Bill Belichick',
			'colors = Nautical blue, red, New Century silver, white'
		]);
		expect(
			runSnippet(python({ day: '2026-12-01' }), '2026-12-01')
				.trimEnd()
				.split('\n')
		).toEqual([
			'template = Infobox gridiron football team',
			'owner = Kraft Group Robert Kraft, Chairman',
			'coach = Mike Vrabel',
			'colors = Nautical blue, red, new century silver, white'
		]);
	});
});
