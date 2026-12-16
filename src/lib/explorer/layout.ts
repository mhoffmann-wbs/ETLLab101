// The Explorer's canvas, as geometry: which nodes the config shows, where they sit, how they connect,
// and where a switched-off piece can be added back. Pure, so it prerenders and is unit-tested.

import { tableNames } from '#lib/etl/pipeline.ts';
import type { PipelineConfig, StageId, TableName } from '#lib/etl/types.ts';

export type LaneId = 'source' | 'fetch' | 'extract' | 'transform' | 'validate' | 'load';
export type NodeId = LaneId | 'quarantine' | TableName;
/** The pieces that can be taken out of the pipeline (✕) and put back (+). */
export type ToggleId = 'validate' | 'load';
export type Category = 'source' | 'step' | 'check' | 'store';
export type Shape = 'rect' | 'hex' | 'stack' | 'cylinder';

export interface CanvasNode {
	id: NodeId;
	/** The stage whose record colours this node (null: the source, coloured by nothing). */
	stage: StageId | null;
	category: Category;
	shape: Shape;
	x: number;
	y: number;
	toggle?: ToggleId;
	/** Playback step at which data arrives here (0 = the source, always there). */
	step: number;
}

export interface CanvasEdge {
	from: NodeId;
	to: NodeId;
	path: string;
	/** Playback step at which data travels along this edge. */
	step: number;
	dashed?: boolean;
}

export interface CanvasAdder {
	toggle: ToggleId;
	x: number;
	y: number;
	/** A faint stand-in connection while the piece is out. */
	ghost?: string;
}

export interface Layout {
	nodes: CanvasNode[];
	edges: CanvasEdge[];
	adders: CanvasAdder[];
	/** Readouts moved sideways because an edge leaves the node from below. */
	summaryDx: Partial<Record<NodeId, number>>;
	width: number;
	height: number;
}

export const VIEW_W = 1080;
export const NODE_W = 112;
export const NODE_H = 54;
export const TABLE_W = 124;
export const TABLE_H = 46;
const LANE_Y = 150;
const LANE_X0 = 70;
const LANE_X1 = 790;
const TABLE_X = 990;
const TABLE_GAP = 64;
const QUARANTINE_Y = 290;
/** Canvas height with and without the quarantine node under the lane. */
const HEIGHT = 350;
const HEIGHT_LANE = 290;

/** Playback steps: data reaches the fetch step at 1, the tables at 6. */
export const STEPS = {
	source: 0,
	fetch: 1,
	extract: 2,
	transform: 3,
	validate: 4,
	load: 5,
	tables: 6
};
export const LAST_STEP = STEPS.tables;

const LANE: { id: LaneId; category: Category; shape: Shape; toggle?: ToggleId }[] = [
	{ id: 'source', category: 'source', shape: 'stack' },
	{ id: 'fetch', category: 'step', shape: 'rect' },
	{ id: 'extract', category: 'step', shape: 'rect' },
	{ id: 'transform', category: 'step', shape: 'rect' },
	{ id: 'validate', category: 'check', shape: 'hex', toggle: 'validate' },
	{ id: 'load', category: 'step', shape: 'rect', toggle: 'load' }
];

export function isOn(toggle: ToggleId, config: PipelineConfig): boolean {
	return config[toggle].enabled;
}

/** Validation keeps rows out only when a rule is set to quarantine. */
export function hasQuarantine(config: PipelineConfig): boolean {
	return config.validate.enabled && Object.values(config.validate.rules).includes('quarantine');
}

const halfW = (n: CanvasNode) => (n.shape === 'cylinder' ? TABLE_W : NODE_W) / 2;
const straight = (a: CanvasNode, b: CanvasNode) =>
	`M${a.x + halfW(a)},${a.y} L${b.x - halfW(b)},${b.y}`;
const curve = (ax: number, ay: number, bx: number, by: number) =>
	`M${ax},${ay} C${ax + 60},${ay} ${bx - 60},${by} ${bx},${by}`;

