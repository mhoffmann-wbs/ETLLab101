export interface Params {
	/** Respect rowspan/colspan (the notebook's grid) or read each row's cells left to right. */
	spans: boolean;
	/** rowspan of the first "East" cell; 4 on the real page. */
	eastSpan: number;
}

export const python = ({ spans, eastSpan }: Params) => {
	const edit =
		eastSpan === 4
			? ''
			: `
# The experiment from above: give the first "East" cell rowspan="${eastSpan}" instead of 4
table.find('th', string='East')['rowspan'] = '${eastSpan}'
`;
	const build = spans
		? `# Rebuild the grid: the column count comes from the header row
num_cols = sum(int(th.get('colspan', 1)) for th in rows[0].find_all('th'))
grid = [[None] * num_cols for _ in rows]

for r, row in enumerate(rows):
    c = 0
    for cell in row.find_all(['th', 'td']):
        while c < num_cols and grid[r][c] is not None:   # skip slots filled from above
            c += 1
        if c >= num_cols:
            break
        rowspan = int(cell.get('rowspan', 1))
        colspan = int(cell.get('colspan', 1))
        text = cell.get_text(strip=True)
        for i in range(r, min(r + rowspan, len(rows))):    # copy the cell into every slot it covers
            for j in range(c, min(c + colspan, num_cols)):
                grid[i][j] = text
        c += colspan`
		: `# Ignore the spans: each row's cells, left to right
grid = [[cell.get_text(strip=True) for cell in row.find_all(['th', 'td'])] for row in rows]`;

	return `import re
import requests
import pandas as pd
from bs4 import BeautifulSoup

URL = 'https://en.wikipedia.org/wiki/National_Football_League'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}

soup = BeautifulSoup(requests.get(URL, headers=HEADERS, timeout=15).text, 'html.parser')
caption = soup.find('caption', string=re.compile('National Football League teams', re.IGNORECASE))
table = caption.find_parent('table')
${edit}rows = table.find_all('tr')

${build}

# Columns 0, 1, 2 should be conference, division and team
df = pd.DataFrame([row[:3] for row in grid[1:]], columns=['conference', 'division', 'team_name'])
print(df.head(8).to_string())
`;
};
