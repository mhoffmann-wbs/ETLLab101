import { CALLS, type Parser } from './example.ts';

export interface Params {
	parser: Parser;
}

export const python = ({ parser }: Params) => `import requests
import pandas as pd
from bs4 import BeautifulSoup

BASE = 'https://en.wikipedia.org/wiki/'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}
TEAMS = ['Buffalo Bills', 'New England Patriots', 'Detroit Lions', 'Arizona Cardinals']


def founded_cell(team):
    html = requests.get(BASE + team.replace(' ', '_'), headers=HEADERS, timeout=15).text
    infobox = BeautifulSoup(html, 'html.parser').find('table', class_='infobox')
    td = infobox.find('th', string='Founded').find_next_sibling('td')
    for sup in td.find_all('sup'):   # footnote markers out first
        sup.decompose()
    return td.get_text(' ', strip=True)


df = pd.DataFrame({'team_name': TEAMS, 'founded': [founded_cell(t) for t in TEAMS]})
print(df.to_string(index=False))

df['established'] = ${CALLS[parser]}
print()
print(df[['team_name', 'established']].to_string(index=False))
print('dtype:', df['established'].dtype)
`;
