"""Save Wikipedia API responses for chapter 2 (APIs, JSON, pagination) next to the HTML snapshots.

1. Wikitext of every team page at the exact revision each HTML snapshot shows (the revision ids in
   static/snapshots/index.json). The API returns the stored source of an old revision unchanged, so unlike rendered
   HTML it is historically exact. Each page object is saved as the API returns it (formatversion=2), with the
   wikitext trimmed to the first `{{Infobox …}}` template: static/snapshots/<day>/api/<Page_title>.json.
2. The members of Category:NFL teams, verbatim, as returned today: with cmlimit=10 (a chain of `continue` pages) and
   with cmlimit=500 (one page): static/snapshots/api/categorymembers/.

static/snapshots/api/index.json records what was fetched, when, and from where (for the CC BY-SA credit). The
Python panel's `requests` shim serves these files for API URLs (see src/lib/python/requestsShim.ts).

Raw responses are cached in .cache/api/, so a re-run only trims again. Delete the cache to fetch again.

    .venv/bin/python scripts/snapshot_api.py
"""

import json
import time
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
SNAPSHOTS = ROOT / 'static' / 'snapshots'
OUT = SNAPSHOTS / 'api'
CACHE = ROOT / '.cache' / 'api'

API = 'https://en.wikipedia.org/w/api.php'
HEADERS = {'User-Agent': 'ETLLab101-snapshots/1.0 (educational project; one-off snapshot)'}
DELAY = 2.0  # seconds between API requests
CATEGORY = 'Category:NFL teams'
CREDIT = 'Wikipedia (https://en.wikipedia.org), CC BY-SA 4.0, via the MediaWiki Action API'

session = requests.Session()
session.headers.update(HEADERS)


def cached_get(name, params):
    """GET the API once; later runs read .cache/api/<name>.json."""
    path = CACHE / f'{name}.json'
    if path.exists():
        return json.loads(path.read_text())
    for attempt in range(5):
        time.sleep(DELAY)
        response = session.get(API, params=params, timeout=30)
        if response.status_code not in (429, 503):
            break
        # Rate limited: wait as long as the server asks (or back off), then try again
        wait = int(response.headers.get('Retry-After', 0)) or 5 * 2**attempt
        print(f'  {response.status_code}, waiting {wait} s')
        time.sleep(wait)
    response.raise_for_status()
    data = response.json()
    CACHE.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False))
    return data


def first_infobox(wikitext):
    """The first {{Infobox …}} template, braces matched; '' if there is none."""
    start = wikitext.find('{{Infobox')
    if start < 0:
        return ''
    depth, i = 0, start
    while i < len(wikitext):
        if wikitext.startswith('{{', i):
            depth += 1
            i += 2
        elif wikitext.startswith('}}', i):
            depth -= 1
            i += 2
            if depth == 0:
                return wikitext[start:i]
        else:
            i += 1
    return wikitext[start:]


def revisions(day):
    """Team pages of one day: {title: revision id}, from the HTML snapshot index."""
    index = json.loads((SNAPSHOTS / 'index.json').read_text())
    entry = next(d for d in index['days'] if d['day'] == day)
    teams = {}
    for url, page in entry['pages'].items():
        if url.endswith('/National_Football_League'):
            continue
        teams[page['title']] = page['revision']
    return teams, [d['day'] for d in index['days']]


def save_revisions(days):
    saved = {}
    for day in days:
        teams, _ = revisions(day)
        ids = sorted(set(teams.values()))
        pages = []
        for n in range(0, len(ids), 50):
            batch = ids[n : n + 50]
            data = cached_get(
                f'revisions-{day}-{n}',
                {
                    'action': 'query',
                    'prop': 'revisions',
                    'revids': '|'.join(map(str, batch)),
                    'rvprop': 'ids|timestamp|content',
                    'rvslots': 'main',
                    'format': 'json',
                    'formatversion': '2',
                },
            )
            pages.extend(data['query']['pages'])
        out = SNAPSHOTS / day / 'api'
        out.mkdir(parents=True, exist_ok=True)
        # Matched by revision id: for a page that was moved later (Oakland Raiders), the API reports today's
        # title. The file is named after the title the snapshot day used; the page object keeps the API's title.
        by_revid = {page['revisions'][0]['revid']: page for page in pages}
        files = {}
        for title, revid in teams.items():
            page = by_revid[revid]
            slot = page['revisions'][0]['slots']['main']
            slot['content'] = first_infobox(slot['content'])
            name = title.replace(' ', '_')
            (out / f'{name}.json').write_text(json.dumps(page, ensure_ascii=False, indent=1) + '\n')
            files[title] = f'{day}/api/{name}.json'
        missing = set(teams) - set(files)
        if missing:
            raise SystemExit(f'{day}: no API page for {sorted(missing)}')
        saved[day] = dict(sorted(files.items()))
        print(day, len(files), 'pages')
    return saved


def save_categorymembers():
    out = OUT / 'categorymembers'
    out.mkdir(parents=True, exist_ok=True)
    chains = {}
    for limit in (10, 500):
        params = {
            'action': 'query',
            'list': 'categorymembers',
            'cmtitle': CATEGORY,
            'cmlimit': str(limit),
            'format': 'json',
            'formatversion': '2',
        }
        chain, cont, n = [], None, 0
        while True:
            data = cached_get(f'categorymembers-{limit}-{n}', {**params, **(cont or {})})
            name = f'cmlimit{limit}-{n}.json'
            (out / name).write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
            chain.append({'cmcontinue': (cont or {}).get('cmcontinue'), 'file': f'api/categorymembers/{name}'})
            if 'continue' not in data:
                break
            cont, n = data['continue'], n + 1
        chains[str(limit)] = chain
        print('categorymembers cmlimit', limit, len(chain), 'pages')
    return chains


def main():
    _, days = revisions('2026-12-01')
    index = {
        'source': CREDIT,
        'api': API,
        'note': (
            'Revisions: the page objects of action=query&prop=revisions (formatversion=2) for the revision ids of '
            'the HTML snapshots, with the wikitext trimmed to the first {{Infobox}} template by ETLLab101. '
            'Category members: complete responses, unchanged.'
        ),
        'captured': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%MZ'),
        'revisions': save_revisions(days),
        'categorymembers': {'cmtitle': CATEGORY, 'chains': save_categorymembers()},
    }
    (OUT / 'index.json').write_text(json.dumps(index, ensure_ascii=False, indent=1) + '\n')


if __name__ == '__main__':
    main()
