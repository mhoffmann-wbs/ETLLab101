// The four text columns of the `teams` table that the ROBUST pipeline builds on 2026-12-01 (32 teams),
// derived from static/snapshots/2026-12-01/<team page>.html. Wikipedia, CC BY-SA 4.0. The test
// regenerates the rows with runPipeline and compares them. In the whole table exactly one value is
// not plain ASCII: the Kansas City Chiefs' mascot, with three en dashes (U+2013).

export type Encoding = 'utf-8' | 'windows-1252';

/** team_name, city, stadium, mascot ('' where the page has no mascot) */
export const TEAMS: [string, string, string, string][] = [
	['Buffalo Bills', 'Orchard Park', 'Highmark Stadium', 'Billy Buffalo'],
	['Miami Dolphins', 'Miami Gardens', 'Hard Rock Stadium', 'T. D.'],
	['New England Patriots', 'Foxborough', 'Gillette Stadium', 'Pat Patriot'],
	['New York Jets', 'East Rutherford', 'MetLife Stadium', ''],
	[
		'Baltimore Ravens',
		'Baltimore',
		'M&T Bank Stadium',
		'Edgar, Allan, and Poe (costumed mascots) Rise and Conquer (live ravens )'
	],
	['Cincinnati Bengals', 'Cincinnati', 'Paycor Stadium', 'Who Dey'],
	['Cleveland Browns', 'Cleveland', 'Huntington Bank Field', 'Chomps, Brownie the Elf'],
	['Pittsburgh Steelers', 'Pittsburgh', 'Acrisure Stadium', 'Steely McBeam'],
	['Houston Texans', 'Houston', 'Reliant Stadium', 'Toro'],
	['Indianapolis Colts', 'Indianapolis', 'Lucas Oil Stadium', 'Blue'],
	['Jacksonville Jaguars', 'Jacksonville', 'EverBank Stadium', 'Jaxson de Ville'],
	['Tennessee Titans', 'Nashville', 'Nissan Stadium', 'T-Rac'],
	[
		'Denver Broncos',
		'Denver',
		'Empower Field at Mile High',
		'Thunder (live horse) Miles (costume suit)'
	],
	[
		'Kansas City Chiefs',
		'Kansas City',
		'Arrowhead Stadium',
		'Warpaint (1963–1988, 2009–2020) K. C. Wolf (1989–present)'
	],
	['Las Vegas Raiders', 'Paradise', 'Allegiant Stadium', 'Raider Rusher'],
	['Los Angeles Chargers', 'Inglewood', 'SoFi Stadium', ''],
	['Dallas Cowboys', 'Arlington', 'AT&T Stadium', 'Rowdy'],
	['New York Giants', 'East Rutherford', 'MetLife Stadium', ''],
	['Philadelphia Eagles', 'Philadelphia', 'Lincoln Financial Field', 'Swoop'],
	['Washington Commanders', 'Landover', 'Northwest Stadium', 'Major Tuddy'],
	['Chicago Bears', 'Chicago', 'Soldier Field', 'Staley Da Bear'],
	['Detroit Lions', 'Detroit', 'Ford Field', 'Roary the Lion'],
	['Green Bay Packers', 'Green Bay', 'Lambeau Field', ''],
	['Minnesota Vikings', 'Minneapolis', 'U.S. Bank Stadium', 'Viktor the Viking'],
	['Atlanta Falcons', 'Atlanta', 'Mercedes-Benz Stadium', 'Freddie Falcon'],
	['Carolina Panthers', 'Charlotte', 'Bank of America Stadium', 'Sir Purr'],
	['New Orleans Saints', 'New Orleans', 'Caesars Superdome', 'Gumbo, Sir Saint'],
	['Tampa Bay Buccaneers', 'Tampa', 'Raymond James Stadium', 'Captain Fear'],
	['Arizona Cardinals', 'Glendale', 'State Farm Stadium', 'Big Red'],
	['Los Angeles Rams', 'Inglewood', 'SoFi Stadium', 'Rampage'],
	['San Francisco 49ers', 'Santa Clara', "Levi's Stadium", 'Sourdough Sam'],
	['Seattle Seahawks', 'Seattle', 'Lumen Field', 'Blitz, Boom, Taima the Hawk ( Augur buzzard )']
];

