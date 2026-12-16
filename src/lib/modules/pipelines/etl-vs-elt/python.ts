import { pivotSql } from './example.ts';

export interface Params {
	/** Today's label lists, or with the labels the 2024 pages use added. */
	fixed: boolean;
}

export const python = ({ fixed }: Params) => {
	return `import sqlite3
import requests
from bs4 import BeautifulSoup

HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}
TEAMS = ['Buffalo Bills', 'Miami Dolphins', 'New England Patriots', 'New York Jets']

db = sqlite3.connect(':memory:')
db.execute('CREATE TABLE raw_infobox (team_name TEXT, label TEXT, value TEXT)')

# EXTRACT + LOAD: store every infobox row as it is, no field mapping
for team in TEAMS:
    url = 'https://en.wikipedia.org/wiki/' + team.replace(' ', '_')
    soup = BeautifulSoup(requests.get(url, headers=HEADERS, timeout=15).text, 'html.parser')
    infobox = None
    for table in soup.find_all('table', class_='infobox'):
        if any(th.string == 'Personnel' for th in table.find_all('th', class_='infobox-header')):
            infobox = table
            break
    for tr in infobox.find_all('tr'):
        th, td = tr.find('th'), tr.find('td')
        if not th or not td:
            continue
        for sup in td.find_all('sup'):   # footnote markers like [1]
            sup.decompose()
        value = td.get_text(' ', strip=True).replace(' ,', ',')
        db.execute('INSERT INTO raw_infobox VALUES (?, ?, ?)',
                   (team, th.get_text(' ', strip=True), value))

# TRANSFORM: inside the database, with SQL. A wrong label list is fixed here, with no new request.
SQL = '''
${pivotSql(fixed)}
'''
for row in db.execute(SQL):
    print(row)
`;
};
