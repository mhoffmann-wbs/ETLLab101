// Splits a script into its statements, so the engines can run them one at a time: each statement
// then commits on its own unless a transaction is open (as in psql and the sqlite3 shell), and a run
// can go on after an error. A semicolon ends a statement unless it is inside a string, a quoted
// name, a comment, a PostgreSQL dollar-quoted body or the body of a CREATE TRIGGER (… BEGIN … END).

const TRIGGER = /^\s*CREATE\s+(?:TEMP\s+|TEMPORARY\s+)?TRIGGER\b/i;

/** The statements of `sql`, trimmed, without their final semicolon; comment-only parts are dropped. */
export function splitStatements(sql: string): string[] {
	const out: string[] = [];
	let start = 0;
	let i = 0;
	/** Some code (not only whitespace and comments) since `start`. */
	let code = false;

	const push = (end: number) => {
		if (code) out.push(sql.slice(start, end).trim());
		start = end + 1;
		code = false;
	};

	while (i < sql.length) {
		const c = sql[i];
		const next = sql[i + 1];
		if (c === '-' && next === '-') {
			const end = sql.indexOf('\n', i);
			i = end < 0 ? sql.length : end + 1;
		} else if (c === '/' && next === '*') {
			// PostgreSQL nests block comments.
			let depth = 1;
			i += 2;
			while (i < sql.length && depth > 0) {
				if (sql[i] === '/' && sql[i + 1] === '*') {
					depth++;
					i += 2;
				} else if (sql[i] === '*' && sql[i + 1] === '/') {
					depth--;
					i += 2;
				} else i++;
			}
		} else if (c === "'" || c === '"' || c === '`') {
			// E'…' strings escape with a backslash; every quoted text escapes its quote by doubling it.
			const backslash = c === "'" && /(^|[^\w])[eE]$/.test(sql.slice(Math.max(0, i - 2), i));
			i++;
			while (i < sql.length) {
				if (backslash && sql[i] === '\\') i += 2;
				else if (sql[i] === c && sql[i + 1] === c) i += 2;
				else if (sql[i] === c) break;
				else i++;
			}
			i++;
			code = true;
		} else if (c === '$' && !/[\w$]/.test(sql[i - 1] ?? '')) {
			const tag = /^\$[A-Za-z_]*\$/.exec(sql.slice(i))?.[0];
			if (tag) {
				const end = sql.indexOf(tag, i + tag.length);
				i = end < 0 ? sql.length : end + tag.length;
			} else i++;
			code = true;
		} else if (c === ';') {
			const text = sql.slice(start, i);
			// Inside a trigger body, only the semicolon after its final END ends the statement.
			if (TRIGGER.test(text) && !/\bEND\s*$/i.test(text)) i++;
			else push(i++);
		} else {
			if (!/\s/.test(c)) code = true;
			i++;
		}
	}
	push(sql.length);
	return out;
}
