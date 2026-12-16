import type { Policy } from './example.ts';

export interface Params {
	policy: Policy;
}

/** The teams the snippet fetches: a read count, a missing row on 2026, and the Vikings' 0†. */
export const PY_TEAMS = [
	'New England Patriots',
	'New York Jets',
	'Cincinnati Bengals',
	'Houston Texans',
	'Minnesota Vikings'
];

const FILL: Record<Policy, string> = {
	zero: `    return 0                    # nothing read: count it as 0`,
	null: `    return None                 # nothing read: unknown`,
	explicit: `    if row is None:
        return 0                # no row: the page leaves out titles a team never won
    return None                 # a row we cannot read: unknown`
};

export const python = ({ policy }: Params) => `import re
import requests
import pandas as pd
from bs4 import BeautifulSoup

BASE = 'https://en.wikipedia.org/wiki/'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}
TEAMS = ${JSON.stringify(PY_TEAMS).replaceAll('"', "'").replaceAll(',', ', ')}


def league_row(team):
    """The text of the league row in the Championships section, or None if there is none."""
    html = requests.get(BASE + team.replace(' ', '_'), headers=HEADERS, timeout=15).text
    infobox = BeautifulSoup(html, 'html.parser').find('table', class_='infobox')
    header = infobox.find('th', string='Championships')
    for tr in header.find_parent('tr').find_next_siblings('tr'):
        if tr.find('th') and not tr.find('td'):     # the next section starts
            break
        text = tr.get_text(' ', strip=True)
        if re.match(r'(League|Super Bowl) championships', text):
            return text
    return None


def league_championships(row):
    for title in ['League championships', 'Super Bowl championships']:
        match = re.search(title + r'\\s*:\\s*(\\d+)', row or '')
        if match:
            return int(match.group(1))
${FILL[policy]}


rows = [league_row(t) for t in TEAMS]
df = pd.DataFrame({
    'team_name': TEAMS,
    'league_row': [r[:28] if r else '(no row)' for r in rows],
    # Int64 (capital I): whole numbers that can be missing (<NA>), instead of floats with NaN
    'league_championships': pd.array([league_championships(r) for r in rows], dtype='Int64'),
})
print(df.to_string(index=False))
print()
print('known:', df['league_championships'].count(), 'of', len(df))
print('sum:  ', df['league_championships'].sum())
print('mean: ', df['league_championships'].mean())
`;
