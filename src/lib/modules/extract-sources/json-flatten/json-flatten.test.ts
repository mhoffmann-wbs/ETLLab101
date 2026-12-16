// The claims the lesson text makes about its example.
import { describe, expect, it } from 'vitest';
import { wikiApi } from '#lib/etl/testing.ts';
import { hasVenvPython, runSnippet } from '#lib/python/testing.ts';
import {
	API_PARAMS,
	DAY,
	cellText,
	flatten,
	isNested,
	toTree,
	verdict,
	type Json,
	type RowPer
} from './example.ts';
import { python } from './python.ts';

interface Rev {
	revid: number;
	parentid: number;
	timestamp: string;
	slots: { main: { contentmodel: string; contentformat: string; content: string } };
}
interface Answer {
	batchcomplete: boolean;
	query: { pages: { pageid: number; ns: number; title: string; revisions: Rev[] }[] };
}

const data = (await wikiApi(DAY, API_PARAMS)) as Json;

const REVISION_COLUMNS = [
	'revid',
	'parentid',
	'timestamp',
	'slots.main.contentmodel',
	'slots.main.contentformat',
	'slots.main.content'
];

describe('json-flatten example', () => {
	it('the answer has the structure the lesson shows', () => {
		const a = data as unknown as Answer;
		expect(Object.keys(a)).toEqual(['batchcomplete', 'query']);
		expect(a.batchcomplete).toBe(true);
		expect(a.query.pages.map((p) => [p.pageid, p.ns, p.title])).toEqual([
			[4315, 0, 'Buffalo Bills'],
			[19190, 0, 'Miami Dolphins'],
			[21719, 0, 'New England Patriots'],
			[21721, 0, 'New York Jets']
		]);
		expect(a.query.pages.every((p) => p.revisions.length === 1)).toBe(true);
		const revs = a.query.pages.map((p) => p.revisions[0]);
		expect(revs.map((r) => [r.revid, r.parentid, r.timestamp])).toEqual([
			[1389312872, 1389312820, '2026-12-03T00:59:28Z'],
			[1384535455, 1382669016, '2026-11-08T19:06:44Z'],
			[1388413262, 1386386866, '2026-11-28T02:41:48Z'],
			[1387764494, 1386550124, '2026-11-25T09:44:46Z']
		]);
		expect(Object.keys(revs[0].slots.main)).toEqual(['contentmodel', 'contentformat', 'content']);
		expect(revs[0].slots.main.contentmodel).toBe('wikitext');
		expect(revs[0].slots.main.contentformat).toBe('text/x-wiki');
		expect(revs[0].slots.main.content.startsWith('{{Infobox NFL team\n')).toBe(true);
	});

	it('one row per answer: one row, the pages stay a list of 4 pages in one cell', () => {
		const f = flatten(data, 'answer');
		expect(f.columns).toEqual(['batchcomplete', 'query.pages']);
		expect(f.rows).toHaveLength(1);
		const pages = f.rows[0]['query.pages'];
		expect(isNested(pages)).toBe(true);
		expect(Array.isArray(pages) && pages.length).toBe(4);
		expect(cellText(pages)).toBe('[…]');
	});

	it('one row per page: 4 rows, revisions still a list with one revision each', () => {
		const f = flatten(data, 'page');
		expect(f.columns).toEqual(['pageid', 'ns', 'title', 'revisions']);
		expect(f.rows).toHaveLength(4);
		expect(f.rows.every((r) => isNested(r.revisions))).toBe(true);
		expect(f.rows.map((r) => r.title)).toEqual([
			'Buffalo Bills',
			'Miami Dolphins',
			'New England Patriots',
			'New York Jets'
		]);
	});

	it('one row per revision without meta: 4 rows, 6 columns, no page, row 3 is the Patriots', () => {
		const f = flatten(data, 'revision', false);
		expect(f.columns).toEqual(REVISION_COLUMNS);
		expect(f.rows).toHaveLength(4);
		expect(f.columns).not.toContain('title');
		expect(f.columns).not.toContain('pageid');
		// the only way to tell: the revid belongs to the Patriots page in the original
		expect(f.rows[2].revid).toBe(1388413262);
		expect((data as unknown as Answer).query.pages[2].title).toBe('New England Patriots');
		expect(f.rows.some((r) => f.columns.some((c) => isNested(r[c])))).toBe(false);
	});

	it('with meta: pageid and title come last, 8 columns, nothing nested', () => {
		const f = flatten(data, 'revision', true);
		expect(f.columns).toEqual([...REVISION_COLUMNS, 'pageid', 'title']);
		expect(f.rows).toHaveLength(4);
		expect(f.rows[2].title).toBe('New England Patriots');
		expect(f.rows[2].pageid).toBe(21719);
		expect(f.rows.some((r) => f.columns.some((c) => isNested(r[c])))).toBe(false);
	});

	it('slots.main.content is one column: the content is a string, so the dotted path stops there', () => {
		const f = flatten(data, 'revision');
		expect(typeof f.rows[0]['slots.main.content']).toBe('string');
		expect(f.columns.filter((c) => c.startsWith('slots.main.'))).toHaveLength(3);
		expect(f.columns).not.toContain('slots');
	});

	it('a page with 2 revisions gives 2 rows, each with its own revid and the same pageid and title', () => {
		const two = structuredClone(data) as unknown as Answer;
		const first = two.query.pages[0];
		first.revisions.push({ ...first.revisions[0], revid: 1 });
		const f = flatten(two as unknown as Json, 'revision', true);
		expect(f.rows).toHaveLength(5);
		expect(f.rows.slice(0, 2).map((r) => [r.revid, r.pageid, r.title])).toEqual([
			[1389312872, 4315, 'Buffalo Bills'],
			[1, 4315, 'Buffalo Bills']
		]);
		// per page there are now 2 rows for Buffalo, so rows per page stays 4
		expect(flatten(two as unknown as Json, 'page').rows).toHaveLength(4);
	});

	it('marks the nodes that become rows in the tree', () => {
		const rows = (rowPer: RowPer) => {
			const out: number[] = [];
			const walk = (n: ReturnType<typeof toTree>) => {
				if (n.row !== null) out.push(n.row);
				n.children.forEach(walk);
			};
			walk(toTree(data, rowPer));
			return out;
		};
		expect(rows('answer')).toEqual([1]);
		expect(rows('page')).toEqual([1, 2, 3, 4]);
		expect(rows('revision')).toEqual([1, 2, 3, 4]);
	});

	it('picks the verdict sentence', () => {
		expect(verdict('answer', true)).toBe('answer');
		expect(verdict('page', false)).toBe('page');
		expect(verdict('revision', false)).toBe('lost');
		expect(verdict('revision', true)).toBe('flat');
	});
});