export const HEADER = ['team_name', 'city', 'stadium', 'mascot'];
export const CHIEFS = 13;

const quote = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

/** The CSV file as text: header and 32 rows, values with a comma or a quote in double quotes. */
export function csvText(rows: string[][] = TEAMS): string {
	return [HEADER, ...rows].map((r) => r.map(quote).join(',')).join('\n') + '\n';
}

/** Splits CSV text back into rows (handles quoted values). */
export function parseCsv(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = '';
	let quoted = false;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (quoted) {
			if (ch === '"' && text[i + 1] === '"') {
				cell += '"';
				i++;
			} else if (ch === '"') quoted = false;
			else cell += ch;
		} else if (ch === '"') quoted = true;
		else if (ch === ',') {
			row.push(cell);
			cell = '';
		} else if (ch === '\n') {
			row.push(cell);
			rows.push(row);
			row = [];
			cell = '';
		} else cell += ch;
	}
	if (cell || row.length) {
		row.push(cell);
		rows.push(row);
	}
	return rows;
}

// Windows-1252 differs from Latin-1 only in 0x80-0x9F. Only the characters that can occur are listed.
const CP1252_HIGH: Record<string, number> = {
	'€': 0x80,
	'…': 0x85,
	'‘': 0x91,
	'’': 0x92,
	'“': 0x93,
	'”': 0x94,
	'•': 0x95,
	'–': 0x96,
	'—': 0x97,
	'™': 0x99
};

export function encode(text: string, encoding: Encoding): Uint8Array {
	if (encoding === 'utf-8') return new TextEncoder().encode(text);
	return Uint8Array.from(text, (ch) => {
		const code = ch.codePointAt(0)!;
		if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) return code;
		const byte = CP1252_HIGH[ch];
		if (byte === undefined) throw new Error(`U+${code.toString(16)} has no Windows-1252 byte`);
		return byte;
	});
}

/** Invalid UTF-8 becomes U+FFFD here (TextDecoder's default); Python's strict mode raises instead. */
export function decode(bytes: Uint8Array, encoding: Encoding): string {
	return new TextDecoder(encoding).decode(bytes);
}

export interface ByteView {
	hex: string;
	/** Is this byte part of the non-ASCII run? */
	hot: boolean;
}

/** The bytes around the first non-ASCII run (4 ASCII bytes either side), as hex. */
export function bytesAround(bytes: Uint8Array, context = 4): ByteView[] {
	const first = bytes.findIndex((b) => b >= 0x80);
	if (first < 0) return [];
	let last = first;
	while (bytes[last + 1] >= 0x80) last++;
	return Array.from(bytes.slice(first - context, last + 1 + context), (b) => ({
		hex: b.toString(16).toUpperCase().padStart(2, '0'),
		hot: b >= 0x80
	}));
}

export interface Outcome {
	bytes: Uint8Array;
	/** The text as read. */
	text: string;
	rows: string[][];
	/** Rows (without the header) whose values differ from the original. */
	changed: number[];
	total: number;
	/** Is the file readable as it is, i.e. no U+FFFD? */
	replaced: boolean;
	mascot: string;
}

export function roundTrip(saved: Encoding, read: Encoding): Outcome {
	const bytes = encode(csvText(), saved);
	const text = decode(bytes, read);
	const rows = parseCsv(text).slice(1);
	const changed = rows.flatMap((r, i) => (r.some((v, j) => v !== TEAMS[i][j]) ? [i] : []));
	return {
		bytes,
		text,
		rows,
		changed,
		total: rows.length,
		replaced: text.includes('�'),
		mascot: rows[CHIEFS][3]
	};
}
