export interface Params {
	/** The separator given to get_text: '' (glued, the notebook's first version), ' ' or ' | '. */
	separator: string;
}

export const python = ({ separator }: Params) => `import re
import requests
from bs4 import BeautifulSoup

URL = 'https://en.wikipedia.org/wiki/New_England_Patriots'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}
SEP = ${JSON.stringify(separator).replaceAll('"', "'")}

soup = BeautifulSoup(requests.get(URL, headers=HEADERS, timeout=15).text, 'html.parser')
infobox = soup.find('table', class_='infobox')
li = next(li for li in infobox.find_all('li') if 'Super Bowl championships' in li.get_text())

text = li.get_text(SEP, strip=True)
print(repr(text[:60]))

match = re.search(r'Super Bowl championships\\s*:\\s*(\\d+)', text)
print('league_championships =', match.group(1) if match else 'no match')
`;
