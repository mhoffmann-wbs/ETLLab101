/**
 * A stand-in for the `requests` package in the Pyodide worker: Wikipedia URLs are answered from the
 * saved snapshots of one day, so snippets keep realistic `requests.get(url, headers=HEADERS)` code.
 * Like the real site, it answers 403 when the User-Agent is python-requests' default.
 *
 * Pure Python (stdlib only). The host sets `_state['read']` to a function url → (status, text):
 * a synchronous XMLHttpRequest in the worker, a file reader in the test.
 */
export const REQUESTS_SHIM = String.raw`
import json as _json

__version__ = '2.32.3'
_DEFAULT_UA = 'python-requests/' + __version__
_state = {'base': '', 'day': None, 'index': None, 'read': None}
_REASONS = {200: 'OK', 403: 'Forbidden', 404: 'Not Found', 429: 'Too Many Requests',
            500: 'Internal Server Error', 503: 'Service Unavailable'}


class RequestException(IOError):
    def __init__(self, *args, response=None, request=None, **kwargs):
        super().__init__(*args)
        self.response = response
        self.request = request

class HTTPError(RequestException): pass
class ConnectionError(RequestException): pass
class Timeout(RequestException): pass
class ConnectTimeout(ConnectionError, Timeout): pass
class ReadTimeout(Timeout): pass
class TooManyRedirects(RequestException): pass


class Response:
    def __init__(self, url, status_code, text):
        self.url = url
        self.status_code = status_code
        self.text = text
        self.reason = _REASONS.get(status_code, '')
        self.encoding = 'utf-8'
        self.headers = {'Content-Type': 'text/html; charset=UTF-8'}

    @property
    def content(self):
        return self.text.encode('utf-8')

    @property
    def ok(self):
        return self.status_code < 400

    def json(self):
        return _json.loads(self.text)

    def raise_for_status(self):
        if self.status_code >= 400:
            kind = 'Client Error' if self.status_code < 500 else 'Server Error'
            raise HTTPError(f'{self.status_code} {kind}: {self.reason} for url: {self.url}', response=self)

    def __repr__(self):
        return f'<Response [{self.status_code}]>'


def _index():
    if _state['index'] is None:
        status, text = _state['read'](_state['base'] + 'index.json')
        if status != 200:
            raise ConnectionError(f'Could not load the snapshot index ({status})')
        _state['index'] = _json.loads(text)
    return _state['index']


def _snapshot(url):
    days = _index()['days']
    day = next((d for d in days if d['day'] == _state['day']), days[-1])
    clean = url.split('#')[0].split('?')[0].replace('http://', 'https://', 1)
    return day['pages'].get(clean)


def request(method, url, params=None, headers=None, timeout=None, **kwargs):
    if 'wikipedia.org' not in url:
        raise ConnectionError(f'Only saved Wikipedia pages are available in the browser: {url}')
    sent = {k.lower(): v for k, v in (headers or {}).items()}
    if sent.get('user-agent', _DEFAULT_UA).startswith('python-requests'):
        return Response(url, 403, 'Please set a user-agent and respect our robot policy.')
    entry = _snapshot(url)
    if entry is None:
        return Response(url, 404, 'Not Found')
    status, text = _state['read'](_state['base'] + entry['file'])
    return Response(url, status, text)


def get(url, params=None, **kwargs):
    return request('GET', url, params=params, **kwargs)


class Session:
    def __init__(self):
        self.headers = {'User-Agent': _DEFAULT_UA, 'Accept': '*/*'}

    def get(self, url, headers=None, **kwargs):
        merged = dict(self.headers)
        merged.update(headers or {})
        return request('GET', url, headers=merged, **kwargs)

    def mount(self, prefix, adapter):
        pass

    def close(self):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()
`;

/** Registers the shim as `requests` and `requests.exceptions` in sys.modules. */
export const INSTALL_REQUESTS_SHIM = String.raw`
import sys as _sys, types as _types
def _install_requests(source, read):
    module = _types.ModuleType('requests')
    exec(source, module.__dict__)
    module._state['read'] = read
    exceptions = _types.ModuleType('requests.exceptions')
    for name in ('RequestException', 'HTTPError', 'ConnectionError', 'Timeout', 'ConnectTimeout',
                 'ReadTimeout', 'TooManyRedirects'):
        setattr(exceptions, name, getattr(module, name))
    module.exceptions = exceptions
    _sys.modules['requests'] = module
    _sys.modules['requests.exceptions'] = exceptions
`;

/** Snippets import requests, but Pyodide must not download the real package for them. */
export function withoutRequestsImports(code: string): string {
	return code.replace(/^[ \t]*(import requests\b|from requests\b).*$/gm, '');
}
