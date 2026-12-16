export interface Params {
	/** The encoding the file is saved in (Python's name). */
	saved: 'utf-8' | 'cp1252';
	/** The encoding it is read with. */
	read: 'utf-8' | 'cp1252';
}

export const python = ({ saved, read }: Params) => `import requests
import pandas as pd
from bs4 import BeautifulSoup

HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}
URL = 'https://en.wikipedia.org/wiki/Kansas_City_Chiefs'

# The Chiefs' mascot, read from the real infobox
soup = BeautifulSoup(requests.get(URL, headers=HEADERS, timeout=15).text, 'html.parser')
mascot = None
for tr in soup.find_all('tr'):
    th, td = tr.find('th'), tr.find('td')
    if th and td and th.get_text(' ', strip=True) == 'Mascot':
        for sup in td.find_all('sup'):
            sup.decompose()
        mascot = td.get_text(' ', strip=True).replace(' ,', ',')
        break

# Two more rows, copied from the same snapshot (the other pages are not fetched here)
df = pd.DataFrame(
    [
        ['Buffalo Bills', 'Orchard Park', 'Highmark Stadium', 'Billy Buffalo'],
        ['Kansas City Chiefs', 'Kansas City', 'Arrowhead Stadium', mascot],
        ['Las Vegas Raiders', 'Paradise', 'Allegiant Stadium', 'Raider Rusher'],
    ],
    columns=['team_name', 'city', 'stadium', 'mascot'],
)

# Save as ${saved}, read as ${read}
df.to_csv('teams.csv', index=False, encoding='${saved}')
try:
    back = pd.read_csv('teams.csv', encoding='${read}')
    print(back.loc[back.team_name == 'Kansas City Chiefs', 'mascot'].item())
except UnicodeDecodeError as e:
    print('UnicodeDecodeError:', e.reason, hex(e.object[e.start]))
`;
