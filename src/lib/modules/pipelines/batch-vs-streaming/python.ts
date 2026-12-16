export const python = () => `import requests
from bs4 import BeautifulSoup

BASE = 'https://en.wikipedia.org/wiki/'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}

# The first 4 teams, hardcoded to keep this short (the notebook reads all 32 from the teams table)
TEAMS = ['Buffalo Bills', 'Miami Dolphins', 'New England Patriots', 'New York Jets']


def pages():
    """A generator: fetches one team page at a time and hands the team over as soon as it has arrived."""
    for team in TEAMS:
        html = requests.get(BASE + team.replace(' ', '_'), headers=HEADERS, timeout=15).text
        soup = BeautifulSoup(html, 'html.parser')
        if soup.find('table', class_='infobox'):
            yield team


def load(team):
    print('stream: loaded', team)


def load_all(rows):
    print('batch: loaded', len(rows), 'rows')


# Streaming: every row is loaded the moment its page has arrived
for team in pages():
    load(team)

# Batch: wait for all pages, then load everything in one go
rows = list(pages())
load_all(rows)
`;
