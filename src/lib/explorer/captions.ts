// The step player's narration: one caption per playback step of a day's run, filled from its Trace.
// Pure, like summary.ts: the player only shows what this returns.

import { tableNames, type DayResult } from '#lib/etl/pipeline.ts';
import type { PipelineConfig, RuleId } from '#lib/etl/types.ts';
import type { Lang } from '#lib/i18n/langs.ts';
import { buildLayout, STEPS, type NodeId } from './layout.ts';
import { signed, stageOf } from './summary.ts';
import { fill, type Text } from './text.ts';

export interface Caption {
	title: string;
	text: string;
	/** The node the inspector shows at this step. */
	focus: NodeId;
}

/**
 * The playback steps the player stops at: one per node the layout shows, at the step that lights
 * it (a node with `step` k is lit from step k + 1, see layout.isLit).
 */
export function playerSteps(config: PipelineConfig): number[] {
	return [...new Set(buildLayout(config).nodes.map((n) => n.step + 1))].sort((a, b) => a - b);
}

const BY_STEP: NodeId[] = ['source', 'fetch', 'extract', 'transform', 'validate', 'load', 'teams'];

/** The node that a playback step lights (the tables light together; the first stands for them). */
export function nodeAtStep(step: number): NodeId {
	return BY_STEP[Math.min(Math.max(step - 1, 0), STEPS.tables)];
}

export function caption(
	step: number,
	result: DayResult,
	previous: DayResult | null,
	dayNumber: number,
	L: Text,
	lang: Lang
): Caption {
	const P = L.player;
	const num = (n: number, digits = 0) =>
		n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { maximumFractionDigits: digits });
	const focus = nodeAtStep(step);
	const title = focus === 'teams' ? P.tables : L.nodes[focus].label;
	const say = (text: string): Caption => ({ title, text, focus });
	const skipped = say(L.inspector.skipped);

	switch (focus) {
		case 'source':
			return say(fill(P.source, { n: dayNumber, day: result.trace.day }));

		case 'fetch': {
			const d = stageOf(result, 'fetch')?.detail;
			if (!d) return skipped;
			const last = d.requests.at(-1)?.attempts.at(-1);
			if (last?.error === 'hang') return say(P.fetchHang);
			const first = d.requests[0];
			if (first && !first.ok) {
				const status = first.attempts.at(-1)?.status;
				return say(fill(P.fetchBlocked, { status: status ?? '–' }));
			}
			const failed = d.requests.filter((r) => !r.ok && !r.cached).length;
			const retried = d.requests.filter((r) => r.ok && r.attempts.length > 1).length;
			return say(
				fill(d.sent === 1 ? P.fetchOne : P.fetch, { sent: num(d.sent), s: num(d.ms / 1000, 1) }) +
					(failed ? fill(P.fetchFailed, { n: num(failed) }) : '') +
					(retried ? fill(P.fetchRetried, { n: num(retried) }) : '')
			);
		}

		case 'extract': {
			const s = stageOf(result, 'extract');
			if (!s?.detail) return skipped;
			const d = s.detail;
			if (!d.tableFound) {
				return say(s.log.some((l) => l.code === 'no-page') ? P.extractNoPage : P.extractNoTable);
			}
			const noInfobox = d.teams.filter((t) => t.fetched && !t.infobox).length;
			const unknown = [...new Set(d.teams.flatMap((t) => t.unknownLabels))];
			const shown = unknown.slice(0, 4).map((l) => `“${l}”`);
			if (unknown.length > 4) shown.push('…');
			return say(
				fill(P.extract, { teams: num(d.teams.length) }) +
					(noInfobox ? fill(P.extractNoInfobox, { n: num(noInfobox) }) : '') +
					(unknown.length
						? fill(P.extractUnknown, { n: num(unknown.length), labels: shown.join(', ') })
						: '')
			);
		}

		case 'transform': {
			const d = stageOf(result, 'transform')?.detail;
			if (!d) return skipped;
			const t = d.tables;
			if (t.teams.length === 0) return say(P.transformEmpty);
			const renamed = d.renamed[0];
			return say(
				fill(P.transform, {
					teams: num(t.teams.length),
					personnel: num(t.personnel.length),
					championships: num(t.championships.length)
				}) +
					(renamed
						? fill(P.transformRenamed, {
								n: num(d.renamed.length),
								from: renamed.from,
								to: renamed.to
							})
						: '')
			);
		}

		case 'validate': {
			const d = stageOf(result, 'validate')?.detail;
			if (!d) return skipped;
			if (d.violations.length === 0) return say(P.validateClean);
			const hits = new Map<RuleId, number>();
			for (const v of d.violations) hits.set(v.rule, (hits.get(v.rule) ?? 0) + 1);
			const rules = [...hits].map(([rule, n]) => `${L.rules[rule]} (${num(n)}×)`).join(', ');
			const tail = d.stopped
				? P.validateStop
				: d.quarantined.length
					? fill(P.validateQuarantine, { n: num(d.quarantined.length) })
					: P.validateWarn;
			return say(fill(P.validate, { n: num(d.violations.length), rules }) + tail);
		}

		case 'load': {
			const s = stageOf(result, 'load');
			if (!s) return skipped;
			if (!s.detail) {
				const code = s.log[0]?.code;
				return say(
					code === 'load-off'
						? P.loadOff
						: code === 'stopped-by-validation'
							? P.loadStopped
							: P.loadNothing
				);
			}
			const d = s.detail;
			// BEGIN / COMMIT / ROLLBACK have no table; every planned statement has one.
			const body = d.statements.filter((x) => x.table !== null);
			const inTransaction = body.length < d.statements.length;
			const dropped = body.findIndex((x) => x.synthetic);
			const failed = body.findIndex((x) => x.ran && !x.ok);
			let text = fill(P.load, { n: num(body.length) });
			if (dropped >= 0) text += fill(P.loadDropped, { i: num(dropped) });
			else if (failed >= 0) {
				const f = body[failed];
				text += fill(P.loadFailed, { i: num(failed + 1), team: f.team ?? f.table, error: f.error });
			}
			if (d.rolledBack) text += P.loadRolledBack;
			else if (!d.committed) text += P.loadPartial;
			else text += inTransaction ? P.loadCommitted : P.loadOk;
			return say(text);
		}

		default: {
			const list = tableNames.map((t) => {
				const n = result.tables[t].rows.length;
				const before = previous ? previous.tables[t].rows.length : 0;
				return fill(P.tableCount, { table: t, n: num(n), delta: signed(lang, n - before) });
			});
			return say(fill(P.tablesLine, { list: list.join(', ') }));
		}
	}
}
