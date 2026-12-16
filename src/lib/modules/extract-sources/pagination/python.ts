export interface PythonParams {
	/** Send the `continue` values back until the answer has none (otherwise stop after one answer). */
	follow: boolean;
	/** Keep only namespace 0 (the team articles). */
	onlyArticles: boolean;
}

export const python = ({ follow, onlyArticles }: PythonParams) => {
	const stop = follow
		? `    if 'continue' not in data:      # the last page has no continue block
        break
    params.update(data['continue']) # cmcontinue + continue, sent back as they are`
		: `    break                           # one answer is enough, right?`;
	const keep = onlyArticles
		? `
members = [m for m in members if m['ns'] == 0]   # namespace 0: articles (14 would be categories)`
		: '';
	return `import requests

API = 'https://en.wikipedia.org/w/api.php'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}

params = {
    'action': 'query', 'list': 'categorymembers', 'cmtitle': 'Category:NFL teams',
    'cmlimit': '10', 'format': 'json', 'formatversion': '2',
}
members, requests_made = [], 0

while True:
    data = requests.get(API, params=params, headers=HEADERS, timeout=15).json()
    requests_made += 1
    members += data['query']['categorymembers']
${stop}
${keep}
print('requests:', requests_made, '| members:', len(members))
print([m['title'] for m in members[:3]])
`;
};
