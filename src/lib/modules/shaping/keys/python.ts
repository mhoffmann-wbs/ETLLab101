import { KEYS, type Day } from './example.ts';

export interface Params {
	day: Day;
}

/** Asks the Wikipedia API for the pageid of the three teams under the names of that day. */
export const python = ({ day }: Params) => {
	const titles = (['washington', 'raiders', 'patriots'] as const).map(
		(t) => KEYS[t].find((r) => r.day === day)!.team_name
	);
	return `import requests

API = 'https://en.wikipedia.org/w/api.php'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}

# The names the NFL page used on ${day}
titles = ${JSON.stringify(titles).replaceAll('"', "'").replaceAll(',', ', ')}

params = {
    'action': 'query', 'prop': 'revisions', 'titles': '|'.join(titles),
    'rvprop': 'content', 'rvslots': 'main', 'format': 'json', 'formatversion': '2',
}
pages = requests.get(API, params=params, headers=HEADERS, timeout=15).json()['query']['pages']
for page in sorted(pages, key=lambda p: titles.index(p['title'])):
    print(f"{page['pageid']:>6}  {page['title']}")
`;
};
