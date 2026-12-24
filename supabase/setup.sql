-- GUMPLE database. Safe to run more than once.
create table if not exists questions (
  id text primary key,
  category text not null check (category in ('history','people','world','property','business','everyday','wildcard')),
  question text not null,
  clarification text not null default '',
  answer numeric not null check (answer > 0),
  answer_min numeric,
  answer_max numeric,
  currency char(3) not null,
  period text not null,
  difficulty int not null default 2 check (difficulty between 1 and 3),
  explanation text not null,
  source text not null,
  source_url text not null,
  status text not null default 'draft' check (status in ('draft','approved')),
  created_at timestamptz not null default now(),
  check ((answer_min is null and answer_max is null)
      or (answer_min > 0 and answer_min <= answer and answer <= answer_max))
);

-- Which question sits in which slot on which day. Fill in rows ahead of time to
-- plan a day by hand; the site fills any slot left empty when that day begins.
create table if not exists daily_games (
  game_date date not null,
  position int not null check (position between 1 and 7),
  question_id text not null references questions(id),
  primary key (game_date, position),
  unique (game_date, question_id)
);

create table if not exists players (
  id uuid primary key,
  name text check (char_length(name) between 2 and 20),
  created_at timestamptz not null default now()
);

-- The primary key is what locks an answer: a second guess cannot be stored.
create table if not exists guesses (
  player_id uuid not null references players(id) on delete cascade,
  game_date date not null,
  position int not null check (position between 1 and 7),
  question_id text not null references questions(id),
  guess numeric not null check (guess >= 0),
  score int not null check (score between 0 and 100),
  created_at timestamptz not null default now(),
  primary key (player_id, game_date, position)
);

-- Version 2: country choice, timed turns and same-day exchange rates.
alter table players add column if not exists country char(2);
alter table guesses alter column guess drop not null; -- Empty means time ran out.
alter table guesses add column if not exists local_guess numeric;
alter table guesses add column if not exists currency char(3);

-- When each question was first shown, so the server can enforce the timer.
create table if not exists turns (
  player_id uuid not null references players(id) on delete cascade,
  game_date date not null,
  position int not null check (position between 1 and 7),
  started_at timestamptz not null,
  primary key (player_id, game_date, position)
);

-- Units of each currency per US dollar. One set per game, so a day is fair to all.
create table if not exists exchange_rates (
  game_date date primary key,
  rates jsonb not null
);

create table if not exists results (
  player_id uuid not null references players(id) on delete cascade,
  game_date date not null,
  total int not null check (total between 0 and 700),
  completed_at timestamptz not null default now(),
  primary key (player_id, game_date)
);
create index if not exists results_by_day on results (game_date, total desc, completed_at);

-- Close Supabase's public API to these tables, so answers cannot be read from a
-- browser. The site connects to the database directly and is not affected.
alter table questions enable row level security;
alter table daily_games enable row level security;
alter table players enable row level security;
alter table guesses enable row level security;
alter table results enable row level security;
alter table turns enable row level security;
alter table exchange_rates enable row level security;

