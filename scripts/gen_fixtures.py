"""Run the notebook's reference extractors on every snapshot and save what they return.

The output, src/lib/etl/__fixtures__/python.json, is what the TypeScript ETL engine must reproduce. Run it after
scripts/snapshot_wiki.py or after a change to scripts/etl_reference.py:

    .venv/bin/python scripts/gen_fixtures.py

For each snapshot day it records:
- `teams_table`: get_nfl_teams_from_wiki() rows (empty when the notebook can't find the table that day),
- `teams`: for every team of that day, get_static_team_data / get_personnel_data / get_championship_data,
- `log`: what the functions printed, in order (warnings like "Could not find infobox ...").
"""

import contextlib
import io
import json
from datetime import datetime
from pathlib import Path

import requests
from bs4 import BeautifulSoup

import etl_reference as ref

ROOT = Path(__file__).resolve().parent.parent
SNAPSHOTS = ROOT / 'static' / 'snapshots'
OUT = ROOT / 'src' / 'lib' / 'etl' / '__fixtures__' / 'python.json'


def snapshot_fetcher(pages):
    """A fetch_soup that serves the saved snapshot of a URL, or fails like a 404."""

    def fetch_soup(url):
        entry = pages.get(url)
        if entry is None:
            response = requests.Response()
            response.status_code, response.url = 404, url
            raise requests.exceptions.HTTPError(f'404 Client Error: Not Found for url: {url}', response=response)
        return BeautifulSoup((SNAPSHOTS / entry['file']).read_text(), 'html.parser')

    return fetch_soup


def fixed_clock(day):
    """Stands in for datetime, so extraction_date is the snapshot day."""

    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime.strptime(day, '%Y-%m-%d')

    return Clock


def records(df):
    return [{k: (None if v != v else v) for k, v in row.items()} for row in df.to_dict('records')]  # NaN -> None


def run_day(entry):
    day = entry['day']
    ref.fetch_soup = snapshot_fetcher(entry['pages'])
    ref.datetime = fixed_clock(day)
    log = io.StringIO()
    with contextlib.redirect_stdout(log):
        table = records(ref.get_nfl_teams_from_wiki())
        names = list(dict.fromkeys(entry['teams'] + [r['team_name'] for r in table if r['team_name']]))
        teams = [
            {
                'team_name': name,
                'static': ref.get_static_team_data(name),
                'personnel': ref.get_personnel_data(name),
                'championships': ref.get_championship_data(name),
            }
            for name in names
        ]
    return {'day': day, 'teams_table': table, 'teams': teams, 'log': log.getvalue().splitlines()}


def main():
    index = json.loads((SNAPSHOTS / 'index.json').read_text())
    days = [run_day(entry) for entry in index['days']]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({'generated_by': 'scripts/gen_fixtures.py', 'days': days}, indent=1, ensure_ascii=False) + '\n')
    for d in days:
        missing = {
            field: sum(1 for t in d['teams'] if t[part][field] is None)
            for part, field in [('static', 'established_year'), ('static', 'colors'), ('personnel', 'owner'),
                                ('personnel', 'head_coach'), ('championships', 'league_championships')]
        }
        print(f"{d['day']}: table rows {len(d['teams_table']):>2}, teams {len(d['teams'])}, None counts {missing}")
    print(f'Wrote {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
