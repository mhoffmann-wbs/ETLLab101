// The personnel rows of five daily runs (2019-09-01 … 2026-12-01) that append a row per team every
// day, from static/snapshots/<day>/ (Wikipedia, CC BY-SA 4.0). Teams under today's name.
// dedupe.test.ts regenerates ROWS by running the real pipeline, so they are derived.

export const DAYS = ['2019-09-01', '2020-09-15', '2022-09-01', '2024-09-01', '2026-12-01'] as const;

/** team_name, extraction_date, owner, president, head_coach, general_manager */
export type PersonnelRow = readonly [
	team: string,
	day: string,
	owner: string | null,
	president: string | null,
	head_coach: string | null,
	general_manager: string | null
];

export const ROWS: PersonnelRow[] = [
	[
		'Buffalo Bills',
		'2019-09-01',
		'Terrence Pegula Kim Pegula',
		null,
		'Sean McDermott',
		'Brandon Beane'
	],
	['Miami Dolphins', '2019-09-01', 'Stephen M. Ross', null, 'Brian Flores', 'Chris Grier'],
	[
		'New England Patriots',
		'2019-09-01',
		'Robert Kraft',
		'Jonathan Kraft',
		'Bill Belichick',
		'Bill Belichick ( de facto )'
	],
	[
		'New York Jets',
		'2019-09-01',
		'Woody and Christopher Johnson',
		'Neil Glat',
		'Adam Gase',
		'Joe Douglas'
	],
	[
		'Baltimore Ravens',
		'2019-09-01',
		'Steve Bisciotti',
		'Dick Cass',
		'John Harbaugh',
		'Eric DeCosta'
	],
	['Cincinnati Bengals', '2019-09-01', 'Mike Brown', 'Mike Brown', 'Zac Taylor', 'Mike Brown'],
	[
		'Cleveland Browns',
		'2019-09-01',
		'Jimmy Haslam Dee Haslam',
		'Paul DePodesta (de facto)',
		'Freddie Kitchens',
		'John Dorsey'
	],
	[
		'Pittsburgh Steelers',
		'2019-09-01',
		'Rooney family',
		'Art Rooney II',
		'Mike Tomlin',
		'Kevin Colbert'
	],
	[
		'Houston Texans',
		'2019-09-01',
		'Janice McNair and D. Cal McNair',
		'Jamey Rootes',
		"Bill O'Brien",
		'D. Cal McNair'
	],
	['Indianapolis Colts', '2019-09-01', 'Jim Irsay', null, 'Frank Reich', 'Chris Ballard'],
	[
		'Jacksonville Jaguars',
		'2019-09-01',
		'Shahid Khan',
		'Mark Lamping',
		'Doug Marrone',
		'David Caldwell'
	],
	[
		'Tennessee Titans',
		'2019-09-01',
		'KSA Industries',
		'Steve Underwood',
		'Mike Vrabel',
		'Jon Robinson'
	],
	[
		'Denver Broncos',
		'2019-09-01',
		'Estate of Pat Bowlen ( Joe Ellis, trustee) John Elway (minority)',
		'Joe Ellis',
		'Vic Fangio',
		'John Elway'
	],
	['Kansas City Chiefs', '2019-09-01', 'Hunt family', 'Mark Donovan', 'Andy Reid', 'Brett Veach'],
	['Los Angeles Chargers', '2019-09-01', 'Dean Spanos', null, 'Anthony Lynn', 'Tom Telesco'],
	[
		'Las Vegas Raiders',
		'2019-09-01',
		'Mark Davis (majority owner)',
		'Marc Badain',
		'Jon Gruden',
		'Mike Mayock'
	],
	['Dallas Cowboys', '2019-09-01', 'Jerry Jones', 'Jerry Jones', 'Jason Garrett', 'Jerry Jones'],
	[
		'New York Giants',
		'2019-09-01',
		'John Mara, Steve Tisch',
		'John Mara',
		'Pat Shurmur',
		'Dave Gettleman'
	],
	[
		'Philadelphia Eagles',
		'2019-09-01',
		'Jeffrey Lurie',
		'Don Smolenski',
		'Doug Pederson',
		'Howie Roseman ( de facto )'
	],
	['Washington Commanders', '2019-09-01', 'Daniel Snyder', 'Bruce Allen', 'Jay Gruden', null],
	[
		'Chicago Bears',
		'2019-09-01',
		'Virginia Halas McCaskey',
		'Ted Phillips',
		'Matt Nagy',
		'Ryan Pace'
	],
	[
		'Detroit Lions',
		'2019-09-01',
		'Martha Firestone Ford',
		'Rod Wood',
		'Matt Patricia',
		'Bob Quinn'
	],
	[
		'Green Bay Packers',
		'2019-09-01',
		'Green Bay Packers, Inc. (360,760 stockholders—governed by a Board of Directors )',
		'Mark H. Murphy',
		'Matt LaFleur',
		'Brian Gutekunst'
	],
	['Minnesota Vikings', '2019-09-01', 'Zygi Wilf', 'Mark Wilf', 'Mike Zimmer', 'Rick Spielman'],
	['Atlanta Falcons', '2019-09-01', 'Arthur Blank', 'Rich McKay', 'Dan Quinn', 'Thomas Dimitroff'],
	['Carolina Panthers', '2019-09-01', 'David Tepper', 'Tom Glick', 'Ron Rivera', 'Marty Hurney'],
	[
		'New Orleans Saints',
		'2019-09-01',
		'Gayle Benson',
		'Dennis Lauscha',
		'Sean Payton',
		'Mickey Loomis'
	],
	['Tampa Bay Buccaneers', '2019-09-01', 'Glazer family', null, 'Bruce Arians', 'Jason Licht'],
	[
		'Arizona Cardinals',
		'2019-09-01',
		'Bill Bidwill',
		'Michael Bidwill',
		'Kliff Kingsbury',
		'Steve Keim'
	],
	['Los Angeles Rams', '2019-09-01', 'Stan Kroenke', 'Kevin Demoff', 'Sean McVay', 'Les Snead'],
	[
		'San Francisco 49ers',
		'2019-09-01',
		'Denise DeBartolo York John York',
		'Al Guido',
		'Kyle Shanahan',
		'John Lynch'
	],
	[
		'Seattle Seahawks',
		'2019-09-01',
		'Paul G. Allen Trust',
		'Chuck Arnold',
		'Pete Carroll',
		'John Schneider'
	],
	[
		'Buffalo Bills',
		'2020-09-15',
		'Kim Pegula Terry Pegula',
		null,
		'Sean McDermott',
		'Brandon Beane'
	],
	['Miami Dolphins', '2020-09-15', 'Stephen M. Ross', null, 'Brian Flores', 'Chris Grier'],
	[
		'New England Patriots',
		'2020-09-15',
		'Robert Kraft',
		'Jonathan Kraft',
		'Bill Belichick',
		'Bill Belichick ( de facto )'
	],
	[
		'New York Jets',
		'2020-09-15',
		'Woody and Christopher Johnson',
		'Hymie Elhai',
		'Adam Gase',
		'Joe Douglas'
	],
	[
		'Baltimore Ravens',
		'2020-09-15',
		'Steve Bisciotti',
		'Dick Cass',
		'John Harbaugh',
		'Eric DeCosta'
	],
	['Cincinnati Bengals', '2020-09-15', 'Mike Brown', 'Mike Brown', 'Zac Taylor', 'Mike Brown'],
	[
		'Cleveland Browns',
		'2020-09-15',
		'Jimmy Haslam Dee Haslam',
		'Paul DePodesta (de facto)',
		'Kevin Stefanski',
		'Andrew Berry'
	],
	[
		'Pittsburgh Steelers',
		'2020-09-15',
		'Rooney family',
		'Art Rooney II',
		'Mike Tomlin',
		'Kevin Colbert'
	],
	['Houston Texans', '2020-09-15', 'Janice McNair', 'Jamey Rootes', "Bill O'Brien", "Bill O'Brien"],
	['Indianapolis Colts', '2020-09-15', 'Jim Irsay', null, 'Frank Reich', 'Chris Ballard'],
	[
		'Jacksonville Jaguars',
		'2020-09-15',
		'Shahid Khan',
		'Mark Lamping',
		'Doug Marrone',
		'David Caldwell'
	],
	[
		'Tennessee Titans',
		'2020-09-15',
		'KSA Industries',
		'Burke Nihill',
		'Mike Vrabel',
		'Jon Robinson'
	],
	['Denver Broncos', '2020-09-15', 'Pat Bowlen', 'Joe Ellis', 'Vic Fangio', 'John Elway'],
	['Kansas City Chiefs', '2020-09-15', 'Hunt family', 'Mark Donovan', 'Andy Reid', 'Brett Veach'],
	[
		'Las Vegas Raiders',
		'2020-09-15',
		'Mark and Carol Davis (majority owner)',
		'Marc Badain',
		'Jon Gruden',
		'Mike Mayock'
	],
	['Los Angeles Chargers', '2020-09-15', 'Dean Spanos', null, 'Anthony Lynn', 'Tom Telesco'],
	['Dallas Cowboys', '2020-09-15', 'Jerry Jones', 'Jerry Jones', 'Mike McCarthy', 'Jerry Jones'],
	[
		'New York Giants',
		'2020-09-15',
		'John Mara, Steve Tisch',
		'John Mara',
		'Joe Judge',
		'Dave Gettleman'
	],
	[
		'Philadelphia Eagles',
		'2020-09-15',
		'Jeffrey Lurie',
		'Don Smolenski',
		'Doug Pederson',
		'Howie Roseman'
	],
	[
		'Washington Commanders',
		'2020-09-15',
		'Daniel Snyder',
		'Jason Wright',
		'Ron Rivera',
		'Ron Rivera (de facto)'
	],
	[
		'Chicago Bears',
		'2020-09-15',
		'Virginia Halas McCaskey',
		'Ted Phillips',
		'Matt Nagy',
		'Ryan Pace'
	],
	['Detroit Lions', '2020-09-15', 'Sheila Ford Hamp', 'Rod Wood', 'Matt Patricia', 'Bob Quinn'],
	[
		'Green Bay Packers',
		'2020-09-15',
		'Green Bay Packers, Inc. (360,760 stockholders—governed by a Board of Directors )',
		'Mark H. Murphy',
		'Matt LaFleur',
		'Brian Gutekunst'
	],
	[
		'Minnesota Vikings',
		'2020-09-15',
		'Zygi, Leonard & Mark Wilf',
		'Mark Wilf',
		'Mike Zimmer',
		'Rick Spielman'
	],
	['Atlanta Falcons', '2020-09-15', 'Arthur Blank', 'Rich McKay', 'Dan Quinn', 'Thomas Dimitroff'],
	['Carolina Panthers', '2020-09-15', 'David Tepper', 'Tom Glick', 'Matt Rhule', 'Marty Hurney'],
	[
		'New Orleans Saints',
		'2020-09-15',
		'Gayle Benson',
		'Dennis Lauscha',
		'Sean Payton',
		'Mickey Loomis'
	],
	['Tampa Bay Buccaneers', '2020-09-15', 'Glazer family', null, 'Bruce Arians', 'Jason Licht'],
	[
		'Arizona Cardinals',
		'2020-09-15',
		'Michael Bidwill',
		'Michael Bidwill',
		'Kliff Kingsbury',
		'Steve Keim'
	],
	['Los Angeles Rams', '2020-09-15', 'Stan Kroenke', 'Kevin Demoff', 'Sean McVay', 'Les Snead'],
	[
		'San Francisco 49ers',
		'2020-09-15',
		'Denise DeBartolo York',
		'Al Guido',
		'Kyle Shanahan',
		'John Lynch'
	],
	[
		'Seattle Seahawks',
		'2020-09-15',
		'Jody Allen',
		'Chuck Arnold',
		'Pete Carroll',
		'John Schneider'
	],
	[
		'Buffalo Bills',
		'2022-09-01',
		'Terry Pegula Kim Pegula',
		null,
		'Sean McDermott',
		'Brandon Beane'
	],
	['Miami Dolphins', '2022-09-01', 'Stephen M. Ross', null, 'Mike McDaniel', 'Chris Grier'],
	[
		'New England Patriots',
		'2022-09-01',
		'Robert Kraft',
		'Jonathan Kraft',
		'Bill Belichick',
		'Bill Belichick ( de facto )'
	],
	[
		'New York Jets',
		'2022-09-01',
		'Woody and Christopher Johnson',
		'Hymie Elhai',
		'Robert Saleh',
		'Joe Douglas'
	],
	[
		'Baltimore Ravens',
		'2022-09-01',
		'Steve Bisciotti',
		'Sashi Brown',
		'John Harbaugh',
		'Eric DeCosta'
	],
	[
		'Cincinnati Bengals',
		'2022-09-01',
		'Mike Brown',
		'Mike Brown',
		'Zac Taylor',
		'Mike Brown ( de facto )'
	],
	[
		'Cleveland Browns',
		'2022-09-01',
		'Jimmy Haslam Dee Haslam',
		'J.W. Johnson (de facto as part owner/EVP)',
		'Kevin Stefanski',
		'Andrew Berry'
	],
	[
		'Pittsburgh Steelers',
		'2022-09-01',
		'Rooney family',
		'Art Rooney II',
		'Mike Tomlin',
		'Omar Khan'
	],
	['Houston Texans', '2022-09-01', 'Janice McNair', 'Greg Grissom', 'Lovie Smith', 'Nick Caserio'],
	['Indianapolis Colts', '2022-09-01', 'Jim Irsay', null, 'Frank Reich', 'Chris Ballard'],
	[
		'Jacksonville Jaguars',
		'2022-09-01',
		'Shahid Khan',
		'Mark Lamping',
		'Doug Pederson',
		'Trent Baalke'
	],
	[
		'Tennessee Titans',
		'2022-09-01',
		'Amy Adams Strunk',
		'Burke Nihill',
		'Mike Vrabel',
		'Jon Robinson'
	],
	[
		'Denver Broncos',
		'2022-09-01',
		'Rob Walton',
		'Damani Leech',
		'Nathaniel Hackett',
		'George Paton'
	],
	['Kansas City Chiefs', '2022-09-01', 'Hunt family', 'Mark Donovan', 'Andy Reid', 'Brett Veach'],
	[
		'Las Vegas Raiders',
		'2022-09-01',
		'Mark and Carol Davis (majority owner)',
		'Sandra Douglass Morgan',
		'Josh McDaniels',
		'Dave Ziegler'
	],
	['Los Angeles Chargers', '2022-09-01', 'Dean Spanos', null, 'Brandon Staley', 'Tom Telesco'],
	['Dallas Cowboys', '2022-09-01', 'Jerry Jones', 'Jerry Jones', 'Mike McCarthy', 'Jerry Jones'],
	[
		'New York Giants',
		'2022-09-01',
		'John Mara, Steve Tisch',
		'John Mara',
		'Brian Daboll',
		'Joe Schoen'
	],
	[
		'Philadelphia Eagles',
		'2022-09-01',
		'Jeffrey Lurie',
		'Don Smolenski',
		'Nick Sirianni',
		'Howie Roseman'
	],
	[
		'Washington Commanders',
		'2022-09-01',
		'Daniel Snyder',
		'Jason Wright',
		'Ron Rivera',
		'Martin Mayhew'
	],
	[
		'Chicago Bears',
		'2022-09-01',
		'Virginia Halas McCaskey',
		'Ted Phillips',
		'Matt Eberflus',
		'Ryan Poles'
	],
	['Detroit Lions', '2022-09-01', 'Sheila Ford Hamp', 'Rod Wood', 'Dan Campbell', 'Brad Holmes'],
	[
		'Green Bay Packers',
		'2022-09-01',
		'Green Bay Packers, Inc. (537,460 stockholders – governed by a Board of Directors )',
		'Mark H. Murphy',
		'Matt LaFleur',
		'Brian Gutekunst'
	],
	[
		'Minnesota Vikings',
		'2022-09-01',
		'Zygi, Leonard and Mark Wilf',
		'Mark Wilf',
		"Kevin O'Connell",
		'Kwesi Adofo-Mensah'
	],
	['Atlanta Falcons', '2022-09-01', 'Arthur Blank', 'Rich McKay', 'Arthur Smith', 'Terry Fontenot'],
	[
		'Carolina Panthers',
		'2022-09-01',
		'David Tepper',
		'Kristi Coleman',
		'Matt Rhule',
		'Scott Fitterer'
	],
	[
		'New Orleans Saints',
		'2022-09-01',
		'Gayle Benson',
		'Dennis Lauscha',
		'Dennis Allen',
		'Mickey Loomis'
	],
	['Tampa Bay Buccaneers', '2022-09-01', 'Glazer family', null, 'Todd Bowles', 'Jason Licht'],
	[
		'Arizona Cardinals',
		'2022-09-01',
		'Michael Bidwill',
		'Michael Bidwill',
		'Kliff Kingsbury',
		'Steve Keim'
	],
	['Los Angeles Rams', '2022-09-01', 'Stan Kroenke', 'Kevin Demoff', 'Sean McVay', 'Les Snead'],
	[
		'San Francisco 49ers',
		'2022-09-01',
		'49ers Enterprises',
		'Al Guido',
		'Kyle Shanahan',
		'John Lynch'
	],
	[
		'Seattle Seahawks',
		'2022-09-01',
		'The Paul Allen Trust',
		'Chuck Arnold',
		'Pete Carroll',
		'John Schneider'
	],
	[
		'Buffalo Bills',
		'2024-09-01',
		'Terry Pegula Kim Pegula',
		'Terry Pegula',
		'Sean McDermott',
		'Brandon Beane'
	],
	[
		'Miami Dolphins',
		'2024-09-01',
		'Stephen M. Ross',
		'Tom Garfinkel',
		'Mike McDaniel',
		'Chris Grier'
	],
	[
		'New England Patriots',
		'2024-09-01',
		'Robert Kraft',
		'Jonathan Kraft',
		'Jerod Mayo',
		'Eliot Wolf'
	],
	[
		'New York Jets',
		'2024-09-01',
		'Woody and Christopher Johnson',
		'Hymie Elhai',
		'Robert Saleh',
		'Joe Douglas'
	],
	[
		'Baltimore Ravens',
		'2024-09-01',
		'Steve Bisciotti',
		'Sashi Brown',
		'John Harbaugh',
		'Eric DeCosta'
	],
	['Cincinnati Bengals', '2024-09-01', 'Mike Brown', 'Mike Brown', 'Zac Taylor', 'Duke Tobin'],
	[
		'Cleveland Browns',
		'2024-09-01',
		'Jimmy Haslam Dee Haslam',
		'David Jenkins',
		'Kevin Stefanski',
		'Andrew Berry'
	],
	[
		'Pittsburgh Steelers',
		'2024-09-01',
		'Rooney family',
		'Art Rooney II',
		'Mike Tomlin',
		'Omar Khan'
	],
	['Houston Texans', '2024-09-01', 'Cal McNair', 'Greg Grissom', 'DeMeco Ryans', 'Nick Caserio'],
	['Indianapolis Colts', '2024-09-01', 'Jim Irsay', null, 'Shane Steichen', 'Chris Ballard'],
	[
		'Jacksonville Jaguars',
		'2024-09-01',
		'Shahid Khan',
		'Mark Lamping',
		'Doug Pederson',
		'Trent Baalke'
	],
	[
		'Tennessee Titans',
		'2024-09-01',
		'Amy Adams Strunk',
		'Burke Nihill',
		'Brian Callahan',
		'Ran Carthon'
	],
	['Denver Broncos', '2024-09-01', 'Rob Walton', 'Damani Leech', 'Sean Payton', 'George Paton'],
	['Kansas City Chiefs', '2024-09-01', 'Hunt family', 'Mark Donovan', 'Andy Reid', 'Brett Veach'],
	[
		'Las Vegas Raiders',
		'2024-09-01',
		'Mark & Carol Davis',
		'Sandra Douglass Morgan',
		'Antonio Pierce',
		'Tom Telesco'
	],
	[
		'Los Angeles Chargers',
		'2024-09-01',
		'Dean Spanos',
		'A. G. Spanos',
		'Jim Harbaugh',
		'Joe Hortiz'
	],
	['Dallas Cowboys', '2024-09-01', 'Jerry Jones', 'Jerry Jones', 'Mike McCarthy', 'Jerry Jones'],
	[
		'New York Giants',
		'2024-09-01',
		'John Mara, Chris Mara, Steve Tisch',
		'John Mara',
		'Brian Daboll',
		'Joe Schoen'
	],
	[
		'Philadelphia Eagles',
		'2024-09-01',
		'Jeffrey Lurie',
		'Don Smolenski',
		'Nick Sirianni',
		'Howie Roseman'
	],
	['Washington Commanders', '2024-09-01', 'Josh Harris', null, 'Dan Quinn', 'Adam Peters'],
	[
		'Chicago Bears',
		'2024-09-01',
		'Virginia Halas McCaskey',
		'Kevin Warren',
		'Matt Eberflus',
		'Ryan Poles'
	],
	['Detroit Lions', '2024-09-01', 'Sheila Ford Hamp', 'Rod Wood', 'Dan Campbell', 'Brad Holmes'],
	[
		'Green Bay Packers',
		'2024-09-01',
		'Green Bay Packers, Inc. (537,460 stockholders – governed by a Board of Directors )',
		'Mark Murphy',
		'Matt LaFleur',
		'Brian Gutekunst'
	],
	[
		'Minnesota Vikings',
		'2024-09-01',
		'Zygi, Leonard and Mark Wilf',
		'Mark Wilf',
		"Kevin O'Connell",
		'Kwesi Adofo-Mensah'
	],
	[
		'Atlanta Falcons',
		'2024-09-01',
		'Arthur Blank',
		'Greg Beadles',
		'Raheem Morris',
		'Terry Fontenot'
	],
	[
		'Carolina Panthers',
		'2024-09-01',
		'David Tepper',
		'Kristi Coleman',
		'Dave Canales',
		'Dan Morgan'
	],
	[
		'New Orleans Saints',
		'2024-09-01',
		'Gayle Benson',
		'Dennis Lauscha',
		'Dennis Allen',
		'Mickey Loomis'
	],
	[
		'Tampa Bay Buccaneers',
		'2024-09-01',
		'Glazer family',
		'Darcie Glazer Kassewitz',
		'Todd Bowles',
		'Jason Licht'
	],
	[
		'Arizona Cardinals',
		'2024-09-01',
		'Michael Bidwill',
		'Michael Bidwill',
		'Jonathan Gannon',
		'Monti Ossenfort'
	],
	['Los Angeles Rams', '2024-09-01', 'Stan Kroenke', 'Kevin Demoff', 'Sean McVay', 'Les Snead'],
	[
		'San Francisco 49ers',
		'2024-09-01',
		'York family (majority)',
		'Al Guido',
		'Kyle Shanahan',
		'John Lynch'
	],
	[
		'Seattle Seahawks',
		'2024-09-01',
		'The Paul Allen Estate',
		'Chuck Arnold',
		'Mike Macdonald',
		'John Schneider'
	],
	[
		'Buffalo Bills',
		'2026-12-01',
		'Terry Pegula Arctos Partners LP Estate of Kim Pegula Carter, McGrady, Altidore et al.',
		'Terry Pegula',
		'Joe Brady',
		'Brandon Beane'
	],
	['Miami Dolphins', '2026-12-01', 'Stephen Ross', null, 'Jeff Hafley', 'Jon-Eric Sullivan'],
	[
		'New England Patriots',
		'2026-12-01',
		'Kraft Group Robert Kraft, Chairman',
		'Jonathan Kraft',
		'Mike Vrabel',
		'Eliot Wolf'
	],
	[
		'New York Jets',
		'2026-12-01',
		'Woody Johnson and Christopher Johnson',
		'Hymie Elhai',
		'Aaron Glenn',
		'Darren Mougey'
	],
	[
		'Baltimore Ravens',
		'2026-12-01',
		'Steve Bisciotti',
		'Sashi Brown',
		'Jesse Minter',
		'Eric DeCosta'
	],
	['Cincinnati Bengals', '2026-12-01', 'Mike Brown', null, 'Zac Taylor', 'Duke Tobin'],
	[
		'Cleveland Browns',
		'2026-12-01',
		'Jimmy Haslam Dee Haslam',
		'David Jenkins',
		'Todd Monken',
		'Andrew Berry'
	],
	[
		'Pittsburgh Steelers',
		'2026-12-01',
		'Rooney family',
		'Art Rooney II',
		'Mike McCarthy',
		'Omar Khan'
	],
	['Houston Texans', '2026-12-01', 'Cal McNair', 'Mike Tomon', 'DeMeco Ryans', 'Nick Caserio'],
	[
		'Indianapolis Colts',
		'2026-12-01',
		'Carlie Irsay-Gordon',
		null,
		'Shane Steichen',
		'Ed Dodds (interim)'
	],
	[
		'Jacksonville Jaguars',
		'2026-12-01',
		'Shahid Khan',
		'Mark Lamping',
		'Liam Coen',
		'James Gladstone'
	],
	[
		'Tennessee Titans',
		'2026-12-01',
		'Adams family',
		'Burke Nihill',
		'Robert Saleh',
		'Mike Borgonzi'
	],
	['Denver Broncos', '2026-12-01', 'Rob Walton', 'Damani Leech', 'Sean Payton', 'George Paton'],
	['Kansas City Chiefs', '2026-12-01', 'Hunt family', 'Mark Donovan', 'Andy Reid', 'Brett Veach'],
	[
		'Las Vegas Raiders',
		'2026-12-01',
		'Mark Davis',
		'Sandra Douglass Morgan',
		'Klint Kubiak',
		'John Spytek'
	],
	[
		'Los Angeles Chargers',
		'2026-12-01',
		'Dean Spanos',
		'A. G. Spanos',
		'Jim Harbaugh',
		'Joe Hortiz'
	],
	['Dallas Cowboys', '2026-12-01', 'Jerry Jones', null, 'Brian Schottenheimer', 'Jerry Jones'],
	[
		'New York Giants',
		'2026-12-01',
		'John Mara Steve Tisch',
		'John Mara',
		'John Harbaugh',
		'Joe Schoen'
	],
	[
		'Philadelphia Eagles',
		'2026-12-01',
		'Jeffrey Lurie',
		'Don Smolenski',
		'Nick Sirianni',
		'Howie Roseman'
	],
	['Washington Commanders', '2026-12-01', 'Josh Harris', 'Mark Clouse', 'Dan Quinn', 'Adam Peters'],
	['Chicago Bears', '2026-12-01', 'George McCaskey', 'Kevin Warren', 'Ben Johnson', 'Ryan Poles'],
	[
		'Detroit Lions',
		'2026-12-01',
		'Sheila Ford Hamp',
		'Richard Haddad',
		'Dan Campbell',
		'Brad Holmes'
	],
	[
		'Green Bay Packers',
		'2026-12-01',
		'Green Bay Packers, Inc.',
		'Ed Policy',
		'Matt LaFleur',
		'Brian Gutekunst'
	],
	['Minnesota Vikings', '2026-12-01', 'Zygi Wilf', 'Mark Wilf', "Kevin O'Connell", 'Nolan Teasley'],
	[
		'Atlanta Falcons',
		'2026-12-01',
		'Arthur Blank',
		'Greg Beadles',
		'Kevin Stefanski',
		'Ian Cunningham'
	],
	[
		'Carolina Panthers',
		'2026-12-01',
		'David Tepper',
		'Kristi Coleman',
		'Dave Canales',
		'Dan Morgan'
	],
	[
		'New Orleans Saints',
		'2026-12-01',
		'Gayle Benson',
		'Dennis Lauscha',
		'Kellen Moore',
		'Mickey Loomis'
	],
	[
		'Tampa Bay Buccaneers',
		'2026-12-01',
		'Glazer family',
		'Darcie Glazer Kassewitz',
		'Todd Bowles',
		'Jason Licht'
	],
	['Arizona Cardinals', '2026-12-01', 'Michael Bidwill', null, 'Mike LaFleur', 'Monti Ossenfort'],
	['Los Angeles Rams', '2026-12-01', 'Stan Kroenke', 'Kevin Demoff', 'Sean McVay', 'Les Snead'],
	[
		'San Francisco 49ers',
		'2026-12-01',
		'Jed York (Controlling)',
		'Al Guido',
		'Kyle Shanahan',
		'John Lynch'
	],
	[
		'Seattle Seahawks',
		'2026-12-01',
		'Neeru Khosla',
		'Chuck Arnold',
		'Mike Macdonald',
		'John Schneider'
	]
];

