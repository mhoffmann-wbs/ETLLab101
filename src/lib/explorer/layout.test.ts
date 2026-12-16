import { describe, expect, it } from 'vitest';
import { cloneConfig, NOTEBOOK, ROBUST } from '#lib/etl/config.ts';
import type { PipelineConfig } from '#lib/etl/types.ts';
import { buildLayout, NODE_H, TABLE_H } from './layout.ts';

function config(change: (c: PipelineConfig) => void = () => {}) {
	const c = cloneConfig(NOTEBOOK);
	change(c);
	return c;
}
const ids = (c: PipelineConfig) => buildLayout(c).nodes.map((n) => n.id);
const edges = (c: PipelineConfig) => buildLayout(c).edges.map((e) => `${e.from}>${e.to}`);

describe('buildLayout', () => {
	it('draws the whole lane and fans the load out to the four tables', () => {
		const c = config();
		expect(ids(c)).toEqual([
			'source',
			'fetch',
			'extract',
			'transform',
			'validate',
			'load',
			'teams',
			'conferences',
			'personnel',
			'championships'
		]);
		expect(edges(c)).toEqual([
			'source>fetch',
			'fetch>extract',
			'extract>transform',
			'transform>validate',
			'validate>load',
			'load>teams',
			'load>conferences',
			'load>personnel',
			'load>championships'
		]);
		expect(buildLayout(c).adders).toEqual([]);
	});

	it('without validation, transform feeds load and a + sits between them', () => {
		const c = config((c) => (c.validate.enabled = false));
		expect(edges(c)).toContain('transform>load');
		const layout = buildLayout(c);
		const [transform, load] = ['transform', 'load'].map((id) =>
			layout.nodes.find((n) => n.id === id)!
		);
		expect(layout.adders).toHaveLength(1);
		expect(layout.adders[0].toggle).toBe('validate');
		expect(layout.adders[0].x).toBeGreaterThan(transform.x);
		expect(layout.adders[0].x).toBeLessThan(load.x);
	});

	it('without load, nothing reaches the tables; with both out, the two + sit side by side', () => {
		const noLoad = config((c) => (c.load.enabled = false));
		expect(edges(noLoad).some((e) => e.startsWith('load'))).toBe(false);
		expect(buildLayout(noLoad).adders.map((a) => a.toggle)).toEqual(['load']);
		expect(buildLayout(noLoad).adders[0].ghost).toBeTruthy();

		const neither = config((c) => {
			c.load.enabled = false;
			c.validate.enabled = false;
		});
		const [a, b] = buildLayout(neither).adders;
		expect(new Set([a.toggle, b.toggle])).toEqual(new Set(['validate', 'load']));
		expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(30);
	});

	it('adds the quarantine node only when a rule quarantines', () => {
		expect(ids(NOTEBOOK)).not.toContain('quarantine');
		expect(ids(ROBUST)).toContain('quarantine');
		expect(edges(ROBUST)).toContain('validate>quarantine');
		const off = cloneConfig(ROBUST);
		off.validate.enabled = false;
		expect(ids(off)).not.toContain('quarantine');
	});

	it('keeps every node inside the view', () => {
		for (const c of [NOTEBOOK, ROBUST, config((c) => (c.validate.enabled = false))]) {
			const { nodes, width, height } = buildLayout(c);
			for (const n of nodes) {
				expect(n.x - 62).toBeGreaterThanOrEqual(0);
				expect(n.x + 62).toBeLessThanOrEqual(width);
				// Tables carry their readout inside; every other node has one line under it.
				const below = n.shape === 'cylinder' ? TABLE_H / 2 : NODE_H / 2 + 24;
				expect(n.y - NODE_H / 2 - 8).toBeGreaterThanOrEqual(0);
				expect(n.y + below).toBeLessThanOrEqual(height);
			}
		}
	});
});
