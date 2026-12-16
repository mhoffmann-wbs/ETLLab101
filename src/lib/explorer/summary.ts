// What each node shows under it for one day's run: a short readout and the status that colours it.
// Pure: it reads the Trace and the tables of the day (and of the day before, for the deltas).

import type { DayResult } from '#lib/etl/pipeline.ts';
import type { StageId, StageRecord, StageStatus } from '#lib/etl/types.ts';
import type { Lang } from '#lib/i18n/langs.ts';
import type { NodeId } from './layout.ts';
import { fill, type Text } from './text.ts';

export function stageOf<I extends StageId>(result: DayResult, id: I) {
	return result.trace.stages.find((s) => s.id === id) as
		Extract<StageRecord, { id: I }> | undefined;
}

/** The status a node is drawn with on this day; null for the source and the tables when untouched. */
export function nodeStatus(id: NodeId, result: DayResult | null): StageStatus | null {
	if (!result) return null;
	switch (id) {
		case 'source':
			return null;
		case 'quarantine': {
			const v = stageOf(result, 'validate');
			if (!v?.detail) return 'skipped';
			return v.detail.quarantined.length ? 'warn' : 'ok';
		}
		case 'teams':
		case 'conferences':
		case 'personnel':
		case 'championships': {
			const load = stageOf(result, 'load');
			return load?.status === 'skipped' ? 'skipped' : (load?.status ?? null);
		}
		default:
			return stageOf(result, id)?.status ?? null;
	}
}

const num = (lang: Lang, n: number, digits = 0) =>
	n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { maximumFractionDigits: digits });

export function signed(lang: Lang, n: number): string {
	return n > 0 ? `+${num(lang, n)}` : n < 0 ? `−${num(lang, -n)}` : '±0';
}

/** One line under the node (two pieces joined by " · "), or null when there is nothing to say. */
export function readout(
	id: NodeId,
	result: DayResult | null,
	previous: DayResult | null,
	L: Text,
	lang: Lang
): string | null {
	if (!result) return null;
	const R = L.readout;
	const join = (...parts: (string | null | false)[]) => parts.filter(Boolean).join(' · ');
	switch (id) {
		case 'source':
			return result.trace.day;
		case 'fetch': {
			const d = stageOf(result, 'fetch')?.detail;
			if (!d) return null;
			const failed = d.requests.filter((r) => !r.ok && !r.cached).length;
			return join(
				fill(d.sent === 1 ? R.request : R.requests, { n: num(lang, d.sent) }),
				failed > 0 && fill(R.failed, { n: num(lang, failed) }),
				fill(R.seconds, { s: num(lang, d.ms / 1000, 1) })
			);
		}
		case 'extract': {
			const s = stageOf(result, 'extract');
			if (!s?.detail) return null;
			if (!s.detail.tableFound) {
				return s.log.some((l) => l.code === 'no-page') ? R.noPage : R.noTable;
			}
			const missing = s.detail.teams.filter((t) => t.fetched && !t.infobox).length;
			return join(
				fill(R.teams, { n: num(lang, s.detail.teams.length) }),
				missing > 0 && fill(R.noInfobox, { n: num(lang, missing) })
			);
		}
		case 'transform': {
			const d = stageOf(result, 'transform')?.detail;
			return d ? fill(R.rows, { n: num(lang, d.tables.teams.length) }) : null;
		}
		case 'validate': {
			const s = stageOf(result, 'validate');
			if (!s?.detail) return null;
			const d = s.detail;
			if (d.violations.length === 0) return R.clean;
			// What was kept out is the quarantine node's readout.
			return d.stopped ? R.stopped : fill(R.warnings, { n: num(lang, d.violations.length) });
		}
		case 'quarantine': {
			const d = stageOf(result, 'validate')?.detail;
			return d ? fill(R.rowCount, { n: num(lang, d.quarantined.length) }) : null;
		}
		case 'load': {
			const s = stageOf(result, 'load');
			if (!s) return null;
			if (!s.detail) {
				const code = s.log[0]?.code;
				return code === 'load-off'
					? R.off
					: code === 'stopped-by-validation'
						? R.stopped
						: R.nothing;
			}
			const d = s.detail;
			return join(
				fill(R.statements, { n: num(lang, d.statements.filter((x) => x.table).length) }),
				d.rolledBack && R.rolledBack,
				!d.committed && !d.rolledBack && R.partial
			);
		}
		default: {
			const n = result.tables[id].rows.length;
			const before = previous ? previous.tables[id].rows.length : 0;
			return fill(R.rowsDelta, { n: num(lang, n), delta: signed(lang, n - before) });
		}
	}
}
