import type { Fingerprint, ItemId } from './example.ts';

export interface Params {
	from: string;
	to: string;
	/** The fingerprint saved after the run of `from`. */
	last: Fingerprint;
	/** The teams the run of `to` found (their pages are fetched). */
	teams: string[];
	reliesOn: ItemId[];
}

const KEY: Record<ItemId, string> = {
	caption: 'caption',
	headers: 'headers',
	infoboxClass: 'infobox_class',
	labels: 'labels'
};

const py = (v: string | null) => (v === null ? 'None' : `'${v.replaceAll("'", "\\'")}'`);
const list = (xs: string[], indent: string) =>
	`[\n${xs.map((x) => `${indent}    ${py(x)},`).join('\n')}\n${indent}]`;

export const python = ({ from, to, last, teams, reliesOn }: Params) => `import re
import requests
from bs4 import BeautifulSoup

HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}
WIKI = 'https://en.wikipedia.org/wiki/'

def soup(page):
    r = requests.get(WIKI + page, headers=HEADERS, timeout=15)
    return BeautifulSoup(r.text, 'html.parser') if r.ok else None

def header_names(table):
    tr = table.find('tr')
    return [re.sub(r'\\[.*?\\]', '', th.get_text()).strip().lower() for th in tr.find_all('th')] if tr else []

def is_teams_table(table):
    names = header_names(table)
    return 'division' in names and ('team' in names or 'club' in names)

def team_infobox(page):
    for table in page.find_all('table', class_='infobox'):
        if any(th.get_text(' ', strip=True) == 'Personnel' for th in table.find_all('th')):
            return table
    return None

def fingerprint(teams):
    table = next(t for t in soup('National_Football_League').find_all('table') if is_teams_table(t))
    caption = table.find('caption')
    fp = {'caption': caption.get_text() if caption else None,
          'headers': header_names(table), 'infobox_class': 0, 'labels': set()}
    for team in teams:
        page = soup(team.replace(' ', '_'))
        box = team_infobox(page) if page else None
        if box is None:
            continue
        if box.find('th', class_='infobox-header'):
            fp['infobox_class'] += 1
        for tr in box.find_all('tr'):
            if tr.find('th') and tr.find('td'):
                fp['labels'].add(tr.find('th').get_text(' '))
    fp['labels'] = sorted(fp['labels'])
    return fp

# Saved after the run of ${from}
LAST = {
    'caption': ${py(last.caption)},
    'headers': ${list(last.headers, '    ')},
    'infobox_class': ${last.infoboxClass},
    'labels': ${list(last.labels, '    ')},
}
# What the extractor relies on: a change there is an alarm, anywhere else a note
RELIES_ON = [${reliesOn.map((i) => `'${KEY[i]}'`).join(', ')}]

# The teams the run of ${to} found
TEAMS = ${list(teams, '')}

today = fingerprint(TEAMS)
for key in ['caption', 'headers', 'infobox_class', 'labels']:
    if today[key] == LAST[key]:
        print(f'{key:<14} same')
        continue
    print(f'{key:<14}', 'ALARM' if key in RELIES_ON else 'note')
    if isinstance(today[key], list):
        print('    new: ', [x for x in today[key] if x not in LAST[key]])
        print('    gone:', [x for x in LAST[key] if x not in today[key]])
    else:
        print('   ', LAST[key], '->', today[key])
`;
