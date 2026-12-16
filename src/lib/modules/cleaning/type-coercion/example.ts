// The "Founded" cell of every team infobox as it was on 2026-12-01, footnote markers removed (the
// cell text without its <sup> tags), from static/snapshots/2026-12-01/. Wikipedia, CC BY-SA 4.0.
// type-coercion.test.ts regenerates FOUNDED from the snapshots, so the rows are derived.

export const DAY = '2026-12-01';
/** The year of DAY: the newest founding year the range check accepts. */
export const LAST_YEAR = 2026;
/** The oldest founding year the range check accepts. */
export const FIRST_YEAR = 1890;

export type FoundedRow = readonly [team: string, founded: string];

export const FOUNDED: FoundedRow[] = [
	['Buffalo Bills', 'October 28, 1959 ; 67 years ago ( 1959-10-28 )'],
	['Miami Dolphins', 'August 16, 1965 ; 61 years ago ( 1965-08-16 )'],
	['New England Patriots', 'November 16, 1959 ; 67 years ago ( November 16, 1959 )'],
	['New York Jets', 'August 14, 1959 ; 67 years ago ( August 14, 1959 )'],
	['Baltimore Ravens', 'February 9, 1996 ; 30 years ago ( 1996-02-09 )'],
	['Cincinnati Bengals', 'May 23, 1967 ; 59 years ago ( 1967-05-23 )'],
	['Cleveland Browns', 'June 4, 1944 ; 82 years ago ( 1944-06-04 )'],
	['Pittsburgh Steelers', 'July 8, 1933 ; 93 years ago ( July 8, 1933 )'],
	['Houston Texans', 'October 6, 1999 ; 27 years ago ( 1999-10-06 )'],
	['Indianapolis Colts', 'January 23, 1953 ; 73 years ago ( January 23, 1953 )'],
	['Jacksonville Jaguars', 'November 30, 1993 ; 33 years ago ( 1993-11-30 )'],
	['Tennessee Titans', 'August 14, 1959 ; 67 years ago ( August 14, 1959 )'],
	['Denver Broncos', 'August 14, 1959 ; 67 years ago ( 1959-08-14 )'],
	['Kansas City Chiefs', 'August 14, 1959 ; 67 years ago ( August 14, 1959 )'],
	['Las Vegas Raiders', 'January 30, 1960 ; 66 years ago ( 1960-01-30 )'],
	['Los Angeles Chargers', 'August 14, 1959 ; 67 years ago ( 1959-08-14 )'],
	['Dallas Cowboys', 'January 28, 1960 ; 66 years ago ( 1960-01-28 )'],
	['New York Giants', 'August 1, 1925 ; 101 years ago ( August 1, 1925 )'],
	['Philadelphia Eagles', 'July 8, 1933 ; 93 years ago ( July 8, 1933 )'],
	['Washington Commanders', 'July 9, 1932 ; 94 years ago ( 1932-07-09 )'],
	['Chicago Bears', 'September 17, 1920 ; 106 years ago ( 1920-09-17 )'],
	['Detroit Lions', '1928 ; 98 years ago ( 1928 )'],
	['Green Bay Packers', 'August 11, 1919 ; 107 years ago ( 1919-08-11 )'],
	['Minnesota Vikings', 'January 28, 1960 ; 66 years ago ( January 28, 1960 )'],
	['Atlanta Falcons', 'June 30, 1965 ; 61 years ago ( 1965-06-30 )'],
	['Carolina Panthers', 'October 26, 1993 ; 33 years ago ( 1993-10-26 )'],
	['New Orleans Saints', 'November 1, 1966 ; 60 years ago ( 1966-11-01 )'],
	['Tampa Bay Buccaneers', 'April 24, 1974 ; 52 years ago ( April 24, 1974 )'],
	['Arizona Cardinals', '1898 ; 128 years ago ( 1898 )'],
	['Los Angeles Rams', 'April 11, 1936 ; 90 years ago ( April 11, 1936 )'],
	['San Francisco 49ers', 'June 4, 1944 ; 82 years ago ( 1944-06-04 )'],
	['Seattle Seahawks', 'June 4, 1974 ; 52 years ago ( 1974-06-04 )']
];

