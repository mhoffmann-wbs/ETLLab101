import { LABEL_ALIASES, LABELS_TODAY } from '#lib/etl/config.ts';

export interface Params {
	/** Only today's labels, or every label a field has ever had. */
	labels: 'today' | 'aliases';
}

export const python = ({ labels }: Params) => {
	const set = labels === 'today' ? LABELS_TODAY : LABEL_ALIASES;
	const dict = Object.entries(set)
		.map(([field, names]) => `    '${field}': [${names.map((n) => `'${n}'`).join(', ')}],`)
		.join('\n');
	const comment =
		labels === 'today'
			? '# Only the labels the page uses today'
			: "# Every label a field has had over the years (the notebook's LABEL_ALIASES)";

	return `import requests
from bs4 import BeautifulSoup

URL = 'https://en.wikipedia.org/wiki/New_England_Patriots'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}

soup = BeautifulSoup(requests.get(URL, headers=HEADERS, timeout=15).text, 'html.parser')

# The infobox: a table with a "Personnel" section header
infobox = None
for table in soup.find_all('table', class_='infobox'):
    if any(th.string == 'Personnel' for th in table.find_all('th', class_='infobox-header')):
        infobox = table
        break

${comment}
LABELS = {
${dict}
}

def field_for(label):
    for field, names in LABELS.items():
        if label in names:
            return field
    return None   # a label we do not know

record, unknown = {}, []
for tr in infobox.find_all('tr'):
    th, td = tr.find('th'), tr.find('td')
    if not th or not td:
        continue
    label = th.get_text(' ', strip=True)
    for sup in td.find_all('sup'):   # footnote markers like [1]
        sup.decompose()
    value = td.get_text(' ', strip=True).replace(' ,', ',')
    field = field_for(label)
    if field:
        record[field] = value
    elif label not in unknown:
        unknown.append(label)

for field in ['colors', 'owner', 'head_coach']:
    print(field, '=', record.get(field))   # None when no label matched
print('unknown labels:', unknown)
`;
};
