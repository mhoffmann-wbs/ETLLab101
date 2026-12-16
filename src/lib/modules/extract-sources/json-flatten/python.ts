export interface Params {
	rowPer: 'answer' | 'page' | 'revision';
	/** Repeat pageid and title on every revision row (only used for rows per revision). */
	keepMeta: boolean;
}

export const python = ({ rowPer, keepMeta }: Params) => {
	const call =
		rowPer === 'answer'
			? `pd.json_normalize(data)`
			: rowPer === 'page'
				? `pd.json_normalize(data['query']['pages'])`
				: keepMeta
					? `pd.json_normalize(data['query']['pages'], record_path='revisions', meta=['pageid', 'title'])`
					: `pd.json_normalize(data['query']['pages'], record_path='revisions')`;

	return `import requests
import pandas as pd

URL = 'https://en.wikipedia.org/w/api.php'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}
params = {
    'action': 'query', 'prop': 'revisions',
    'titles': 'Buffalo Bills|Miami Dolphins|New England Patriots|New York Jets',
    'rvprop': 'ids|timestamp|content', 'rvslots': 'main',
    'format': 'json', 'formatversion': '2',
}
data = requests.get(URL, params=params, headers=HEADERS, timeout=15).json()

df = ${call}
print(df.columns.tolist())
print(df.shape)

# Without the long wikitext column, and long cells cut short
short = df.drop(columns=[c for c in df.columns if c.endswith('content')])
print(short.head().to_string(max_colwidth=40))
`;
};
