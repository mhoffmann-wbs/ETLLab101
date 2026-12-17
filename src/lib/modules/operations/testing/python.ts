export const python = ({ glued }: { glued: boolean }) => `import re
from bs4 import BeautifulSoup

# A unit test: a small piece of HTML in the shape of a real infobox row, and what it must give
HTML = '<td><ul><li><b><a>Super Bowl championships</a>:</b> 6<br/><a>2001</a> (<a>XXXVI</a>)</li></ul></td>'
SEPARATOR = '${glued ? '' : ' '}'  # what get_text puts between the pieces of text ('' glues them)

def league_titles(html):
    text = BeautifulSoup(html, 'html.parser').get_text(SEPARATOR)
    match = re.search(r'Super Bowl championships\\s*:\\s*(\\d+)', text)
    return int(match.group(1)) if match else None

def test_count_followed_by_years():
    assert league_titles(HTML) == 6

# pytest would find and run test_… on its own; here it is called directly
try:
    test_count_followed_by_years()
    print('passed')
except AssertionError:
    print('failed: expected 6, got', league_titles(HTML))
`;
