"""Save historical Wikipedia pages for the NFL pipeline as trimmed snapshots.

For each day in DAYS this fetches the National Football League article and the article of every team listed in its
teams table, as the page looked on that day. The pages come from the Internet Archive's Wayback Machine (raw `id_`
captures), not from the Wikipedia API: the API renders an old revision with *today's* templates, so real label drift
("Owner(s)" -> "Owner", "Team colors" -> "Colors") would disappear.

Each page is trimmed to what the pipeline reads (the teams table, or the infoboxes of a team page) and written to
static/snapshots/<day>/<Page_title>.html. static/snapshots/index.json maps every URL the pipeline may request to its
file and records where the page came from (capture time, Wikipedia revision id) for the CC BY-SA credit.

Raw downloads are cached in .cache/snapshots/, so a re-run only trims again. Delete the cache to fetch again.

    .venv/bin/python scripts/snapshot_wiki.py            # all days
    .venv/bin/python scripts/snapshot_wiki.py 2024-09-01 # one day
"""

import gzip
import json
import re
import sys
import time
from datetime import datetime
from pathlib import Path
from urllib.parse import unquote

import requests
from bs4 import BeautifulSoup, Comment

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'static' / 'snapshots'
CACHE = ROOT / '.cache' / 'snapshots'

# Chosen to show real changes: Oakland -> Las Vegas Raiders (2020), Redskins -> Washington Football Team (2020)
# -> Commanders (2022), coach changes, infobox label drift, and three layouts of the teams table.
DAYS = ['2019-09-01', '2020-09-15', '2022-09-01', '2024-09-01', '2026-12-01']

WIKI = 'https://en.wikipedia.org'
NFL_URL = f'{WIKI}/wiki/National_Football_League'
HEADERS = {'User-Agent': 'ETLLab101-snapshots/1.0 (educational project; one-off historical snapshot)'}
DELAY = 1.5  # seconds between requests to the archive

# Only these survive in a trimmed page; everything else is removed or unwrapped.
DROP_TAGS = ['img', 'style', 'script', 'link', 'meta', 'noscript', 'audio', 'video', 'source', 'map']
KEEP_ATTRS = {'class', 'href', 'rowspan', 'colspan', 'scope', 'title', 'style', 'id'}

session = requests.Session()
session.headers.update(HEADERS)


def title_of(url):
    return unquote(url.rsplit('/wiki/', 1)[1]).replace(' ', '_')


def team_url(team_name):
    """As in the notebook: the URL the pipeline builds from a team name."""
    return f"{WIKI}/wiki/{team_name.replace(' ', '_')}"


def fetch_capture(url, day):
    """The Wayback capture of url closest to day, as (html, capture timestamp). Cached on disk."""
    stamp = day.replace('-', '')
    cache_file = CACHE / day / f'{title_of(url)}.json'
    if cache_file.exists():
        cached = json.loads(cache_file.read_text())
        return cached['html'], cached['captured']

    archive_url = f'https://web.archive.org/web/{stamp}id_/{url}'
    for attempt in range(1, 6):
        try:
            response = session.get(archive_url, timeout=60)
        except (requests.exceptions.Timeout, requests.exceptions.ConnectionError):
            time.sleep(DELAY * 2**attempt)
            continue
        if response.status_code == 429 or response.status_code >= 500:
            time.sleep(DELAY * 2**attempt * 4)
            continue
        response.raise_for_status()
        break
    else:
        raise RuntimeError(f'Giving up on {archive_url}')
    time.sleep(DELAY)

    match = re.search(r'/web/(\d{14})', response.url)
    captured = match.group(1) if match else stamp
    body = response.content
    if body[:2] == b'\x1f\x8b':  # some captures are stored gzipped
        body = gzip.decompress(body)
    html = body.decode('utf-8', 'replace')

    cache_file.parent.mkdir(parents=True, exist_ok=True)
    cache_file.write_text(json.dumps({'url': url, 'captured': captured, 'html': html}))
    return html, captured


def page_meta(html):
    """Wikipedia's own page name and revision id, from the page's config script."""
    name = re.search(r'"wgPageName"\s*:\s*"([^"]+)"', html)
    rev = re.search(r'"wgRevisionId"\s*:\s*(\d+)', html)
    return (json.loads(f'"{name.group(1)}"') if name else None), (int(rev.group(1)) if rev else None)


def find_teams_table(soup):
    """The teams table, found by its content: its caption and layout changed over the years."""
    for table in soup.find_all('table', class_='wikitable'):
        text = table.get_text(' ', strip=True)
        if 'Buffalo Bills' in text and 'Seattle Seahawks' in text and len(table.find_all('tr')) > 30:
            return table
    return None


def build_grid(table):
    """Rows of cells with rowspan/colspan expanded (cell objects, not text)."""
    grid = {}
    rows = table.find_all('tr')
    for r, row in enumerate(rows):
        c = 0
        for cell in row.find_all(['th', 'td']):
            while (r, c) in grid:
                c += 1
            for i in range(int(cell.get('rowspan', 1))):
                for j in range(int(cell.get('colspan', 1))):
                    grid[(r + i, c + j)] = cell
            c += int(cell.get('colspan', 1))
    width = max(c for _, c in grid) + 1
    return [[grid.get((r, c)) for c in range(width)] for r in range(len(rows))]


