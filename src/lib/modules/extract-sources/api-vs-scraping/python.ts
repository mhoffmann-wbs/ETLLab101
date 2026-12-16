export interface Params {
	day: string;
}

/** The Python side. `day` only decides which saved answer `requests` gets; the code is the same. */
export const python = ({ day }: Params) => `import re
import requests

API = 'https://en.wikipedia.org/w/api.php'
HEADERS = {'User-Agent': 'NFL-ETL-Workshop/1.0 (educational project; contact: you@example.com)'}

# The same code runs on every day; the answer is the one saved for ${day}
params = {
    'action': 'query', 'prop': 'revisions', 'titles': 'New England Patriots',
    'rvprop': 'content', 'rvslots': 'main', 'format': 'json', 'formatversion': '2',
}
page = requests.get(API, params=params, headers=HEADERS, timeout=15).json()['query']['pages'][0]
wikitext = page['revisions'][0]['slots']['main']['content']

# The template name: {{Infobox NFL team ...
template = re.match(r'\\s*\\{\\{\\s*([^|{}\\n]+?)\\s*(?:\\||\\n|$)', wikitext).group(1)

def template_params(text):
    """Split the first template at its top-level | (not inside {{ }} or [[ ]])."""
    parts, cur, depth, i = [], '', 0, text.index('{{')
    while i < len(text):
        two = text[i:i + 2]
        if two in ('{{', '[['):
            depth += 1
            cur += two if depth > 1 else ''
            i += 2
        elif two in ('}}', ']]'):
            depth -= 1
            if depth == 0:
                break
            cur += two
            i += 2
        elif text[i] == '|' and depth == 1:
            parts.append(cur)
            cur = ''
            i += 1
        else:
            cur += text[i]
            i += 1
    parts.append(cur)
    return {p.split('=', 1)[0].strip(): p.split('=', 1)[1].strip() for p in parts[1:] if '=' in p}

def clean(raw):
    s = re.sub(r'<!--.*?-->', '', raw, flags=re.S)
    s = re.sub(r'<ref\\b[^>]*/>', '', s)
    s = re.sub(r'<ref\\b[^>]*>.*?</ref>', '', s, flags=re.S)
    while True:                                   # innermost {{...}} first, so nested ones go too
        s, n = re.subn(r'\\{\\{[^{}]*\\}\\}', '', s)
        if n == 0:
            break
    s = re.sub(r'\\[\\[(?:[^\\]|]*\\|)?([^\\]]*)\\]\\]', r'\\1', s)   # [[a|b]] -> b, [[a]] -> a
    s = re.sub(r'<br\\s*/?>', ' ', s, flags=re.I)
    s = re.sub(r"'{2,}", '', s)
    return re.sub(r'\\s+', ' ', s).strip()

fields = template_params(wikitext)
print('template =', template)
for name in ['owner', 'coach', 'colors']:
    print(name, '=', clean(fields[name]) if name in fields else None)
`;
