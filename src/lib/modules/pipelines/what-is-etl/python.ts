export const python = () => `import re
import sqlite3
import requests
from bs4 import BeautifulSoup

HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}

def extract(url):
    """url -> record: the infobox as label -> value, reduced to a few fields."""
    soup = BeautifulSoup(requests.get(url, headers=HEADERS, timeout=15).text, 'html.parser')
    infobox = next(t for t in soup.find_all('table', class_='infobox')
                   if any(th.string == 'Personnel' for th in t.find_all('th', class_='infobox-header')))
    rows = {}
    for tr in infobox.find_all('tr'):
        th, td = tr.find('th'), tr.find('td')
        if th and td:
            rows[th.get_text(' ', strip=True)] = td
    year = re.search(r'\\b(1[89]\\d{2}|20\\d{2})\\b', rows['Founded'].get_text(' ', strip=True))
    return {
        'team_name': url.rsplit('/', 1)[-1].replace('_', ' '),
        'stadium': rows['Stadium'].find('a').get_text(' ', strip=True),
        'established_year': int(year.group(1)),
        'head_coach': rows['Head coach'].get_text(' ', strip=True),
        'colors': rows['Colors'].get_text(' ', strip=True),
    }

def transform(record):
    """record -> rows per table, as dicts."""
    return {
        'teams': [{k: record[k] for k in ('team_name', 'stadium', 'established_year', 'colors')}],
        'personnel': [{'team_name': record['team_name'], 'head_coach': record['head_coach']}],
    }

def load(rows, conn):
    """rows -> the database (here: SQLite in memory)."""
    conn.execute('CREATE TABLE teams (team_name TEXT PRIMARY KEY, stadium TEXT, established_year INTEGER, colors TEXT)')
    conn.execute('CREATE TABLE personnel (team_name TEXT, head_coach TEXT)')
    for table, table_rows in rows.items():
        for row in table_rows:
            marks = ', '.join('?' * len(row))
            conn.execute(f'INSERT INTO {table} ({", ".join(row)}) VALUES ({marks})', list(row.values()))

conn = sqlite3.connect(':memory:')
load(transform(extract('https://en.wikipedia.org/wiki/New_England_Patriots')), conn)

print(conn.execute('SELECT team_name, stadium, established_year FROM teams').fetchall())
print(conn.execute('SELECT head_coach FROM personnel').fetchall())
`;
