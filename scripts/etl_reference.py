"""The extraction functions of the fixed notebook (Tasks 2.1-2.4 and the shared helpers), copied verbatim.

notebook_example.ipynb is not part of this repo, so its reference solutions live here. They are the ground truth
for the TypeScript ETL engine: scripts/gen_fixtures.py runs them on every snapshot. When the notebook's solutions
change, copy them here again and regenerate the fixtures.

`fetch_soup` is not defined here: the caller injects one (gen_fixtures.py serves saved snapshots).
"""

import re
from datetime import datetime

import pandas as pd
import requests

fetch_soup = None  # injected by the caller: fetch_soup(url) -> BeautifulSoup


# Every label Wikipedia has used (or might use) for a field. Add to it when a label changes.
LABEL_ALIASES = {
    'established_year': ['Founded', 'Established'],
    'stadium': ['Stadium', 'Home field'],
    'colors': ['Colors', 'Colours', 'Team colors'],
    'mascot': ['Mascot', 'Mascots'],
    'website': ['Website'],
    'owner': ['Owner', 'Owners', 'Owner(s)'],
    'president': ['President'],
    'general_manager': ['General manager', 'GM'],
    'head_coach': ['Head coach'],
}

def team_url(team_name):
    return f"https://en.wikipedia.org/wiki/{team_name.replace(' ', '_')}"

def find_team_infobox(soup):
    """The main infobox of a team page: the one with a 'Personnel' section."""
    for ibox in soup.find_all('table', class_='infobox'):
        if ibox.find('th', class_='infobox-header', string='Personnel'):
            return ibox
    return None

def cell_text(cell):
    """Text of a cell with a space between pieces, without footnote markers like [1] or [a]."""
    for sup in cell.find_all('sup'):
        sup.decompose()
    return re.sub(r'\s+', ' ', cell.get_text(' ', strip=True)).replace(' ,', ',').strip()

def infobox_rows(infobox):
    """Yields (label, td) for every label/value row of an infobox."""
    for row in infobox.find_all('tr'):
        header, data = row.find('th'), row.find('td')
        if header and data:
            yield header.get_text(' ', strip=True), data

def field_for(label):
    """The field a label belongs to, or None."""
    for field, labels in LABEL_ALIASES.items():
        if label in labels:
            return field
    return None


def get_nfl_teams_from_wiki():
    """
    Scrapes the NFL teams table from Wikipedia to extract Conference, Division, and Team names.
    Returns a Pandas DataFrame with 'conference', 'division', and 'team_name' columns.
    """
    url = "https://en.wikipedia.org/wiki/National_Football_League"
    teams_final_data = []

    try:
        soup = fetch_soup(url)

        caption = soup.find('caption', string=re.compile(r'National Football League teams', re.IGNORECASE))
        nfl_teams_table = caption.find_parent('table') if caption else None

        if nfl_teams_table is None:
            print("Error: Could not find the NFL teams table on the page.")
            return pd.DataFrame()
        else:
            table_rows = nfl_teams_table.find_all('tr')

            # Determine the number of columns by summing colspan values from the first header row
            num_cols = sum(int(th.get('colspan', 1)) for th in table_rows[0].find_all('th'))

            # Initialize a grid to handle rowspan and colspan
            grid = [[None for _ in range(num_cols)] for _ in range(len(table_rows))]

            for r_idx, row_html in enumerate(table_rows):
                c_idx = 0

                for cell_html in row_html.find_all(['th', 'td']):
                    # Skip cells already filled by a previous span
                    while c_idx < num_cols and grid[r_idx][c_idx] is not None:
                        c_idx += 1

                    if c_idx >= num_cols:
                        break

                    rowspan = int(cell_html.get('rowspan', 1))
                    colspan = int(cell_html.get('colspan', 1))
                    cell_value = re.sub(r'\s+', ' ', cell_html.get_text(strip=True)).strip()

                    # Fill the grid with the cell value for the extent of its rowspan and colspan
                    for i in range(r_idx, r_idx + rowspan):
                        for j in range(c_idx, c_idx + colspan):
                            if i < len(grid) and j < num_cols:
                                grid[i][j] = cell_value

                    c_idx += colspan

            # Extract data from the grid, skipping header rows (assuming data starts from row 1)
            for r_idx in range(1, len(grid)):
                row_values = grid[r_idx]

                # Assign values based on expected column positions
                conference = row_values[0]
                division = row_values[1]
                team = row_values[2]

                # Clean team name
                if team:
                    team = re.sub(r'\[.*?\]|\*|\†', '', team).strip()

                teams_final_data.append({
                    'conference': conference,
                    'division': division,
                    'team_name': team
                })

            df = pd.DataFrame(teams_final_data)
            return df

    except requests.exceptions.RequestException as e:
        print(f"Error fetching the URL: {e}")
        return pd.DataFrame()
    except Exception as e:
        print(f"An unexpected error occurred: {e}")
        return pd.DataFrame()