/** Five days with one run each, or the last day run twice by accident. */
export const scenarios = ['history', 'rerun'] as const;
export type Scenario = (typeof scenarios)[number];

/** A row as it sits in `personnel`: the surrogate id the database gave it, then the row. */
export interface DbRow {
	personnel_id: number;
	row: PersonnelRow;
}

export function tableRows(scenario: Scenario): DbRow[] {
	const last = DAYS[DAYS.length - 1];
	const rows =
		scenario === 'history'
			? ROWS
			: [...ROWS.filter((r) => r[1] === last), ...ROWS.filter((r) => r[1] === last)];
	return rows.map((row, i) => ({ personnel_id: i + 1, row }));
}

/** What two rows must share to count as duplicates. */
export const keys = ['all', 'noId', 'content'] as const;
export type Key = (typeof keys)[number];

export const PEOPLE = ['owner', 'president', 'head_coach', 'general_manager'] as const;

/** The pandas call for each key, on a frame read from the table (`pd.read_sql`). */
export const CALLS: Record<Key, string> = {
	all: 'df.drop_duplicates()',
	noId: "df.drop_duplicates(subset=df.columns.drop('personnel_id'))",
	content:
		"df.drop_duplicates(subset=['team_name', 'owner', 'president', 'head_coach', 'general_manager'])"
};

