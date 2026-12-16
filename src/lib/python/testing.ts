// Node-only: runs a Python snippet the way the Python panel does (requests served from the snapshots
// of one day), in the project's .venv (pandas, beautifulsoup4). Never import this from app code.
//
//   describe.skipIf(!hasVenvPython())('python', () => { … runSnippet(code, '2024-09-01') … })

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { INSTALL_REQUESTS_SHIM, REQUESTS_SHIM } from './requestsShim.ts';

const PYTHON = '.venv/bin/python';

/** True when .venv exists with pandas and bs4 (set up as in CLAUDE.md); tests skip otherwise. */
export function hasVenvPython(): boolean {
	if (!existsSync(PYTHON)) return false;
	try {
		execFileSync(PYTHON, ['-c', 'import bs4, pandas']);
		return true;
	} catch {
		return false;
	}
}

/** stdout of `code`, with `requests` answering from static/snapshots/<day>/ (default: latest). */
export function runSnippet(code: string, day = ''): string {
	const program = [
		INSTALL_REQUESTS_SHIM,
		'def _read(url):\n    with open(url, encoding="utf-8") as f:\n        return 200, f.read()',
		`_install_requests(${JSON.stringify(REQUESTS_SHIM)}, _read)`,
		`import requests as _rq\n_rq._state.update(base='static/snapshots/', day=${day ? JSON.stringify(day) : 'None'})`,
		code
	].join('\n');
	return execFileSync(PYTHON, ['-c', program], { encoding: 'utf8', timeout: 60_000 });
}