def get_static_team_data(team_name):
    """
    Scrapes static information (City, State, Stadium, Founded, Colors, Mascot, Website)
    for a given NFL team from its Wikipedia page.
    """
    static_info = {
        'team_name': team_name,
        'city': None,
        'state': None,
        'stadium': None,
        'established_year': None,
        'colors': None,
        'mascot': None,
        'website': None
    }

    try:
        soup = fetch_soup(team_url(team_name))
    except requests.exceptions.RequestException as e:
        print(f"Error fetching {team_name}: {e}")
        return static_info

    infobox = find_team_infobox(soup)
    if not infobox:
        print(f"Could not find infobox for {team_name}")
        return static_info

    for label, td in infobox_rows(infobox):
        field = field_for(label)

        if field == 'established_year':
            match = re.search(r'\b(1[89]\d{2}|20\d{2})\b', cell_text(td))
            if match:
                static_info['established_year'] = int(match.group(1))

        elif field == 'stadium':
            stadium_link = td.find('a')
            text_value = cell_text(td)
            if stadium_link:
                static_info['stadium'] = stadium_link.get_text(' ', strip=True)
                text_value = text_value.replace(static_info['stadium'], '', 1)
            location = text_value.strip(' ,')
            parentheses_match = re.search(r'\(([^)]*)\)', location)
            if parentheses_match:
                location = parentheses_match.group(1)
            parts = [p.strip() for p in location.split(',') if p.strip()]
            if len(parts) >= 1:
                static_info['city'] = parts[0]
            if len(parts) >= 2:
                static_info['state'] = parts[1]

        elif field == 'colors':
            static_info['colors'] = cell_text(td) or None

        elif field == 'mascot':
            static_info['mascot'] = cell_text(td) or None

        elif field == 'website':
            website_link = td.find('a', class_='external text')
            if website_link:
                static_info['website'] = website_link.get('href')

    return static_info


def get_personnel_data(team_name):
    """
    Scrapes the Wikipedia page for a given NFL team to extract personnel information
    (Owner, President, Head Coach, General Manager) and adds the current extraction date.
    """
    personnel_info = {
        'team_name': team_name,
        'owner': None,
        'president': None,
        'head_coach': None,
        'general_manager': None,
        'extraction_date': datetime.now().strftime('%Y-%m-%d')
    }

    try:
        soup = fetch_soup(team_url(team_name))
    except requests.exceptions.RequestException as e:
        print(f"Error fetching {team_name}: {e}")
        return personnel_info

    infobox = find_team_infobox(soup)
    if not infobox:
        print(f"Could not find personnel infobox for {team_name}")
        return personnel_info

    for label, td in infobox_rows(infobox):
        field = field_for(label)
        if field in ('owner', 'president', 'head_coach', 'general_manager'):
            personnel_info[field] = cell_text(td) or None

    return personnel_info


def get_championship_data(team_name):
    """
    Scrapes championship information (League, Conference, Division championships)
    for a given NFL team from its Wikipedia page.
    """
    championship_info = {
        'team_name': team_name,
        'league_championships': None,
        'conference_championships': None,
        'division_championships': None,
    }

    try:
        soup = fetch_soup(team_url(team_name))
    except requests.exceptions.RequestException as e:
        print(f"Error fetching {team_name}: {e}")
        return championship_info

    infobox = find_team_infobox(soup)
    championships_header = infobox.find('th', class_='infobox-header', string='Championships') if infobox else None
    if not championships_header:
        return championship_info

    # The section exists, so a category without a row means zero titles.
    counts = {'league': None, 'super_bowl': None, 'conference': 0, 'division': 0}
    patterns = {
        'league': r'League championships\s*:\s*(\d+)',
        'super_bowl': r'Super Bowl championships\s*:\s*(\d+)',
        'conference': r'Conference championships\s*:\s*(\d+)',
        'division': r'Division championships\s*:\s*(\d+)',
    }

    current_row = championships_header.find_parent('tr').find_next_sibling('tr')
    while current_row and not current_row.find('th', class_='infobox-header'):
        # ' ' as separator: keeps "6" and "2001" apart (strip=True alone would give "62001")
        row_text = current_row.get_text(' ', strip=True)
        for key, pattern in patterns.items():
            match = re.search(pattern, row_text)
            if match:
                counts[key] = int(match.group(1))
        current_row = current_row.find_next_sibling('tr')

    league = counts['league'] if counts['league'] is not None else counts['super_bowl']
    championship_info['league_championships'] = league if league is not None else 0
    championship_info['conference_championships'] = counts['conference']
    championship_info['division_championships'] = counts['division']
    return championship_info
