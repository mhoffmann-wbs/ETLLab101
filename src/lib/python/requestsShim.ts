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
_state = {'base': '', 'day': None, 'index': None, 'api': None, 'read': None}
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
    if '/w/api.php' in url:
        return Response(url, 200, _json.dumps(_api(_api_params(url, params))))
    entry = _snapshot(url)
    if entry is None:
        return Response(url, 404, 'Not Found')
    status, text = _state['read'](_state['base'] + entry['file'])
    return Response(url, status, text)


# The saved MediaWiki API: the same answers as src/lib/etl/sources/wikiApi.ts (wikiApi.test.ts checks it).
_SUPPORTED = (' The saved API answers action=query with prop=revisions (titles, rvprop with content, '
              'rvslots=main) or list=categorymembers (cmtitle=Category:NFL teams, cmlimit 10 or 500), '
              'format=json, formatversion=2.')


def _load_json(file):
    status, text = _state['read'](_state['base'] + file)
    if status != 200:
        raise ConnectionError(f'Could not load {file} ({status})')
    return _json.loads(text)


def _api_index():
    if _state.get('api') is None:
        _state['api'] = _load_json('api/index.json')
    return _state['api']


def _unsupported(info):
    return {'error': {'code': 'etllab101-unsupported', 'info': info + _SUPPORTED}}


def _api_params(url, params):
    from urllib.parse import parse_qsl
    out = dict(parse_qsl(url.split('?', 1)[1])) if '?' in url else {}
    for k, v in (params or {}).items():
        out[k] = '|'.join(map(str, v)) if isinstance(v, (list, tuple)) else str(v)
    return out


def _api_revisions(index, p):
    if 'content' not in p.get('rvprop', '').split('|') or p.get('rvslots') != 'main':
        return _unsupported('This request needs rvprop=…|content and rvslots=main.')
    titles = [t for t in p.get('titles', '').split('|') if t]
    if not titles:
        return _unsupported('No titles given.')
    if len(titles) > 50:
        return _unsupported('At most 50 titles per request.')
    days = sorted(index['revisions'])
    files = index['revisions'].get(_state['day']) or index['revisions'][days[-1]]
    normalized, pages = [], []
    for raw in titles:
        title = raw.replace('_', ' ')
        if title != raw:
            normalized.append({'fromencoded': False, 'from': raw, 'to': title})
        file = files.get(title)
        if file is None:
            pages.append({'ns': 0, 'title': title, 'missing': True})
            continue
        page = _load_json(file)
        page['title'] = title   # today's title in the saved object; on that day it was this one
        pages.append(page)
    pages.sort(key=lambda page: page.get('pageid', float('inf')))
    query = {'normalized': normalized, 'pages': pages} if normalized else {'pages': pages}
    return {'batchcomplete': True, 'query': query}


def _api_categorymembers(index, p):
    members = index['categorymembers']
    if p.get('cmtitle', '').replace('_', ' ') != members['cmtitle']:
        return _unsupported(f"Only {members['cmtitle']} is saved.")
    chain = members['chains'].get(p.get('cmlimit', '10'))
    if chain is None:
        return _unsupported('cmlimit must be 10 or 500.')
    page = next((c for c in chain if c['cmcontinue'] == p.get('cmcontinue')), None)
    if page is None:
        return _unsupported('Unknown cmcontinue value: pass the one from the previous answer.')
    return _load_json(page['file'])


_COMMON = ['action', 'format', 'formatversion']
_ALLOWED = {
    'revisions': _COMMON + ['prop', 'titles', 'rvprop', 'rvslots'],
    'categorymembers': _COMMON + ['list', 'cmtitle', 'cmlimit', 'cmcontinue', 'continue'],
}


def _unknown_param(p, allowed):
    extra = [k for k in p if k not in allowed]
    return _unsupported(f"Not saved with: {', '.join(extra)}.") if extra else None


def _api(p):
    if p.get('format') != 'json' or p.get('formatversion') != '2':
        return _unsupported('Use format=json and formatversion=2.')
    if p.get('action') != 'query':
        return _unsupported('Only action=query is saved.')
    index = _api_index()
    if p.get('prop') == 'revisions' and 'list' not in p:
        return _unknown_param(p, _ALLOWED['revisions']) or _api_revisions(index, p)
    if p.get('list') == 'categorymembers' and 'prop' not in p:
        return _unknown_param(p, _ALLOWED['categorymembers']) or _api_categorymembers(index, p)
    return _unsupported('Only prop=revisions or list=categorymembers is saved.')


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
