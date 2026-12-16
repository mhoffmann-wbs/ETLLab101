import type { How } from './example.ts';

export interface Params {
	how: How;
	/** Strip the * and † marks from the table's names before the merge. */
	clean: boolean;
}

export const python = ({ how, clean }: Params) => `import re
import requests
import pandas as pd
from bs4 import BeautifulSoup

URL = 'https://en.wikipedia.org/wiki/National_Football_League'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}

soup = BeautifulSoup(requests.get(URL, headers=HEADERS, timeout=15).text, 'html.parser')
caption = soup.find('caption', string=re.compile('National Football League teams', re.IGNORECASE))
rows = caption.find_parent('table').find_all('tr')

# The table's grid, rowspans filled in (see the table-grid module)
num_cols = sum(int(th.get('colspan', 1)) for th in rows[0].find_all('th'))
grid = [[None] * num_cols for _ in rows]
for r, row in enumerate(rows):
    c = 0
    for cell in row.find_all(['th', 'td']):
        while c < num_cols and grid[r][c] is not None:
            c += 1
        if c >= num_cols:
            break
        for i in range(r, min(r + int(cell.get('rowspan', 1)), len(rows))):
            for j in range(c, min(c + int(cell.get('colspan', 1)), num_cols)):
                grid[i][j] = cell.get_text(strip=True)
        c += int(cell.get('colspan', 1))


def clean_name(name):
    return re.sub(r'\\[.*?\\]|\\*|†', '', name).strip()


conferences_df = pd.DataFrame([g[:3] for g in grid[1:]], columns=['conference', 'division', 'team_name'])
# The teams table was loaded with clean names (they built the page URLs); ids in page order
teams_df = pd.DataFrame({'team_name': [clean_name(n) for n in conferences_df['team_name']]})
teams_df.insert(0, 'team_id', range(1, len(teams_df) + 1))
${clean ? "\nconferences_df['team_name'] = conferences_df['team_name'].map(clean_name)\n" : ''}
merged = pd.merge(conferences_df, teams_df, on='team_name', how='${how}', indicator=True)
print(len(conferences_df), 'rows in,', len(merged), 'rows out')
print(merged['_merge'].value_counts().to_string())
unmatched = merged[merged['_merge'] != 'both']
if len(unmatched):
    print(unmatched[['team_name', 'team_id', '_merge']].to_string(index=False))
`;
