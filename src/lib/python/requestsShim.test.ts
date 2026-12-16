// The requests shim in CPython (if python3 is installed): realistic answers from the snapshots.
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { INSTALL_REQUESTS_SHIM, REQUESTS_SHIM, withoutRequestsImports } from './requestsShim.ts';

function hasPython(): boolean {
	try {
		execFileSync('python3', ['--version']);
		return true;
	} catch {
		return false;
	}
}

const SNIPPET = String.raw`
import requests
from requests.exceptions import HTTPError

URL = 'https://en.wikipedia.org/wiki/New_England_Patriots'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project)'}
print(requests.get(URL, timeout=15).status_code)
print(requests.get(URL, headers=HEADERS, timeout=15).status_code)
session = requests.Session()
session.headers.update(HEADERS)
r = session.get(URL, timeout=15)
print(r.ok, 'oldid=' in r.text, 'Bill Belichick' in r.text)
missing = session.get('https://en.wikipedia.org/wiki/Nope')
try:
    missing.raise_for_status()
except HTTPError as e:
    print('HTTPError', e.response.status_code)
try:
    requests.get('https://example.com', headers=HEADERS)
except requests.exceptions.RequestException as e:
    print(type(e).__name__)
`;

describe.skipIf(!hasPython())('requests shim (CPython)', () => {
	it('answers 403 without a User-Agent, serves the chosen day, 404s unknown pages', () => {
		const program = [
			INSTALL_REQUESTS_SHIM,
			'def _read(url):\n    with open(url, encoding="utf-8") as f:\n        return 200, f.read()',
			`_install_requests(${JSON.stringify(REQUESTS_SHIM)}, _read)`,
			"import requests as _rq\n_rq._state.update(base='static/snapshots/', day='2019-09-01')",
			SNIPPET
		].join('\n');
		const out = execFileSync('python3', ['-I', '-c', program], { encoding: 'utf8' });
		expect(out.trim().split('\n')).toEqual([
			'403',
			'200',
			'True True True',
			'HTTPError 404',
			'ConnectionError'
		]);
	});
});

describe('withoutRequestsImports', () => {
	it('hides requests imports from the package loader, nothing else', () => {
		expect(
			withoutRequestsImports(
				'import requests\nfrom requests.exceptions import X\nimport pandas as pd'
			)
		).toBe('\n\nimport pandas as pd');
	});
});