def team_links(table):
    """(team name, article URL) for every team in the teams table, whatever its layout."""
    grid = build_grid(table)
    header = [cell.get_text(' ', strip=True) if cell else '' for cell in grid[0]]
    col = next(i for i, h in enumerate(header) if re.match(r'(Club|Team)\b', h))
    teams = []
    for row in grid[1:]:
        cell = row[col]
        if cell is None or len({id(c) for c in row}) == 1:  # a conference row spanning the whole table
            continue
        link = cell.find('a', href=re.compile(r'^(/wiki/|https://en\.wikipedia\.org/wiki/)'))
        if not link:
            continue
        name = re.sub(r'\[.*?\]|\*|†', '', cell.get_text(' ', strip=True)).strip()
        href = link['href']
        teams.append((name, href if href.startswith('http') else WIKI + href.split('#')[0]))
    return teams


def clean(node):
    for tag in node.find_all(DROP_TAGS):
        tag.decompose()
    for comment in node.find_all(string=lambda s: isinstance(s, Comment)):
        comment.extract()
    for tag in [node, *node.find_all(True)]:
        tag.attrs = {k: v for k, v in tag.attrs.items() if k in KEEP_ATTRS}
    return node


def trimmed_page(title, parts, credit):
    body = '\n'.join(str(clean(p)) for p in parts)
    heading = title.replace('_', ' ')
    return (
        '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        f'<title>{heading} - Wikipedia</title>\n</head>\n<body>\n<!-- {credit} -->\n'
        f'<h1 id="firstHeading">{heading}</h1>\n'
        f'<div id="mw-content-text"><div class="mw-parser-output">\n{body}\n</div></div>\n</body>\n</html>\n'
    )


def credit_line(page_name, revision, captured):
    when = datetime.strptime(captured, '%Y%m%d%H%M%S').strftime('%Y-%m-%d %H:%M UTC')
    return (
        f'From Wikipedia, "{page_name.replace("_", " ")}", revision {revision} '
        f'({WIKI}/w/index.php?oldid={revision}), as captured by the Internet Archive on {when}. '
        'Text CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). '
        'Trimmed by ETLLab101 to the parts the pipeline reads; images, scripts and styles removed.'
    )


def save(day, url, html, captured, parts, pages, aliases=()):
    page_name, revision = page_meta(html)
    page_name = page_name or title_of(url)
    file = f'{day}/{page_name}.html'
    (OUT / file).parent.mkdir(parents=True, exist_ok=True)
    (OUT / file).write_text(trimmed_page(page_name, parts, credit_line(page_name, revision, captured)))
    entry = {'file': file, 'title': page_name.replace('_', ' '), 'revision': revision, 'captured': captured}
    for u in {url, *aliases}:
        pages[u] = entry
    days_off = abs((datetime.strptime(captured[:8], '%Y%m%d') - datetime.strptime(day, '%Y-%m-%d')).days)
    if days_off > 45:
        print(f'  ! {page_name}: closest capture is {days_off} days from {day}')
    return entry


def snapshot_day(day):
    print(f'== {day}')
    pages = {}
    html, captured = fetch_capture(NFL_URL, day)
    soup = BeautifulSoup(html, 'html.parser')
    table = find_teams_table(soup)
    if table is None:
        raise RuntimeError(f'{day}: no teams table in the NFL article')
    teams = team_links(table)
    if len(teams) != 32:
        raise RuntimeError(f'{day}: found {len(teams)} teams, expected 32: {teams}')
    save(day, NFL_URL, html, captured, [table], pages)

    for name, url in teams:
        html, captured = fetch_capture(url, day)
        soup = BeautifulSoup(html, 'html.parser')
        infoboxes = soup.find_all('table', class_='infobox')
        if not infoboxes:
            print(f'  ! {name}: no infobox')
        # The pipeline builds the URL from the team name; keep it as an alias when it differs from the link.
        entry = save(day, url, html, captured, infoboxes, pages, aliases=[team_url(name)])
        print(f'  {name:<28} {entry["captured"]}  rev {entry["revision"]}')
    return {'day': day, 'teams': [name for name, _ in teams], 'pages': pages}


def main():
    days = sys.argv[1:] or DAYS
    index_file = OUT / 'index.json'
    index = json.loads(index_file.read_text()) if index_file.exists() else {'days': []}
    by_day = {d['day']: d for d in index['days']}
    for day in days:
        by_day[day] = snapshot_day(day)
    index = {
        'source': 'Wikipedia (https://en.wikipedia.org), CC BY-SA 4.0, via the Internet Archive Wayback Machine',
        'days': [by_day[d] for d in sorted(by_day)],
    }
    OUT.mkdir(parents=True, exist_ok=True)
    index_file.write_text(json.dumps(index, indent=1, ensure_ascii=False) + '\n')
    size = sum(f.stat().st_size for f in OUT.rglob('*') if f.is_file())
    print(f'Wrote {index_file.relative_to(ROOT)}; snapshots total {size / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