/** The ways to turn the text into a year (or a date) the lesson offers, as pandas calls. */
export const parsers = ['astype', 'numeric', 'first', 'four', 'date'] as const;
export type Parser = (typeof parsers)[number];

export const CALLS: Record<Parser, string> = {
	astype: "df['founded'].astype(int)",
	numeric: "pd.to_numeric(df['founded'], errors='coerce')",
	first: String.raw`df['founded'].str.extract(r'(\d+)')[0].astype(int)`,
	four: String.raw`df['founded'].str.extract(r'(\d{4})')[0].astype(int)`,
	date: "pd.to_datetime(df['founded'].str.split(';').str[0].str.strip(), errors='coerce')"
};

/** The dtype pandas gives the result column (datetime64 is [ns] or [us], depending on the pandas version). */
export const DTYPES: Record<Parser, string | null> = {
	astype: null,
	numeric: 'float64',
	first: 'int64',
	four: 'int64',
	date: 'datetime64'
};

const MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];
/** The format pandas infers from the first value ("October 28, 1959"): %B %d, %Y. */
const LONG_DATE = new RegExp(`^(${MONTHS.join('|')}) (\\d{1,2}), (\\d{4})$`);

export interface Parsed {
	team: string;
	founded: string;
	/** The year, the date (YYYY-MM-DD), or null for NaN/NaT. */
	value: number | string | null;
	/** The year the value stands for (the date's year), for the range check. */
	year: number | null;
	/** Where in `founded` the value was read from (regex parsers), [start, end). */
	span: [number, number] | null;
	/** Outside FIRST_YEAR…LAST_YEAR (a missing value is not out of range, it is missing). */
	outOfRange: boolean;
}

export type Outcome =
	{ kind: 'error'; message: string } | { kind: 'ok'; dtype: string; rows: Parsed[] };

function row(team: string, founded: string, value: Parsed['value'], span: Parsed['span']): Parsed {
	const year =
		value === null ? null : typeof value === 'number' ? value : Number(value.slice(0, 4));
	return {
		team,
		founded,
		value,
		year,
		span,
		outOfRange: year !== null && (year < FIRST_YEAR || year > LAST_YEAR)
	};
}

/** What the pandas call gives on these rows. */
export function parse(rows: readonly FoundedRow[], parser: Parser): Outcome {
	if (parser === 'astype') {
		const bad = rows.find(([, f]) => !/^\s*[+-]?\d+\s*$/.test(f));
		if (bad) {
			return {
				kind: 'error',
				message: `ValueError: invalid literal for int() with base 10: '${bad[1]}'`
			};
		}
	}
	const out = rows.map(([team, founded]) => {
		if (parser === 'numeric') {
			const n = /^\s*[+-]?\d+(\.\d*)?\s*$/.test(founded) ? Number(founded) : null;
			return row(team, founded, n, null);
		}
		if (parser === 'first' || parser === 'four') {
			const m = (parser === 'first' ? /\d+/ : /\d{4}/).exec(founded);
			return m
				? row(team, founded, Number(m[0]), [m.index, m.index + m[0].length])
				: row(team, founded, null, null);
		}
		// date: the part before ';', parsed with the format inferred from the first value
		const part = founded.split(';')[0].trim();
		const m = LONG_DATE.exec(part);
		if (!m) return row(team, founded, null, null);
		const month = String(MONTHS.indexOf(m[1]) + 1).padStart(2, '0');
		return row(team, founded, `${m[3]}-${month}-${m[2].padStart(2, '0')}`, [0, part.length]);
	});
	return { kind: 'ok', dtype: DTYPES[parser]!, rows: out };
}

export interface Summary {
	/** Rows with a value (not NaN/NaT). */
	parsed: number;
	missing: number;
	outOfRange: number;
}

export function summarize(rows: Parsed[]): Summary {
	return {
		parsed: rows.filter((r) => r.value !== null).length,
		missing: rows.filter((r) => r.value === null).length,
		outOfRange: rows.filter((r) => r.outOfRange).length
	};
}