describe.skipIf(!hasVenvPython())('json-flatten python', () => {
	const run = (rowPer: RowPer, keepMeta = false) =>
		runSnippet(python({ rowPer, keepMeta }), DAY).split('\n');

	it('one row per answer', () => {
		const out = run('answer');
		expect(out[0]).toBe("['batchcomplete', 'query.pages']");
		expect(out[1]).toBe('(1, 2)');
		expect(out[3]).toContain("[{'pageid': 4315, 'ns': 0, 'title': ...");
	});

	it('one row per page', () => {
		const out = run('page');
		expect(out[0]).toBe("['pageid', 'ns', 'title', 'revisions']");
		expect(out[1]).toBe('(4, 4)');
		expect(out[5]).toContain('New England Patriots');
		expect(out[5]).toContain("[{'revid': 1388413262");
	});

	it('one row per revision without meta', () => {
		const out = run('revision', false);
		expect(out[0]).toBe(`[${REVISION_COLUMNS.map((c) => `'${c}'`).join(', ')}]`);
		expect(out[1]).toBe('(4, 6)');
		expect(out.join('\n')).not.toContain('Patriots');
		expect(out[5]).toContain('1388413262');
	});

	it('one row per revision with meta: pageid and title come last', () => {
		const out = run('revision', true);
		expect(out[0]).toBe(
			`[${[...REVISION_COLUMNS, 'pageid', 'title'].map((c) => `'${c}'`).join(', ')}]`
		);
		expect(out[1]).toBe('(4, 8)');
		expect(out[5]).toMatch(/1388413262.*21719\s+New England Patriots/);
	});

	it('agrees with flatten on columns and row count', () => {
		for (const [rowPer, keepMeta] of [
			['answer', false],
			['page', false],
			['revision', false],
			['revision', true]
		] as const) {
			const f = flatten(data, rowPer, keepMeta);
			const out = run(rowPer, keepMeta);
			expect(out[0]).toBe(`[${f.columns.map((c) => `'${c}'`).join(', ')}]`);
			expect(out[1]).toBe(`(${f.rows.length}, ${f.columns.length})`);
		}
	});
});
