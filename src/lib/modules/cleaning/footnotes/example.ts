// The Owner/Owners cell of every team infobox as it was on 2026-12-01, read with
// `td.get_text(' ', strip=True)`, from static/snapshots/2026-12-01/. Wikipedia, CC BY-SA 4.0.
// footnotes.test.ts regenerates OWNERS from the snapshots, so the rows are derived, not hand-edited.

export const DAY = '2026-12-01';

/** One row: team_name and the owner cell's text with the footnote markers still in it. */
export type OwnerRow = readonly [team: string, raw: string];

export const OWNERS: OwnerRow[] = [
	[
		'Buffalo Bills',
		'Terry Pegula Arctos Partners LP Estate of Kim Pegula Carter , McGrady , Altidore et al.'
	],
	['Miami Dolphins', 'Stephen Ross [ 8 ]'],
	['New England Patriots', 'Kraft Group Robert Kraft , Chairman'],
	['New York Jets', 'Woody Johnson and Christopher Johnson'],
	['Baltimore Ravens', 'Steve Bisciotti [ 8 ]'],
	['Cincinnati Bengals', 'Mike Brown'],
	['Cleveland Browns', 'Jimmy Haslam Dee Haslam [ 6 ] [ 7 ]'],
	['Pittsburgh Steelers', 'Rooney family'],
	['Houston Texans', 'Cal McNair'],
	['Indianapolis Colts', 'Carlie Irsay-Gordon'],
	['Jacksonville Jaguars', 'Shahid Khan [ 6 ]'],
	['Tennessee Titans', 'Adams family [ 5 ]'],
	['Denver Broncos', 'Rob Walton [ a ]'],
	['Kansas City Chiefs', 'Hunt family [ 6 ] [ 7 ]'],
	['Las Vegas Raiders', 'Mark Davis [ 6 ] [ 7 ]'],
	['Los Angeles Chargers', 'Dean Spanos'],
	['Dallas Cowboys', 'Jerry Jones'],
	['New York Giants', 'John Mara Steve Tisch'],
	['Philadelphia Eagles', 'Jeffrey Lurie [ 6 ]'],
	['Washington Commanders', 'Josh Harris'],
	['Chicago Bears', 'George McCaskey'],
	['Detroit Lions', 'Sheila Ford Hamp [ 5 ]'],
	['Green Bay Packers', 'Green Bay Packers, Inc. [ a ]'],
	['Minnesota Vikings', 'Zygi Wilf [ 6 ]'],
	['Atlanta Falcons', 'Arthur Blank'],
	['Carolina Panthers', 'David Tepper [ 6 ] [ 7 ]'],
	['New Orleans Saints', 'Gayle Benson [ 6 ] [ 7 ]'],
	['Tampa Bay Buccaneers', 'Glazer family [ a ]'],
	['Arizona Cardinals', 'Michael Bidwill [ 4 ]'],
	['Los Angeles Rams', 'Stan Kroenke [ 7 ] [ 8 ]'],
	['San Francisco 49ers', 'Jed York (Controlling)'],
	['Seattle Seahawks', 'Neeru Khosla [ a ] [ 7 ] [ 8 ]']
];

/**
 * The patterns the lesson offers: the marker as it looks in the browser (`[8]`), with spaces
 * allowed inside, and with letters allowed too (`[ a ]` is a note, not a numbered source).
 */
export const PATTERNS = {
	browser: String.raw`\[\d+\]`,
	spaced: String.raw`\[\s*\d+\s*\]`,
	any: String.raw`\[\s*\w+\s*\]`
} as const;
export type PatternKey = keyof typeof PATTERNS;

/** The tidy-up after removing markers: no space before a comma, none at the ends. */
export function tidy(s: string): string {
	return s.replace(/\s+,/g, ',').trim();
}

export interface Cleaned {
	team: string;
	raw: string;
	/** Where the pattern matched in `raw`: [start, end) pairs. */
	matches: [number, number][];
	/** After removing the matches (and the tidy-up, when on). */
	clean: string;
	/** A marker is left: something like `[ 8 ]` or `[ a ]` is still in the value. */
	dirty: boolean;
	/** The tidy-up changed this value (only counted when it is on). */
	tidied: boolean;
}

/** Any footnote-looking marker, spaced or not: what "still dirty" means. */
const LEFTOVER = /\[\s*\w+\s*\]/;

/** `s.str.replace(PATTERN, '', regex=True)` and, when `withTidy`, the tidy-up. */
export function clean(rows: readonly OwnerRow[], key: PatternKey, withTidy: boolean): Cleaned[] {
	return rows.map(([team, raw]) => {
		const re = new RegExp(PATTERNS[key], 'g');
		const matches: [number, number][] = [...raw.matchAll(re)].map((m) => [
			m.index,
			m.index + m[0].length
		]);
		const removed = raw.replace(re, '');
		const clean = withTidy ? tidy(removed) : removed;
		return {
			team,
			raw,
			matches,
			clean,
			dirty: LEFTOVER.test(clean),
			tidied: withTidy && clean !== removed
		};
	});
}

export interface Summary {
	/** Rows the pattern changed. */
	changed: number;
	/** Rows that still carry a marker. */
	dirty: number;
	/** Rows the tidy-up changed. */
	tidied: number;
}

export function summarize(rows: Cleaned[]): Summary {
	return {
		changed: rows.filter((r) => r.matches.length > 0).length,
		dirty: rows.filter((r) => r.dirty).length,
		tidied: rows.filter((r) => r.tidied).length
	};
}