function signature({ personnel_id, row }: DbRow, key: Key): string {
	const [team, , ...people] = row;
	if (key === 'all') return JSON.stringify([personnel_id, ...row]);
	if (key === 'noId') return JSON.stringify(row);
	return JSON.stringify([team, ...people]);
}

export interface Kept {
	db: DbRow;
	/** False when an earlier row has the same signature (keep='first'). */
	kept: boolean;
	/** For a dropped row: the personnel_id of the row it repeats. */
	duplicateOf: number | null;
}

/** `drop_duplicates(keep='first')`: every row, marked kept or dropped. */
export function dedupe(rows: DbRow[], key: Key): Kept[] {
	const first = new Map<string, number>();
	return rows.map((db) => {
		const sig = signature(db, key);
		const seen = first.get(sig);
		if (seen !== undefined) return { db, kept: false, duplicateOf: seen };
		first.set(sig, db.personnel_id);
		return { db, kept: true, duplicateOf: null };
	});
}

export const keptCount = (scenario: Scenario, key: Key) =>
	dedupe(tableRows(scenario), key).filter((k) => k.kept).length;

/** The teams the lesson shows row by row: no change, some changes, a change every day. */
export const SHOWN = ['Kansas City Chiefs', 'New England Patriots', 'Las Vegas Raiders'] as const;

