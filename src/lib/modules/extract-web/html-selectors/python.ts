export type Selector = 'notebook' | 'widened' | 'headers';

export interface Params {
	selector: Selector;
}

export const python = ({ selector }: Params) => {
	const find =
		selector === 'headers'
			? `# Find the table by what it means: a header row with "division" and "team" or "club"
table = None
for candidate in soup.find_all('table'):
    first_row = candidate.find('tr')
    if first_row is None:
        continue
    headers = [re.sub(r'\\[.*?\\]', '', th.get_text(strip=True)).strip().lower()
               for th in first_row.find_all('th')]
    if 'division' in headers and ('team' in headers or 'club' in headers):
        table = candidate
        break`
			: `# Find the table by its caption${selector === 'widened' ? ' (widened: "teams" or "clubs")' : ''}
caption = soup.find('caption', string=re.compile('${selector === 'widened' ? 'teams|clubs' : 'National Football League teams'}', re.IGNORECASE))
table = caption.find_parent('table') if caption else None`;

	return `import re
import requests
from bs4 import BeautifulSoup

URL = 'https://en.wikipedia.org/wiki/National_Football_League'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}

soup = BeautifulSoup(requests.get(URL, headers=HEADERS, timeout=15).text, 'html.parser')

${find}

print('table found:', table is not None)
if table is not None:
    table_caption = table.find('caption')
    print(table_caption.get_text(strip=True) if table_caption else 'no caption')
`;
};
