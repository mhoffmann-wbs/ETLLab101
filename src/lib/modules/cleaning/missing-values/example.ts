// The league row of the "Championships" section of every team infobox on two days, read with
// get_text(' ', strip=True), from static/snapshots/2022-09-01/ and 2026-12-01/. Wikipedia,
// CC BY-SA 4.0. null: the section has no row that starts with "League championships" or "Super
// Bowl championships". missing-values.test.ts regenerates LEAGUE_ROWS from the snapshots.

export const DAYS = ['2022-09-01', '2026-12-01'] as const;
export type Day = (typeof DAYS)[number];

export type LeagueRow = readonly [team: string, row: string | null];

export const LEAGUE_ROWS: Record<Day, LeagueRow[]> = {
	'2022-09-01': [
		['Buffalo Bills', 'League championships (2) AFL Championships (2) 1964 , 1965'],
		[
			'Miami Dolphins',
			'League championships (2) Super Bowl championships (2) 1972 ( VII ), 1973 ( VIII )'
		],
		[
			'New England Patriots',
			'League championships (6) Super Bowl championships (6) 2001 ( XXXVI ), 2003 ( XXXVIII ), 2004 ( XXXIX ), 2014 ( XLIX ), 2016 ( LI ), 2018 ( LIII )'
		],
		[
			'New York Jets',
			'League championships (1†) AFL championships (pre-1970 AFL–NFL merger ) (1) 1968 Super Bowl championships (1) 1968 ( III )'
		],
		[
			'Baltimore Ravens',
			'League championships (2) Super Bowl championships (2) 2000 ( XXXV ), 2012 ( XLVII )'
		],
		['Cincinnati Bengals', 'League championships (0)'],
		[
			'Cleveland Browns',
			'League championships (8) AAFC championships (4) 1946 , 1947 , 1948 , 1949 NFL championships (pre-1970 AFL–NFL merger ) (4) 1950 , 1954 , 1955 , 1964'
		],
		[
			'Pittsburgh Steelers',
			'League championships (6) Super Bowl championships (6) 1974 ( IX ), 1975 ( X ), 1978 ( XIII ), 1979 ( XIV ), 2005 ( XL ), 2008 ( XLIII )'
		],
		['Houston Texans', 'League championships (0)'],
		[
			'Indianapolis Colts',
			'League championships (4†) NFL championships (pre-1970 AFL–NFL merger ) (3) 1958 , 1959 , 1968 Super Bowl championships (2) 1970 ( V ), 2006 ( XLI )'
		],
		['Jacksonville Jaguars', 'League championships (0)'],
		[
			'Tennessee Titans',
			'League championships (2) AFL championships (pre-1970 AFL–NFL merger ) (2) 1960 , 1961'
		],
		[
			'Denver Broncos',
			'League championships (3) Super Bowl championships (3) 1997 ( XXXII ), 1998 ( XXXIII ), 2015 ( 50 )'
		],
		[
			'Kansas City Chiefs',
			'League championships (3†) AFL championships (pre-1970 AFL–NFL merger ) (3) 1962 , 1966 , 1969 Super Bowl championships (2) 1969 ( IV ), 2019 ( LIV )'
		],
		[
			'Las Vegas Raiders',
			'League championships (3†) AFL championships (pre-1970 AFL–NFL merger ) (1) 1967 Super Bowl championships (3) 1976 ( XI ), 1980 ( XV ), 1983 ( XVIII )'
		],
		[
			'Los Angeles Chargers',
			'League championships (1) AFL championships (pre-1970 AFL–NFL merger ) (1) 1963'
		],
		[
			'Dallas Cowboys',
			'League championships (5) Super Bowl championships (5) 1971 ( VI ), 1977 ( XII ), 1992 ( XXVII ), 1993 ( XXVIII ), 1995 ( XXX )'
		],
		[
			'New York Giants',
			'League championships (8) NFL championships (pre-1970 AFL–NFL merger ) (4) 1927 , 1934 , 1938 , 1956 Super Bowl championships (4) 1986 ( XXI ), 1990 ( XXV ), 2007 ( XLII ), 2011 ( XLVI )'
		],
		[
			'Philadelphia Eagles',
			'League championships (4) NFL championships (pre-1970 AFL–NFL merger ) (3) 1948 , 1949 , 1960 Super Bowl championships (1) 2017 ( LII )'
		],
		[
			'Washington Commanders',
			'League championships (5) NFL championships (pre-1970 AFL–NFL merger ) (2) 1937 , 1942 Super Bowl championships (3) 1982 ( XVII ), 1987 ( XXII ), 1991 ( XXVI )'
		],
		[
			'Chicago Bears',
			'League championships (9†) Central Illinois Championship 1919 [7] NFL championships (pre-1970 AFL–NFL merger ) (8) 1921 , 1932 , 1933 , 1940 , 1941 , 1943 , 1946 , 1963 Super Bowl championships (1) 1985 ( XX )'
		],
		[
			'Detroit Lions',
			'League championships (4) NFL championships (pre–1970 AFL–NFL merger ) (4) 1935 , 1952 , 1953 , 1957'
		],
		[
			'Green Bay Packers',
			'League championships (13† [10] [11] ) NFL championships (pre-1970 AFL–NFL merger ) (11) 1929 , 1930 , 1931 , 1936 , 1939 , 1944 , 1961 , 1962 , 1965 , 1966 , 1967 Super Bowl championships (4) 1966 ( I ), 1967 ( II ), 1996 ( XXXI ), 2010 ( XLV )'
		],
		[
			'Minnesota Vikings',
			'League championships (0 [a] ) NFL championships (pre-1970 AFL–NFL merger ) (1) 1969'
		],
		['Atlanta Falcons', 'League championships (0)'],
		['Carolina Panthers', 'League championships (0)'],
		['New Orleans Saints', 'League championships (1) Super Bowl championships (1) 2009 ( XLIV )'],
		[
			'Tampa Bay Buccaneers',
			'League championships (2) Super Bowl championships (2) 2002 ( XXXVII ), 2020 ( LV )'
		],
		[
			'Arizona Cardinals',
			'League championships (2) NFL championships (pre-1970 AFL–NFL merger ) (2) 1925 , 1947'
		],
		[
			'Los Angeles Rams',
			'League championships (4) NFL championships (pre-1970 AFL–NFL merger ) (2) 1945 , 1951 Super Bowl championships (2) 1999 ( XXXIV ), 2021 ( LVI )'
		],
		[
			'San Francisco 49ers',
			'League championships (5) Super Bowl championships (5) 1981 ( XVI ), 1984 ( XIX ), 1988 ( XXIII ), 1989 ( XXIV ), 1994 ( XXIX )'
		],
		['Seattle Seahawks', 'League championships (1) Super Bowl championships (1) 2013 ( XLVIII )']
	],
	'2026-12-01': [
		[
			'Buffalo Bills',
			'League championships: 2 AFL championships (pre-1970 AFL–NFL merger ) (2) 1964 , 1965'
		],
		['Miami Dolphins', 'Super Bowl championships : 2 1972 ( VII ), 1973 ( VIII )'],
		[
			'New England Patriots',
			'Super Bowl championships : 6 2001 ( XXXVI ), 2003 ( XXXVIII ), 2004 ( XXXIX ), 2014 ( XLIX ), 2016 ( LI ), 2018 ( LIII )'
		],
		[
			'New York Jets',
			'League championships: 2 AFL championships (pre-1970 AFL–NFL merger ) (1) 1968 Super Bowl championships : 1 1968 ( III )'
		],
		['Baltimore Ravens', 'Super Bowl championships : 2 2000 ( XXXV ), 2012 ( XLVII )'],
		['Cincinnati Bengals', null],
		[
			'Cleveland Browns',
			'League championships: 8 AAFC championships (4) 1946 , 1947 , 1948 , 1949 NFL championships (pre-1970 AFL–NFL merger ) (4) 1950 , 1954 , 1955 , 1964'
		],
		[
			'Pittsburgh Steelers',
			'Super Bowl championships : 6 1974 ( IX ), 1975 ( X ), 1978 ( XIII ), 1979 ( XIV ), 2005 ( XL ), 2008 ( XLIII )'
		],
		['Houston Texans', null],
		[
			'Indianapolis Colts',
			'League championships: 4† NFL championships (pre-1970 AFL–NFL merger ) (3) 1958 , 1959 , 1968 Super Bowl championships : 2 1970 ( V ), 2006 ( XLI ) † – Does not include 1968 NFL championship won during the same season that the Super Bowl was contested'
		],
		['Jacksonville Jaguars', null],
		['Tennessee Titans', 'League championships: 2 AFL championships ( 1960 , 1961 )'],
		['Denver Broncos', 'Super Bowl championships : 3 1997 ( XXXII ), 1998 ( XXXIII ), 2015 ( 50 )'],
		[
			'Kansas City Chiefs',
			'League championships: 5† AFL championships (pre-1970 AFL–NFL merger ) (3) 1962 , 1966 , 1969 Super Bowl championships : 4 1969 ( IV ), 2019 ( LIV ), 2022 ( LVII ), 2023 ( LVIII ) † – Does not include 1966 and 1969 AFL championships won during the same season that the Super Bowl was contested'
		],
		[
			'Las Vegas Raiders',
			'League championships: 3† AFL championships (pre-1970 AFL–NFL merger ): 1 1967 Super Bowl championships : 3 1976 ( XI ), 1980 ( XV ), 1983 ( XVIII ) † – Does not include 1967 AFL championship won during the same season that the Super Bowl was contested'
		],
		[
			'Los Angeles Chargers',
			'League championships: 1 AFL championships (pre-1970 AFL–NFL merger ) (1) 1963'
		],
		[
			'Dallas Cowboys',
			'Super Bowl championships : 5 1971 ( VI ), 1977 ( XII ), 1992 ( XXVII ), 1993 ( XXVIII ), 1995 ( XXX )'
		],
		[
			'New York Giants',
			'League championships: 8 NFL championships (pre-1970 AFL–NFL merger ) (4) 1927 , 1934 , 1938 , 1956 Super Bowl championships : 4 1986 ( XXI ), 1990 ( XXV ), 2007 ( XLII ), 2011 ( XLVI )'
		],
		[
			'Philadelphia Eagles',
			'League championships: 5 NFL championships (pre-1970 AFL–NFL merger ) (3) 1948 , 1949 , 1960 Super Bowl championships : 2 2017 ( LII ), 2024 ( LIX )'
		],
		[
			'Washington Commanders',
			'League championships: 5 Pre-merger NFL championships : 2 1937 , 1942 Super Bowl championships : 3 1982 ( XVII ), 1987 ( XXII ), 1991 ( XXVI )'
		],
		[
			'Chicago Bears',
			'League championships: 9 NFL championships (pre-1970 AFL–NFL merger ) (8) 1921 , 1932 , 1933 , 1940 , 1941 , 1943 , 1946 , 1963 Super Bowl championships : 1 1985 ( XX )'
		],
		[
			'Detroit Lions',
			'League championships: 4 NFL championships (pre–1970 AFL–NFL merger ) (4) 1935 , 1952 , 1953 , 1957'
		],
		[
			'Green Bay Packers',
			'League championships: 13† [ 9 ] [ 10 ] NFL championships (pre-1970 AFL–NFL merger ) (11) 1929 , 1930 , 1931 , 1936 , 1939 , 1944 , 1961 , 1962 , 1965 , 1966 , 1967 Super Bowl championships : 4 1966 ( I ), 1967 ( II ), 1996 ( XXXI ), 2010 ( XLV ) † – Does not include 1966 and 1967 NFL championships won during the same season that the Super Bowl was contested'
		],
		[
			'Minnesota Vikings',
			'League championships: 0† NFL championships (pre-1970 AFL–NFL merger ) (1) 1969 † – Does not include 1969 NFL championship won during the same season that the Super Bowl was contested'
		],
		['Atlanta Falcons', null],
		['Carolina Panthers', null],
		['New Orleans Saints', 'Super Bowl championships : 1 2009 ( XLIV )'],
		['Tampa Bay Buccaneers', 'Super Bowl championships : 2 2002 ( XXXVII ), 2020 ( LV )'],
		[
			'Arizona Cardinals',
			'League championships: 2 NFL championships (pre-1970 AFL–NFL merger ) (2) 1925 , 1947'
		],
		[
			'Los Angeles Rams',
			'League championships: 4 NFL championships (pre-1970 AFL–NFL merger ) (2) 1945 , 1951 Super Bowl championships : 2 1999 ( XXXIV ), 2021 ( LVI )'
		],
		[
			'San Francisco 49ers',
			'Super Bowl championships : 5 1981 ( XVI ), 1984 ( XIX ), 1988 ( XXIII ), 1989 ( XXIV ), 1994 ( XXIX )'
		],
		['Seattle Seahawks', 'Super Bowl championships : 2 2013 ( XLVIII ), 2025 ( LX )']
	]
};