const lit = (v: string | number | null) =>
	v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "''")}'`;

/** The scenario's rows as a table `personnel_rows` (team_name instead of team_id). Plain SQL. */
export function setupSql(scenario: Scenario): string {
	const values = tableRows(scenario)
		.map(({ personnel_id, row }) => `  (${[personnel_id, ...row].map(lit).join(', ')})`)
		.join(',\n');
	return `DROP TABLE IF EXISTS personnel_rows;
CREATE TABLE personnel_rows (personnel_id INTEGER, team_name TEXT, extraction_date TEXT,
  owner TEXT, president TEXT, head_coach TEXT, general_manager TEXT);
INSERT INTO personnel_rows VALUES
${values};`;
}

/** DISTINCT treats two NULLs as the same value, so it agrees with drop_duplicates. */
export const QUERY = `SELECT COUNT(*) AS rows_in,
  (SELECT COUNT(*) FROM (
     SELECT DISTINCT team_name, owner, president, head_coach, general_manager
     FROM personnel_rows) AS d) AS distinct_states
FROM personnel_rows;`;

/** `drop_duplicates(keep='last')`: the same marking, but the latest row of each group survives. */
export function dedupeLast(rows: DbRow[], key: Key): Kept[] {
	return dedupe([...rows].reverse(), key).reverse();
}
