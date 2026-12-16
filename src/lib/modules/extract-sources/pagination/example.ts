// Members of Category:NFL teams from the saved Wikipedia API (static/snapshots/api/), real answers.
// Wikipedia, CC BY-SA 4.0.

export type Params = Record<string, string>;

export interface Member {
	pageid: number;
	ns: number;
	title: string;
}

export interface Answer {
	continue?: { cmcontinue: string; continue: string };
	query?: { categorymembers: Member[] };
	error?: unknown;
}

export const API = 'https://en.wikipedia.org/w/api.php';

export const baseParams = (pageSize: 10 | 500): Params => ({
	action: 'query',
	list: 'categorymembers',
	cmtitle: 'Category:NFL teams',
	cmlimit: String(pageSize),
	format: 'json',
	formatversion: '2'
});

/** The parameters of the next request, or null when the answer has no `continue` (the last page). */
export function nextParams(prev: Params, answer: Answer): Params | null {
	return answer.continue ? { ...prev, ...answer.continue } : null;
}

export const membersOf = (answer: Answer): Member[] => answer.query?.categorymembers ?? [];

/** All members of the answers; with `onlyArticles` only namespace 0. */
export function collect(answers: Answer[], onlyArticles: boolean): Member[] {
	const all = answers.flatMap(membersOf);
	return onlyArticles ? all.filter((m) => m.ns === 0) : all;
}

export const TEAMS = 32;
export const CATEGORY_TOTAL = 69;

export type Verdict =
	| { kind: 'ok'; teams: number }
	| { kind: 'incomplete'; members: number }
	| { kind: 'categories'; members: number; categories: number };

/** What the collected list is worth once the loop is over. */
export function verdict(members: Member[], finished: boolean): Verdict | null {
	if (!finished) return null;
	const categories = members.filter((m) => m.ns !== 0).length;
	if (categories > 0) return { kind: 'categories', members: members.length, categories };
	if (members.length < TEAMS) return { kind: 'incomplete', members: members.length };
	return { kind: 'ok', teams: members.length };
}

/** A long token shortened for the request log. */
export const shortToken = (t: string, max = 22): string =>
	t.length <= max ? t : `${t.slice(0, 10)}…${t.slice(-8)}`;
