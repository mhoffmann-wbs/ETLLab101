export interface Params {
	/** Keep each fetched page in a dict, like the notebook's fetch_soup. */
	cache: boolean;
}

export const python = ({ cache }: Params) => `import time
import requests
from bs4 import BeautifulSoup

BASE = 'https://en.wikipedia.org/wiki/'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}
DELAY = 0.1   # polite pause before every real request, in seconds
USE_CACHE = ${cache ? 'True' : 'False'}

session = requests.Session()
session.headers.update(HEADERS)
cache = {}
requests_sent = 0


def fetch_soup(url):
    global requests_sent
    if USE_CACHE and url in cache:
        return cache[url]
    time.sleep(DELAY)
    requests_sent += 1
    soup = BeautifulSoup(session.get(url, timeout=15).text, 'html.parser')
    if USE_CACHE:
        cache[url] = soup
    return soup


# Three functions, one per kind of fact (basics, personnel, championships), cut down to the one thing they share: each fetches the page
def get_static_team_data(team):
    return fetch_soup(BASE + team.replace(' ', '_')).find('table', class_='infobox')

def get_personnel_data(team):
    return fetch_soup(BASE + team.replace(' ', '_')).find('table', class_='infobox')

def get_championship_data(team):
    return fetch_soup(BASE + team.replace(' ', '_')).find('table', class_='infobox')


# To keep this fast: the NFL page plus the first 4 teams (hardcoded here; a real crawl reads all 32
# from the teams table on the NFL page)
fetch_soup(BASE + 'National_Football_League')
for team in ['Buffalo Bills', 'Miami Dolphins', 'New England Patriots', 'New York Jets']:
    get_static_team_data(team)
    get_personnel_data(team)
    get_championship_data(team)

print('requests sent:', requests_sent)
`;
