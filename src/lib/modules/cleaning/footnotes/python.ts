import { PATTERNS, type PatternKey } from './example.ts';

export interface Params {
	pattern: PatternKey;
	/** Remove the space before commas and at the ends after the markers are gone. */
	tidy: boolean;
}

export const python = ({ pattern, tidy }: Params) => `import requests
import pandas as pd
from bs4 import BeautifulSoup

BASE = 'https://en.wikipedia.org/wiki/'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}
TEAMS = ['Miami Dolphins', 'New England Patriots', 'Denver Broncos', 'Seattle Seahawks']


def owner_cell(team):
    html = requests.get(BASE + team.replace(' ', '_'), headers=HEADERS, timeout=15).text
    infobox = BeautifulSoup(html, 'html.parser').find('table', class_='infobox')
    th = infobox.find('th', string=['Owner', 'Owners'])
    return th.find_next_sibling('td').get_text(' ', strip=True)


df = pd.DataFrame({'team_name': TEAMS, 'owner': [owner_cell(t) for t in TEAMS]})

PATTERN = r'${PATTERNS[pattern]}'
df['owner_clean'] = df['owner'].str.replace(PATTERN, '', regex=True)
${
	tidy
		? `df['owner_clean'] = df['owner_clean'].str.replace(r'\\s+,', ',', regex=True).str.strip()
`
		: ''
}
for raw, cleaned in zip(df['owner'], df['owner_clean']):
    print(f'{raw!r:38} -> {cleaned!r}')
`;
