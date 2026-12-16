// The one global SQL dialect, persisted in localStorage. Read `dialect.current` in components;
// call `dialect.load()` once on the client (the layout does).
import { isDialect, type Dialect } from './types.ts';

const KEY = 'sql-dialect';
let current = $state<Dialect>('postgres');

export const dialect = {
	get current(): Dialect {
		return current;
	},
	set(value: Dialect) {
		current = value;
		try {
			localStorage.setItem(KEY, value);
		} catch {
			// Storage can be unavailable (private mode); the choice still holds for this page view.
		}
	},
	load() {
		try {
			const stored = localStorage.getItem(KEY);
			if (isDialect(stored)) current = stored;
		} catch {
			// See above.
		}
	}
};
