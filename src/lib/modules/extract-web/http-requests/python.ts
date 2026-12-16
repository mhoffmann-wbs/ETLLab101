export interface Params {
	/** Send a descriptive User-Agent (otherwise requests' default, which Wikipedia blocks). */
	userAgent: boolean;
}

export const python = ({ userAgent }: Params) => {
	const headers = userAgent
		? `HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}\n`
		: `HEADERS = {}   # no User-Agent of our own: requests sends 'python-requests/…'\n`;
	return `import time
import requests

URL = 'https://en.wikipedia.org/wiki/New_England_Patriots'
${headers}
def fetch(url, retries=3):
    for attempt in range(retries + 1):
        try:
            r = requests.get(url, headers=HEADERS, timeout=15)   # without a timeout a hanging server blocks you for good
        except requests.exceptions.Timeout:
            print(f'attempt {attempt + 1}: timeout')
            time.sleep(2 ** attempt)
            continue
        print(f'attempt {attempt + 1}: {r.status_code}')
        if r.status_code in (429, 500, 502, 503):             # worth another try: wait, then retry
            time.sleep(int(r.headers.get('Retry-After', 2 ** attempt)))
            continue
        return r                                              # 200, but also 403 and 404: retrying won't help
    return None

r = fetch(URL)
if r is None:
    print('gave up: the server kept failing')
elif r.status_code == 200:
    print('page received')
else:
    print(f'{r.status_code}: retrying won\\'t help')
`;
};