/** What a missing count becomes. */
export const policies = ['zero', 'null', 'explicit'] as const;
export type Policy = (typeof policies)[number];

/** The notebook's pattern: "League championships: 6", else "Super Bowl championships: 6". */
export function readCount(row: string): number | null {
	const m =
		/League championships\s*:\s*(\d+)/.exec(row) ??
		/Super Bowl championships\s*:\s*(\d+)/.exec(row);
	return m ? Number(m[1]) : null;
}

export type Reason = 'read' | 'no-row' | 'unreadable';

export interface Value {
	team: string;
	row: string | null;
	/** What the pattern read; why there is no number when it read nothing. */
	reason: Reason;
	/** league_championships under the policy. */
	value: number | null;
}

/**
 * zero: anything not read is 0 (the notebook). null: anything not read is NULL. explicit: no row
 * means 0 (the page leaves out a title the team never won), a row the pattern cannot read is NULL.
 */
export function apply(rows: readonly LeagueRow[], policy: Policy): Value[] {
	return rows.map(([team, row]) => {
		const read = row === null ? null : readCount(row);
		const reason: Reason = read !== null ? 'read' : row === null ? 'no-row' : 'unreadable';
		let value = read;
		if (reason === 'no-row' && policy !== 'null') value = 0;
		if (reason === 'unreadable' && policy === 'zero') value = 0;
		return { team, row, reason, value };
	});
}