export function buildLayout(config: PipelineConfig): Layout {
	const visible = LANE.filter((n) => !n.toggle || isOn(n.toggle, config));
	const gap = (LANE_X1 - LANE_X0) / (visible.length - 1);
	const lane: CanvasNode[] = visible.map((n, i) => ({
		...n,
		stage: n.id === 'source' ? null : n.id,
		x: LANE_X0 + i * gap,
		y: LANE_Y,
		step: STEPS[n.id]
	}));
	const tables: CanvasNode[] = tableNames.map((id, i) => ({
		id,
		stage: 'load',
		category: 'store',
		shape: 'cylinder',
		x: TABLE_X,
		y: LANE_Y + (i - (tableNames.length - 1) / 2) * TABLE_GAP,
		step: STEPS.tables
	}));
	const nodes = [...lane, ...tables];
	const edges: CanvasEdge[] = [];
	for (let i = 0; i < lane.length - 1; i++) {
		edges.push({
			from: lane[i].id,
			to: lane[i + 1].id,
			path: straight(lane[i], lane[i + 1]),
			step: lane[i + 1].step
		});
	}

	const adders: CanvasAdder[] = [];
	const summaryDx: Layout['summaryDx'] = {};
	const last = lane[lane.length - 1];
	const load = lane.find((n) => n.id === 'load');
	if (load) {
		for (const t of tables) {
			edges.push({
				from: 'load',
				to: t.id,
				path: curve(load.x + NODE_W / 2, load.y, t.x - TABLE_W / 2, t.y),
				step: STEPS.tables
			});
		}
	}
	// A missing piece sits on the gap where it belongs; two on one gap sit side by side.
	const missing = LANE.filter((n) => n.toggle && !isOn(n.toggle, config)).map((n) => n.toggle!);
	if (missing.length) {
		const transform = lane.find((n) => n.id === 'transform')!;
		const x0 = transform.x + NODE_W / 2;
		const after = lane[lane.indexOf(transform) + 1];
		const x1 = after ? after.x - NODE_W / 2 : TABLE_X - TABLE_W / 2;
		const ghostFrom = last.x + NODE_W / 2;
		missing.forEach((toggle, i) => {
			const onGap = toggle === 'validate' || !after;
			const mid = onGap
				? (x0 + x1) / 2 + (i - (missing.length - 1) / 2) * 30
				: (ghostFrom + TABLE_X - TABLE_W / 2) / 2;
			adders.push({
				toggle,
				x: mid,
				y: LANE_Y,
				ghost:
					toggle === 'load'
						? `M${ghostFrom},${LANE_Y} L${TABLE_X - TABLE_W / 2},${LANE_Y}`
						: undefined
			});
		});
	}
	if (hasQuarantine(config)) {
		const validate = lane.find((n) => n.id === 'validate')!;
		const q: CanvasNode = {
			id: 'quarantine',
			stage: 'validate',
			category: 'store',
			shape: 'stack',
			x: validate.x,
			y: QUARANTINE_Y,
			step: STEPS.load
		};
		nodes.push(q);
		edges.push({
			from: 'validate',
			to: 'quarantine',
			// Off-centre, so the validate readout can stay under the node, left of the arrow.
			path: `M${q.x + 34},${LANE_Y + NODE_H / 2} L${q.x + 34},${QUARANTINE_Y - NODE_H / 2 - 8}`,
			step: STEPS.load,
			dashed: true
		});
		summaryDx.validate = -16;
	}
	return {
		nodes,
		edges,
		adders,
		summaryDx,
		width: VIEW_W,
		height: hasQuarantine(config) ? HEIGHT : HEIGHT_LANE
	};
}

/** A node has data once something arrived over one of its edges (the source always has). */
export function isLit(node: CanvasNode, step: number): boolean {
	return node.step < step || node.step === 0;
}