-- Questions, built from data/questions.ts. Existing questions are left as they are.
insert into questions (id, category, question, clarification, answer, answer_min, answer_max, currency, period, difficulty, explanation, source, source_url, status) values
('his-001', 'history', 'How much did it cost to build the Eiffel Tower?', 'Total construction cost when it was finished in 1889, not adjusted for inflation.', 1500000, null, null, 'USD', '1889', 3, 'The final bill was about 7.8 million French gold francs, or roughly $1.5 million USD at the time.', 'Live Science', 'https://www.livescience.com/29391-eiffel-tower.html', 'approved'),
('his-002', 'history', 'What did the United States pay Russia for Alaska?', 'The purchase price agreed in 1867, not adjusted for inflation.', 7200000, null, null, 'USD', '1867', 2, 'The US paid $7.2 million USD, a sum equal to about $136 million USD in 2025.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Alaska_Purchase', 'approved'),
('his-009', 'history', 'How much did a full set of knight''s armor cost in today''s money?', 'A ready-made set of plate armor bought in England in 1441, based on how many days of pay it cost.', 27500, 15000, 40000, 'CAD', '1441', 2, 'A set cost 100 to 166 days'' wages. At $150 CAD to $240 CAD a day, that is about $15,000 CAD to $40,000 CAD now. A custom set for a wealthy knight cost far more.', 'ArmStreet, citing Alan Williams', 'https://armstreet.com/news/the-cost-of-plate-armor-in-modern-money', 'approved'),
('his-010', 'history', 'What did a bottle of Coca-Cola cost for about 70 years?', 'The US price from 1886 until the late 1950s.', 0.05, null, null, 'USD', '1886-1959', 1, 'Coke stayed at 5 cents for around 70 years. The last nickel Cokes were gone by 1959.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Fixed_price_of_Coca-Cola_from_1886_to_1959', 'approved'),
('his-011', 'history', 'What did it cost to get into Disneyland when it opened?', 'One adult admission in July 1955, not adjusted for inflation. Rides cost extra.', 1, null, null, 'USD', '1955', 1, 'Adults paid $1 USD and children paid 50 cents. Rides needed their own tickets.', 'CNBC', 'https://www.cnbc.com/2015/07/17/this-is-how-much-disneyland-cost-when-it-opened.html', 'approved'),
('his-012', 'history', 'What did a McDonald''s hamburger cost in 1955?', 'At Ray Kroc''s first restaurant in Des Plaines, Illinois, not adjusted for inflation.', 0.15, null, null, 'USD', '1955', 1, 'A hamburger was 15 cents. A cheeseburger was 19 cents and fries were 10 cents.', 'Mental Floss', 'https://www.mentalfloss.com/article/62573/what-hamburgers-and-milkshakes-cost-mcdonalds-1955', 'approved'),
('his-013', 'history', 'How much did the Titanic cost to build?', 'The reported cost of the ship, finished in 1912, not adjusted for inflation.', 7500000, null, null, 'USD', '1912', 2, 'The ship cost about $7.5 million USD, or roughly $200 million USD in today''s money.', 'History.com', 'https://www.history.com/news/titanic-facts-construction-passengers-sinking-discovery', 'approved'),
('his-014', 'history', 'What did the cheapest ticket on the Titanic cost?', 'A typical third-class ticket in 1912, not adjusted for inflation.', 7, null, null, 'GBP', '1912', 2, 'A third-class ticket was about £7 GBP, or around $35 USD at the time.', 'Cruise Mummy', 'https://www.cruisemummy.co.uk/titanic-ticket-prices/', 'approved'),
('his-015', 'history', 'What was the price of the best suite on the Titanic?', 'The top first-class suite for the 1912 crossing, not adjusted for inflation.', 870, null, null, 'GBP', '1912', 3, 'The top suite was listed at £870 GBP, more than 120 times the price of a third-class ticket.', 'Cruise Mummy', 'https://www.cruisemummy.co.uk/titanic-ticket-prices/', 'approved'),
('his-016', 'history', 'What did it cost to drive across the Golden Gate Bridge when it opened?', 'The one-way car toll in 1937, not adjusted for inflation.', 0.5, null, null, 'USD', '1937', 2, 'Drivers paid 50 cents each way. Walking across cost 5 cents.', 'Marin Magazine', 'https://marinmagazine.com/?p=78477', 'approved'),
('his-017', 'history', 'What did a gallon of gas cost in the US in 1950?', 'The average price for one US gallon (3.8 liters), not adjusted for inflation.', 0.27, null, null, 'USD', '1950', 2, 'Gas averaged 27 cents a gallon in 1950, and was still only 30 cents in 1959.', 'RetroWow', 'https://retrowow.co.uk/social_history/50s/how_much_did_things_cost_usa.php', 'approved'),
('peo-006', 'people', 'What was the designer of the Nike Swoosh originally paid for it?', 'Carolyn Davidson''s original fee in 1971.', 35, null, null, 'USD', '1971', 2, 'Davidson, then a design student, invoiced $35 USD for the logo.', 'Nike', 'https://about.nike.com/en/stories/nike-swoosh-logo-history', 'approved'),
('peo-009', 'people', 'What was Microsoft''s CEO paid in total in 2026?', 'Satya Nadella''s total pay for the 2026 fiscal year, including stock awards.', 90628977, null, null, 'USD', 'Fiscal year 2026', 2, 'Nadella''s package came to $90,628,977 USD, down from $96.5 million USD the year before. Only $2.5 million USD of it was salary.', 'Microsoft 2026 proxy statement (SEC)', 'https://www.sec.gov/Archives/edgar/data/0000789019/000119312526427849/d61756ddef14a.htm', 'approved'),
('peo-010', 'people', 'What does the typical Microsoft employee earn in a year?', 'The median employee''s total pay for the 2026 fiscal year, as reported by Microsoft.', 215057, null, null, 'USD', 'Fiscal year 2026', 2, 'The median was $215,057 USD. The CEO made 421 times as much.', 'Gloom, from Microsoft''s 2026 proxy', 'https://gloom.sh/stocks/msft/proxy/2026', 'approved'),
('peo-011', 'people', 'What did Twitter pay for its first bird logo?', 'The price of the stock image it used in 2006.', 15, 10, 15, 'USD', '2006', 2, 'Twitter paid $10 USD to $15 USD on a stock image site. The artist, Simon Oxley, received $2 USD to $6 USD of that.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Simon_Oxley', 'approved'),
('peo-012', 'people', 'What were Superman''s creators paid for the rights to him?', 'The amount Jerry Siegel and Joe Shuster received in 1938, not adjusted for inflation.', 130, null, null, 'USD', '1938', 2, 'They sold every right to Superman for $130 USD. The check even spelled their names wrong.', 'NBC News', 'https://www.nbcnews.com/news/world/check-bought-superman-rights-130-sells-160-000-flna719598', 'approved'),
('peo-013', 'people', 'What did the inventors of insulin sell the patent for?', 'What the University of Toronto paid Banting, Best and Collip.', 1, null, null, 'CAD', '1923', 1, 'They took a token $1 CAD so that the drug would be available to everyone.', 'University of Toronto Libraries', 'https://fisherdigitus.library.utoronto.ca/exhibits/show/insulin100/archival-highlights', 'approved'),
('peo-014', 'people', 'What did each star of Friends earn per episode in season one?', 'The reported pay for each of the six main actors in 1994, not adjusted for inflation.', 22500, null, null, 'USD', '1994', 2, 'Each of them made $22,500 USD an episode. By the end they were making over 40 times that.', 'Fox Business', 'https://www.foxbusiness.com/media/friends-cast-salary', 'approved'),
('peo-015', 'people', 'What did each star of Friends earn per episode by the end?', 'The pay for each of the six main actors in the last two seasons.', 1000000, null, null, 'USD', '2002-2004', 1, 'All six negotiated together and got $1 million USD an episode each.', 'CNN Money', 'https://money.cnn.com/2002/02/12/companies/friends/index.htm', 'approved'),
('peo-016', 'people', 'How much does the Tooth Fairy leave for one tooth?', 'The US average in Delta Dental''s 2026 survey of 1,000 parents.', 5.84, null, null, 'USD', '2026', 1, 'The average was $5.84 USD, up from $1.30 USD when the survey began in 1998.', 'Delta Dental of Massachusetts', 'https://www.deltadentalma.com/our-company/pressroom/press-releases/2026/the-tooth-fairy-gives-kids-a-raise', 'approved'),
('peo-017', 'people', 'What is the Prime Minister of Canada paid in a year?', 'Salary from 1 April 2026, before allowances.', 435400, null, null, 'CAD', 'From April 2026', 2, 'The pay is $435,400 CAD. Half is for being a member of Parliament and half is for running the country.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Prime_Minister_of_Canada', 'approved'),
('peo-018', 'people', 'What did Lord Stanley pay for the original Stanley Cup?', 'The silver bowl he bought in 1892, not adjusted for inflation.', 48.67, null, null, 'USD', '1892', 2, 'The bowl cost 10 guineas, or $48.67 USD at the time.', 'Hockey Hall of Fame', 'https://hhof.com/StanleyCupJournal/exSCJ_08.shtml', 'approved'),
('wor-009', 'world', 'What does a horse cost in Mongolia?', 'Average market prices in July 2026, from Mongolia''s statistics office.', 1950000, 1700000, 2200000, 'MNT', 'July 2026', 3, 'A four-year-old horse averaged 1.7 million MNT (Mongolian tugrik) and a gelding 2.2 million MNT.', 'Mongolia Daily, from the National Statistics Office', 'https://mongolia.robertritz.com/daily/mongolia-daily-russia-agrees-extra-fuel-central-bank-calls-meeting-miat-reschedules-flights/', 'approved'),
('wor-010', 'world', 'What does a US zoo pay China each year for a pair of pandas?', 'The annual fee at the National Zoo in Washington, D.C.', 1000000, null, null, 'USD', '2024-2034', 1, 'The zoo pays $1 million USD a year, and any cubs go to China by age four.', 'NPR', 'https://www.npr.org/2025/01/24/nx-s1-5272416/panda-diplomacy-china-dc-zoo', 'approved'),
('wor-011', 'world', 'How much money do people throw into Rome''s Trevi Fountain in a year?', 'The coins collected in 2025.', 1860000, null, null, 'EUR', '2025', 2, 'About €1.86 million EUR was scooped out in 2025. It goes to a charity that helps people in need.', 'Ynetnews', 'https://www.ynetnews.com/travel/article/r1wvy7eyxg', 'approved'),
('wor-012', 'world', 'What did the most expensive tuna ever sell for?', 'A 243 kg bluefin sold at Tokyo''s first fish auction of 2026.', 510000000, null, null, 'JPY', 'January 2026', 3, 'A sushi chain owner paid 510 million JPY (Japanese yen), beating his own record from 2019.', 'CBS News', 'https://www.cbsnews.com/amp/news/bluefin-tuna-record-3-2-million-tokyo-auction-massive', 'approved'),
('wor-013', 'world', 'What was a 100 trillion dollar bill from Zimbabwe worth in the end?', 'What Zimbabwe''s central bank paid for one in 2015.', 0.4, null, null, 'USD', '2015', 1, 'The bank gave 40 US cents for each one. Collectors paid far more, up to $35 USD on eBay.', 'Yahoo News / Reuters', 'https://au.news.yahoo.com/zimbabwes-old-quadrillions-worth-more-164252438.html', 'approved'),
('wor-014', 'world', 'What is Canada''s federal minimum wage per hour?', 'The rate from 1 April 2026.', 18.15, null, null, 'CAD', 'From April 2026', 1, 'The federal rate rose to $18.15 CAD an hour in April 2026.', 'Quartz', 'https://qz.com/world-leaders-salaries-ranked', 'approved'),
('wor-015', 'world', 'What did it cost Canada to make 100 pennies?', 'The production cost in 2012, when Canada phased the penny out.', 1.6, null, null, 'CAD', '2012', 2, 'Each penny cost 1.6 cents to make, so $1 CAD worth of them cost $1.60 CAD.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Withdrawal_of_low-denomination_coins', 'approved'),
('wor-016', 'world', 'What did the United States pay Denmark for the Virgin Islands?', 'The 1917 purchase price, not adjusted for inflation.', 25000000, null, null, 'USD', '1917', 2, 'The US paid $25 million USD in gold coin for three islands.', 'History.com', 'https://www.history.com/articles/us-virgin-islands-denmark-purchase', 'approved'),
('wor-017', 'world', 'What did the United States pay Spain for the Philippines?', 'The amount in the 1898 Treaty of Paris, not adjusted for inflation.', 20000000, null, null, 'USD', '1898', 3, 'The US paid $20 million USD after the Spanish-American War.', 'Gulf News', 'https://gulfnews.com/world/americas/how-much-the-us-paid-for-alaska-in-1867-for-the-philippines-in-1898-and-the-virgin-islands-in-1916-1.500416563', 'approved'),
('wor-018', 'world', 'What does it cost to visit the Trevi Fountain up close?', 'The admission fee for tourists introduced in 2026.', 2, null, null, 'EUR', '2026', 1, 'Tourists pay €2 EUR to get close to the fountain, before throwing any coins in.', 'UNN', 'https://unn.ua/en/amp/minus-238-thousand-euros-why-tourists-have-started-throwing-fewer-coins-into-the-trevi-fountain', 'approved'),
('pro-009', 'property', 'What did Stonehenge sell for at auction?', 'The winning bid in 1915, not adjusted for inflation.', 6600, null, null, 'GBP', '1915', 2, 'Cecil Chubb paid £6,600 GBP. The story goes that his wife had sent him to buy chairs. He gave it to the nation three years later.', 'English Heritage', 'https://www.english-heritage.org.uk/about/search-news/stonehenge-sold-100-years-ago/', 'approved'),
('pro-010', 'property', 'What did an American pay to buy London Bridge?', 'The 1968 price for the old bridge, before moving it to Arizona.', 2460000, null, null, 'USD', '1968', 2, 'Robert McCulloch paid $2,460,000 USD and had it rebuilt in Lake Havasu City, Arizona.', 'History.com', 'https://www.history.com/.amp/news/how-london-bridge-ended-up-in-arizona', 'approved'),
('pro-011', 'property', 'What did it cost to move London Bridge to Arizona?', 'Taking it apart, shipping it and trucking it there after the 1968 sale. The bridge itself is not included.', 7000000, null, null, 'USD', '1968-1971', 3, 'Moving it cost about $7 million USD, nearly three times what the bridge itself cost.', 'AARP', 'https://www.aarp.org/events-history/london-bridge-arizona-50-years-ago-2018/', 'approved'),
('pro-012', 'property', 'What did the Home Alone house sell for?', 'The house near Chicago, sold in January 2025.', 5500000, null, null, 'USD', '2025', 1, 'It sold for $5.5 million USD. The sellers had paid $1.585 million USD in 2012.', 'TMZ', 'https://www.tmz.com/2025/01/16/home-alone-house-sells-iconic-illinois-mansion/', 'approved'),
('pro-013', 'property', 'How much did the original Hollywood Sign cost?', 'The sign put up in 1923, not adjusted for inflation.', 21000, null, null, 'USD', '1923', 2, 'It cost $21,000 USD. It read Hollywoodland, and was a housing ad meant to last 18 months.', 'Hollywood Sign Trust', 'https://www.hollywoodsign.org/history/a-sign-is-born', 'approved'),
('pro-014', 'property', 'How much did it cost to carve Mount Rushmore?', 'The total for 14 years of work, finished in 1941, not adjusted for inflation.', 989992.32, null, null, 'USD', '1927-1941', 2, 'The whole mountain cost $989,992.32 USD.', 'National Park Service', 'https://webarchive.library.unt.edu/eot2008/20081009044032/http://www.nps.gov/moru/faqs.htm', 'approved'),
('pro-015', 'property', 'How much did the Golden Gate Bridge cost to build?', 'The total when it opened in 1937, not adjusted for inflation.', 35000000, null, null, 'USD', '1937', 2, 'It cost $35 million USD, all paid back from tolls by 1971.', 'Golden Gate Bridge District', 'https://www.goldengate.org/bridge/history-research/bridge-construction/construction/', 'approved'),
('pro-016', 'property', 'What did the Dutch pay for Manhattan, in today''s money?', 'The 1626 trade, valued at 60 guilders at the time.', 1100, 1000, 1200, 'USD', '1626', 2, '60 guilders is worth a little over $1,000 USD now. The famous figure of $24 USD comes from a history book published in 1846.', 'Live Science', 'https://www.livescience.com/was-manhattan-sold-for-24-dollars.html', 'approved'),
('pro-017', 'property', 'What was a typical US home worth in 1950?', 'The national median, not adjusted for inflation.', 7354, null, null, 'USD', '1950', 2, 'The median home was worth $7,354 USD.', 'Gerald, from US Census data', 'https://joingerald.com/learn/money-basics/prices-in-1950-cost-of-living', 'approved'),
('pro-018', 'property', 'What did the United States agree to pay to get Florida from Spain?', 'The claims it took on in the 1819 treaty, not adjusted for inflation.', 5000000, null, null, 'USD', '1819', 3, 'Spain got no cash. The US agreed to cover $5 million USD in claims by its own citizens.', 'Smithsonian Magazine', 'https://www.smithsonianmag.com/history/top-10-nation-building-real-estate-deals-135815933/', 'approved'),
('pro-019', 'property', 'How much did it cost to build Disneyland?', 'The whole park when it opened in 1955, not adjusted for inflation.', 17000000, null, null, 'USD', '1955', 2, 'The entire park cost $17 million USD.', 'Reader''s Digest', 'https://rd.com/?p=598162', 'approved'),
('bus-009', 'business', 'What does Netflix cost per month?', 'The Standard plan without ads in the United States, after the March 2026 increase.', 19.99, null, null, 'USD', 'From March 2026', 1, 'Standard went from $17.99 USD to $19.99 USD in March 2026.', 'Gateway VPN price history', 'https://gatewayvpn.com/blog/netflix-price-increase/', 'approved'),
('bus-010', 'business', 'How much has Netflix''s monthly price gone up since streaming began?', 'The rise in dollars per month in the US, from the first streaming-only plan in 2010 to the Standard plan in 2026.', 12, null, null, 'USD', '2010-2026', 2, 'It went from $7.99 USD to $19.99 USD a month, a rise of 150%.', 'Gateway VPN price history', 'https://gatewayvpn.com/blog/netflix-price-increase/', 'approved'),
('bus-011', 'business', 'How much did Netflix ask Blockbuster to buy it for?', 'The price its founders named in 2000.', 50000000, null, null, 'USD', '2000', 1, 'They asked for $50 million USD and Blockbuster said no. Blockbuster went bankrupt ten years later.', 'Marketplace', 'https://www.marketplace.org/story/2020/09/08/ceo-reed-hastings-on-how-netflix-beat-blockbuster', 'approved'),
('bus-012', 'business', 'How much did Blockbuster make from late fees in a year?', 'Around the year 2000, at the height of the business.', 800000000, null, null, 'USD', 'About 2000', 3, 'Late fees brought in around $800 million USD a year.', 'AOL', 'https://www.aol.com/articles/video-rental-giant-could-bought-164904133.html', 'approved'),
('bus-013', 'business', 'What does a 30-second Super Bowl ad cost?', 'The average price for the 2026 game, for air time only.', 8000000, null, null, 'USD', '2026', 1, 'The average was $8 million USD, and a few brands paid $10 million USD.', 'TVLine', 'https://tvline.com/2092715/super-bowl-commercial-2026-cost-explained/', 'approved'),
('bus-014', 'business', 'What did a 30-second ad cost at the first Super Bowl?', 'The price in 1967, not adjusted for inflation.', 40000, 37500, 42000, 'USD', '1967', 2, 'Reports range from $37,500 USD to $42,000 USD. In 2026 the average was $8 million USD.', 'Pro Football Network', 'https://www.profootballnetwork.com/how-much-do-super-bowl-commercials-cost/', 'approved'),
('bus-015', 'business', 'What did Asa Candler pay to own all of Coca-Cola?', 'The total he spent buying the company by 1891, not adjusted for inflation.', 2300, null, null, 'USD', '1888-1891', 2, 'Full ownership cost him $2,300 USD.', 'The Coca-Cola Company', 'https://www.coca-colacompany.com/about-us/history/the-asa-candler-era.html', 'approved'),
('bus-016', 'business', 'How much did it cost to film The Blair Witch Project?', 'The original budget, before the studio bought it.', 50000, 35000, 60000, 'USD', '1999', 2, 'The budget is put at $35,000 USD to $60,000 USD. It made about $248 million USD.', 'Wrapbook', 'https://wrapbook.com/blog/blair-witch-project-budget', 'approved'),
('bus-017', 'business', 'How much did it cost to film Paranormal Activity?', 'The original budget, before the studio bought it.', 15000, null, null, 'USD', '2007', 2, 'It was shot for about $15,000 USD in the director''s own house, and made over $193 million USD.', 'Wrapbook', 'https://wrapbook.com/blog/paranormal-activity-budget', 'approved'),
('bus-018', 'business', 'What did Costco spend on its own chicken plant?', 'The Nebraska plant it built to keep rotisserie chickens cheap.', 450000000, null, null, 'USD', '2019', 3, 'Costco spent $450 million USD on the plant so it could keep selling chickens for $4.99 USD.', 'KSL', 'https://www.ksl.com/article/50412163/why-costco-rotisserie-chicken-prices-are-stable-and-what-it-says-about-stores-inflation-strategy', 'approved'),
('eve-001', 'everyday', 'What does Costco charge for its hot dog and soda combo?', 'The food court price in the United States.', 1.5, null, null, 'USD', 'Checked December 2026', 1, 'It costs $1.50 USD, the original price. In 2024 Costco''s CEO promised it would not rise on his watch.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Costco', 'approved'),
('eve-009', 'everyday', 'What does Costco charge for a rotisserie chicken?', 'The warehouse price in the United States.', 4.99, null, null, 'USD', 'Checked December 2026', 1, 'It is $4.99 USD, the same as in 2009. Costco loses money on every one.', 'Food & Wine / AOL', 'https://www.aol.com/articles/costco-4-99-rotisserie-chicken-053100704.html', 'approved'),
('eve-010', 'everyday', 'What does one kWh of electricity cost?', 'The average price for a US home in September 2026.', 0.18, null, null, 'USD', 'September 2026', 2, 'The average was 18.17 cents, from about 13 cents in Nevada to 48 cents in Hawaii.', 'Solar.com, from EIA data', 'https://www.solar.com/learn/how-much-does-electricity-cost/', 'approved'),
('eve-011', 'everyday', 'What is the average US home''s electricity bill for a month?', 'The typical household bill in 2026.', 159, null, null, 'USD', '2026', 1, 'The typical bill is $159 USD a month.', 'Properteer, from EIA data', 'https://properteer.ai/answers/eia-electricity-prices-by-state', 'approved'),
('eve-012', 'everyday', 'What does the base model Slate truck cost?', 'The US starting price announced in June 2026, before delivery and taxes.', 24950, null, null, 'USD', 'June 2026', 1, 'The bare-bones electric pickup starts at $24,950 USD. The SUV version starts at $29,950 USD.', 'TechCrunch', 'https://techcrunch.com/2026/06/24/slate-autos-radically-simple-electric-truck-starts-at-24950/', 'approved'),
('eve-013', 'everyday', 'What did it cost the United States to make 100 pennies?', 'The production cost when the US stopped making them for circulation in 2025.', 3.69, null, null, 'USD', '2025', 2, 'Each penny cost 3.69 cents, so $1 USD worth of them cost $3.69 USD.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Withdrawal_of_low-denomination_coins', 'approved'),
('eve-014', 'everyday', 'What does the most expensive one-day ticket to Disneyland cost?', 'One adult, one park, on the busiest days in California.', 224, null, null, 'USD', 'Since October 2025', 1, 'The top price is $224 USD. In 1955 it was $1 USD.', 'Moneywise', 'https://moneywise.com/life/entertainment/disneyland-ticket-prices-1955-cost-tiers', 'approved'),
('eve-015', 'everyday', 'What did the first Game Boy cost?', 'The US launch price in 1989, not adjusted for inflation.', 89.99, null, null, 'USD', '1989', 1, 'It was $89.99 USD, and Tetris came in the box.', 'PBS NewsHour', 'https://www.pbs.org/newshour/arts/nintendos-game-boy-turns-25', 'approved'),
('eve-016', 'everyday', 'What did the first PlayStation cost?', 'The US launch price in 1995, not adjusted for inflation.', 299, null, null, 'USD', '1995', 1, 'It was $299 USD. Sony announced it by walking on stage and just saying the price, $100 USD under Sega''s.', 'Original Pricing', 'https://originalpricing.com/?p=797', 'approved'),
('eve-017', 'everyday', 'What did the first iPod cost?', 'The US launch price in 2001, not adjusted for inflation.', 399, null, null, 'USD', '2001', 1, 'The first iPod was $399 USD.', 'HP Tech Takes', 'https://www.hp.com/gb-en/tech-takes/manufacturing/explainer/iconic-technology-cost-today.html', 'approved'),
('eve-018', 'everyday', 'What did the first McDonald''s Happy Meal cost?', 'The US price in 1979, not adjusted for inflation.', 1.1, null, null, 'USD', '1979', 2, 'It was $1.10 USD for a burger, fries, a drink, cookies and a toy.', 'Chowhound', 'https://www.chowhound.com/1648257/vintage-mcdonalds-menu-cheap/?zsource=yahoo', 'approved'),
('wil-009', 'wildcard', 'How much did NASA spend on its new space toilet?', 'The project for the International Space Station, launched in 2020.', 23000000, null, null, 'USD', '2020', 2, 'It took six years and $23 million USD, which covered two toilets.', 'Smithsonian Magazine', 'https://www.airspacemag.com/science-nature/nasa-just-sent-new-23-million-space-toilet-international-space-station-180976037/', 'approved'),
('wil-010', 'wildcard', 'What does it cost to raise and train one guide dog?', 'What US guide dog schools say they spend. The dogs are usually free to their owners.', 50000, 45000, 60000, 'USD', 'Checked December 2026', 2, 'Schools put it at about $45,000 USD to $60,000 USD for each dog.', 'Puppy In Training and Dogster', 'https://puppyintraining.com/how-much-does-a-guide-dog-cost', 'approved'),
('wil-011', 'wildcard', 'What does it cost to make one Oscar statuette?', 'The reported production cost, not the resale value.', 400, null, null, 'USD', 'Checked December 2026', 1, 'Each one reportedly costs about $400 USD to make. It is bronze, plated in 24-karat gold.', 'GOBankingRates', 'https://www.gobankingrates.com/net-worth/celebrities/little-known-money-facts-about-oscars/', 'approved'),
('wil-012', 'wildcard', 'What must an Oscar winner offer to sell the statuette back for?', 'The price in the Academy''s rules, before it can be sold to anyone else.', 1, null, null, 'USD', 'Checked December 2026', 2, 'Winners must first offer it to the Academy for $1 USD. The same goes for their heirs.', 'cllct', 'https://www.cllct.com/sports-collectibles/memorabilia/can-you-sell-your-oscar-academy-awards-have-clear-rules', 'approved'),
('wil-013', 'wildcard', 'What did the Gone with the Wind Oscar sell for?', 'The Best Picture statuette, sold at auction in 1999.', 1540000, null, null, 'USD', '1999', 2, 'It went for $1.54 million USD. Oscars given out since 1951 cannot be sold like this.', 'MeltValue', 'https://meltvalue.com/oscar-statuette-value', 'approved'),
('wil-014', 'wildcard', 'What does it cost to make one Golden Globe trophy?', 'The reported production cost.', 800, null, null, 'USD', '2020', 2, 'Each one reportedly costs $800 USD, about twice as much as an Oscar.', 'Yahoo / GOBankingRates', 'https://news.yahoo.com/oscar-other-award-statues-actually-100052043.html', 'approved'),
('wil-015', 'wildcard', 'What did the check that bought Superman sell for?', 'The 1938 paycheck to his creators, sold at auction in 2012.', 160000, null, null, 'USD', '2012', 2, 'The check sold for $160,000 USD. The creators themselves got $130 USD for Superman.', 'NBC News', 'https://www.nbcnews.com/news/world/check-bought-superman-rights-130-sells-160-000-flna719598', 'approved'),
('wil-016', 'wildcard', 'What does it cost a zoo to keep pandas for a year?', 'The full yearly cost of the National Zoo''s panda program, including the fee to China.', 2800000, null, null, 'USD', '2025', 2, 'The program costs $2.8 million USD a year. $1 million USD of that is the fee paid to China.', 'Yahoo Finance', 'https://uk.finance.yahoo.com/news/panda-fever-hits-washingtons-national-093000335.html', 'approved'),
('wil-017', 'wildcard', 'How much did Disneyland''s Space Mountain cost to build?', 'The roller coaster that opened in 1977, not adjusted for inflation.', 20000000, null, null, 'USD', '1977', 2, 'It cost $20 million USD, more than the entire park had cost in 1955.', 'Reader''s Digest', 'https://rd.com/?p=598162', 'approved'),
('wil-018', 'wildcard', 'What did a gold-covered suit of armor for a prince cost in 1614?', 'An engraved suit made for the Prince of Wales, not adjusted for inflation.', 340, null, null, 'GBP', '1614', 3, 'It cost £340 GBP. A ready-made suit in 1441 was a little over £8 GBP.', 'UC Davis, Medieval Price List', 'https://medieval.ucdavis.edu/120D/Money.html', 'approved')
on conflict (id) do nothing;

-- Retired questions are kept as drafts, so they are never picked again.
update questions set status = 'draft' where status <> 'draft' and id in ('his-003', 'his-004', 'his-005', 'his-006', 'his-007', 'his-008', 'peo-001', 'peo-002', 'peo-003', 'peo-004', 'peo-005', 'peo-007', 'peo-008', 'wor-001', 'wor-002', 'wor-003', 'wor-004', 'wor-005', 'wor-006', 'wor-007', 'wor-008', 'pro-001', 'pro-002', 'pro-003', 'pro-004', 'pro-005', 'pro-006', 'pro-007', 'pro-008', 'bus-001', 'bus-002', 'bus-003', 'bus-004', 'bus-005', 'bus-006', 'bus-007', 'bus-008', 'eve-002', 'eve-003', 'eve-004', 'eve-005', 'eve-006', 'eve-007', 'eve-008', 'wil-001', 'wil-002', 'wil-003', 'wil-004', 'wil-005', 'wil-006', 'wil-007', 'wil-008');