export interface Aggregates {
	/** COUNT(*). */
	teams: number;
	/** COUNT(league_championships): rows that are not NULL. */
	known: number;
	zeros: number;
	/** SUM(league_championships): null when every value is NULL, as in SQL. */
	total: number | null;
	/** AVG(league_championships), over the known rows only. */
	average: number | null;
}

export function aggregate(values: Value[]): Aggregates {
	const known = values.map((v) => v.value).filter((v): v is number => v !== null);
	const total = known.length ? known.reduce((a, b) => a + b, 0) : null;
	return {
		teams: values.length,
		known: known.length,
		zeros: known.filter((v) => v === 0).length,
		total,
		average: total === null ? null : total / known.length
	};
}

const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;

/** Creates and fills `league_counts` with the values of one day and policy. Plain SQL. */
export function setupSql(values: Value[]): string {
	const rows = values
		.map((v) => `  (${quote(v.team)}, ${v.value === null ? 'NULL' : v.value})`)
		.join(',\n');
	return `DROP TABLE IF EXISTS league_counts;
CREATE TABLE league_counts (team_name TEXT, league_championships INTEGER);
INSERT INTO league_counts (team_name, league_championships) VALUES
${rows};`;
}

export const QUERY = `SELECT COUNT(*) AS teams,
  COUNT(league_championships) AS known,
  SUM(league_championships) AS total,
  AVG(league_championships) AS average
FROM league_counts;`;
