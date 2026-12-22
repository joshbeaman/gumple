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
insert into questions (id, category, question, clarification, answer, currency, period, difficulty, explanation, source, source_url, status) values
('his-001', 'history', 'How much did it cost to build the Eiffel Tower?', 'Total construction cost when it was finished in 1889, not adjusted for inflation.', 1500000, 'USD', '1889', 3, 'The final bill was about 7.8 million French gold francs, or roughly $1.5 million USD at the time.', 'Live Science', 'https://www.livescience.com/29391-eiffel-tower.html', 'approved'),
('his-002', 'history', 'What did the United States pay Russia for Alaska?', 'The purchase price agreed in 1867, not adjusted for inflation.', 7200000, 'USD', '1867', 2, 'The US paid $7.2 million USD, a sum equal to about $136 million USD in 2025.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Alaska_Purchase', 'approved'),
('his-003', 'history', 'What did the United States pay France for the Louisiana Territory?', 'The price of the 1803 Louisiana Purchase, not adjusted for inflation.', 15000000, 'USD', '1803', 2, 'The price was 80 million French francs, or $15 million USD. The US did not have the cash, so it borrowed from British and Dutch banks.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Louisiana_Purchase', 'approved'),
('his-004', 'history', 'How much did the Empire State Building cost to build?', 'Total cost at completion in 1931, not adjusted for inflation.', 40948900, 'USD', '1931', 2, 'It cost $40,948,900 USD, including demolishing the old Waldorf–Astoria hotel that stood on the site.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Empire_State_Building', 'approved'),
('his-005', 'history', 'How much did London''s Tower Bridge cost to build?', 'Total construction cost when it opened in 1894, not adjusted for inflation.', 1184000, 'GBP', '1894', 3, 'The bridge cost £1,184,000 GBP, equal to about £133 million GBP in 2025.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Tower_Bridge', 'approved'),
('his-006', 'history', 'How much did the Brooklyn Bridge cost to build?', 'Total cost when it opened in 1883, not adjusted for inflation.', 15500000, 'USD', '1883', 3, 'It cost $15.5 million USD in 1883 money, and Brooklyn paid two-thirds of it.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Brooklyn_Bridge', 'approved'),
('his-007', 'history', 'What was the winning bid to build the Hoover Dam?', 'The 1931 construction contract, not adjusted for inflation.', 48890955, 'USD', '1931', 3, 'Six Companies bid $48,890,955 USD, within $24,000 USD of the government''s confidential estimate.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Hoover_Dam', 'approved'),
('his-008', 'history', 'How much did the Pentagon cost to build?', 'Cost of the building completed in January 1943, not adjusted for inflation.', 83000000, 'USD', '1943', 3, 'The Pentagon cost $83 million USD and was finished about 16 months after construction began.', 'Wikipedia', 'https://en.wikipedia.org/wiki/The_Pentagon', 'approved'),
('peo-001', 'people', 'What was Microsoft CEO Satya Nadella''s total pay for 2024?', 'Total compensation for Microsoft''s 2024 fiscal year, including stock awards.', 79100000, 'USD', 'Fiscal year 2024', 2, 'Nadella''s package totaled $79.1 million USD, up 63% from $48.5 million USD the year before.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Satya_Nadella', 'approved'),
('peo-002', 'people', 'What is the annual salary of the US president?', 'Base salary only, before travel and expense allowances.', 400000, 'USD', 'Since 2001', 1, 'The salary has been $400,000 USD a year since 2001, when it doubled from $200,000 USD.', 'Wikipedia', 'https://en.wikipedia.org/wiki/President_of_the_United_States', 'approved'),
('peo-003', 'people', 'What did Paris Saint-Germain pay to sign Neymar from Barcelona?', 'The transfer fee paid in August 2017, not his wages.', 222000000, 'EUR', '2017', 1, 'PSG paid Neymar''s €222 million EUR release clause, a world-record transfer fee.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Neymar', 'approved'),
('peo-004', 'people', 'What is Shohei Ohtani''s contract with the Los Angeles Dodgers worth?', 'Total value of the 10-year deal signed after the 2023 season.', 700000000, 'USD', '2023', 1, 'The 10-year deal was worth $700 million USD, the largest contract in professional sports history when he signed it.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Shohei_Ohtani', 'approved'),
('peo-005', 'people', 'What did the New York Yankees pay the Red Sox for Babe Ruth?', 'The cash price for his contract, agreed at the end of 1919. A separate loan is not included.', 100000, 'USD', '1919', 2, 'The Yankees paid $100,000 USD, the most ever paid for a baseball player then. The deal also came with a $350,000 USD loan.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Babe_Ruth', 'approved'),
('peo-006', 'people', 'What was the designer of the Nike Swoosh originally paid for it?', 'Carolyn Davidson''s original fee in 1971.', 35, 'USD', '1971', 2, 'Davidson, then a design student, invoiced $35 USD for the logo.', 'Nike', 'https://about.nike.com/en/stories/nike-swoosh-logo-history', 'approved'),
('peo-007', 'people', 'What was Apple CEO Tim Cook''s total pay for 2025?', 'Total compensation reported by Apple, including stock awards and bonus.', 74294811, 'USD', '2025', 2, 'Cook''s package was $74,294,811 USD. Only $3 million USD of it was salary.', 'MacRumors', 'https://www.macrumors.com/2026/01/08/tim-cook-2025-salary/', 'approved'),
('peo-008', 'people', 'How much prize money comes with a Nobel Prize?', 'The full award for one prize in 2026.', 12000000, 'SEK', '2026', 2, 'One full prize in 2026 was 12 million SEK (Swedish kronor). Laureates who share a prize split the money.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Nobel_Prize', 'approved'),
('wor-001', 'world', 'What did a Big Mac cost in Switzerland in 2023?', 'Average price of one burger in July 2023.', 6.7, 'CHF', 'July 2023', 2, 'A Swiss Big Mac cost 6.70 CHF (Swiss francs), the most expensive in the Big Mac Index at the time.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Big_Mac_Index', 'approved'),
('wor-002', 'world', 'What is Australia''s national minimum wage per hour?', 'The adult hourly rate from 1 July 2026.', 26.44, 'AUD', 'From July 2026', 1, 'The rate rose to $26.44 AUD an hour in July 2026, or $1,004.90 AUD for a 38-hour week.', 'Fair Work Ombudsman', 'https://www.fairwork.gov.au/about-us/workplace-laws/annual-wage-review/annual-wage-review-2026', 'approved'),
('wor-003', 'world', 'What was Mexico''s daily minimum wage in 2026?', 'The general rate for a full day''s work outside the northern border zone.', 315.04, 'MXN', '2026', 3, 'The general minimum was 315.04 MXN (Mexican pesos) a day, up 13% from 278.80 MXN in 2025.', 'Bloomberg Línea', 'https://www.bloomberglinea.com/latinoamerica/mexico/salario-minimo-en-mexico-aumentara-a-mxn31504-diarios-para-2026/', 'approved'),
('wor-004', 'world', 'What did Germany''s nationwide transit pass cost per month in 2026?', 'The standard Deutschlandticket, valid on local and regional public transport.', 63, 'EUR', '2026', 2, 'The Deutschlandticket cost €63 EUR a month in 2026. It launched in 2023 at €49 EUR.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Deutschlandticket', 'approved'),
('wor-005', 'world', 'What does Bhutan charge most tourists for each day of their visit?', 'The Sustainable Development Fee per adult, per day, at the rate set in 2023.', 100, 'USD', 'Since 2023', 2, 'Most visitors pay $100 USD a day. Travelers from India, Bangladesh and the Maldives are charged differently.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Tourism_in_Bhutan', 'approved'),
('wor-006', 'world', 'What does a foreign tourist pay to enter the Taj Mahal?', 'The standard ticket, without the extra charge for the main mausoleum.', 1100, 'INR', 'Checked December 2026', 2, 'Entry is ₹1,100 INR for foreign tourists. Going inside the main mausoleum costs another ₹200 INR.', 'Taj Mahal official website', 'https://tajmahal.gov.in/ticketing.aspx', 'approved'),
('wor-007', 'world', 'What does Nepal charge a foreigner for a permit to climb Everest?', 'The spring-season fee per climber on the standard south route. Guides and gear cost extra.', 15000, 'USD', 'Since September 2025', 2, 'The permit went from $11,000 USD to $15,000 USD in September 2025, the first rise in a decade.', 'The Kathmandu Post', 'https://kathmandupost.com/money/2025/01/21/nepal-hikes-everest-climbing-fee-to-15-000', 'approved'),
('wor-008', 'world', 'What is the UK''s hourly minimum wage for workers aged 21 and over?', 'The National Living Wage from 1 April 2026.', 12.71, 'GBP', 'From April 2026', 1, 'The National Living Wage rose from £12.21 GBP to £12.71 GBP an hour in April 2026.', 'Wikipedia', 'https://en.wikipedia.org/wiki/National_Minimum_Wage_Act_1998', 'approved'),
('pro-001', 'property', 'What did Ken Griffin pay for his penthouse at 220 Central Park South?', 'The four-floor New York apartment he bought in January 2019.', 238000000, 'USD', '2019', 2, 'Griffin paid $238 million USD, then the highest price ever paid for a home in the United States.', 'Wikipedia', 'https://en.wikipedia.org/wiki/220_Central_Park_South', 'approved'),
('pro-002', 'property', 'How much did the original White House cost to build?', 'The reported cost of its first construction, completed in 1800, not adjusted for inflation.', 232371.83, 'USD', '1792–1800', 3, 'Eight years of work came to a reported $232,371.83 USD, or about $4.4 million USD in 2025 money.', 'Wikipedia', 'https://en.wikipedia.org/wiki/White_House', 'approved'),
('pro-003', 'property', 'What did King George III pay for the house that became Buckingham Palace?', 'The 1761 purchase price of Buckingham House, not adjusted for inflation.', 21000, 'GBP', '1761', 3, 'George III bought Buckingham House for £21,000 GBP. It was later enlarged into the palace.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Buckingham_Palace', 'approved'),
('pro-004', 'property', 'What was the planned price of a new ranch home in Levittown, New York?', 'The ranch houses the postwar suburb began selling in 1949, not adjusted for inflation.', 7990, 'USD', '1949', 2, 'Levitt planned to sell the ranch homes for $7,990 USD each.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Levittown,_New_York', 'approved'),
('pro-005', 'property', 'How much did the Sydney Opera House cost to build?', 'Total cost when it opened in 1973, not adjusted for inflation.', 102000000, 'AUD', '1973', 2, 'It cost $102 million AUD, equal to about $1.08 billion AUD in 2022.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Sydney_Opera_House', 'approved'),
('pro-006', 'property', 'How much did the Burj Khalifa in Dubai cost to build?', 'The world''s tallest building, opened in January 2010.', 1500000000, 'USD', '2010', 2, 'The 828-meter tower cost $1.5 billion USD.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Burj_Khalifa', 'approved'),
('pro-007', 'property', 'What was the median price of an existing US home in 2025?', 'The full-year national median for previously owned homes, from the National Association of Realtors.', 414400, 'USD', '2025', 1, 'The median was $414,400 USD, up 1.7% from 2024. Half of homes sold for more and half for less.', 'PBS NewsHour / AP', 'https://www.pbs.org/newshour/economy/2025-home-sales-stuck-at-30-year-low', 'approved'),
('pro-008', 'property', 'What did the top penthouse at New York''s One57 sell for?', 'The 2014 sale of the tower''s highest penthouse.', 100500000, 'USD', '2014', 2, 'It sold for $100.5 million USD, a New York City record at the time.', 'Wikipedia', 'https://en.wikipedia.org/wiki/One57', 'approved'),
('bus-001', 'business', 'What did Google pay for YouTube?', 'The price of the 2006 acquisition.', 1650000000, 'USD', '2006', 1, 'Google bought YouTube for $1.65 billion USD in November 2006.', 'Wikipedia', 'https://en.wikipedia.org/wiki/YouTube', 'approved'),
('bus-002', 'business', 'What did Facebook agree to pay for WhatsApp?', 'The headline price announced in February 2014, in cash and stock.', 19000000000, 'USD', '2014', 1, 'Facebook announced a $19 billion USD deal, its largest acquisition at that point.', 'Wikipedia', 'https://en.wikipedia.org/wiki/WhatsApp', 'approved'),
('bus-003', 'business', 'What did Apple''s third co-founder get for his 10% stake?', 'The payment Ronald Wayne accepted in 1976 for giving up his share.', 800, 'USD', '1976', 2, 'Wayne gave up his 10% of Apple for $800 USD.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Ronald_Wayne', 'approved'),
('bus-004', 'business', 'What did Ray Kroc pay the McDonald brothers for their company?', 'The 1961 buyout price, not adjusted for inflation.', 2700000, 'USD', '1961', 2, 'Kroc paid $2.7 million USD, the figure the brothers named when he pressed them for a price.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Ray_Kroc', 'approved'),
('bus-005', 'business', 'What did one Amazon share cost when the company went public?', 'The IPO price on 15 May 1997, before any stock splits.', 18, 'USD', '1997', 2, 'Amazon went public at $18 USD a share and raised $54 million USD.', 'Wikipedia', 'https://en.wikipedia.org/wiki/History_of_Amazon', 'approved'),
('bus-006', 'business', 'What did Microsoft pay for LinkedIn?', 'The total value of the 2016 acquisition.', 26200000000, 'USD', '2016', 2, 'Microsoft paid $26.2 billion USD, or $196 USD a share.', 'Wikipedia', 'https://en.wikipedia.org/wiki/LinkedIn', 'approved'),
('bus-007', 'business', 'What was Walmart''s total revenue in its 2025 fiscal year?', 'Worldwide revenue for the 12 months ending 31 January 2025.', 680985000000, 'USD', 'Fiscal year 2025', 2, 'Walmart took in about $681 billion USD, up 5.1% on the year before.', 'Walmart annual report (SEC)', 'https://stock.walmart.com/_assets/_19187981c3dad0fe50b9cd130c56b259/walmart/db/950/9949/annual_report/Walmart+2025+Annual+Report.pdf', 'approved'),
('bus-008', 'business', 'What did Microsoft offer for the maker of Call of Duty and Candy Crush?', 'The price for Activision Blizzard announced in January 2022.', 68700000000, 'USD', '2022', 1, 'Microsoft offered $68.7 billion USD, about $95 USD a share. The deal closed in October 2023.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Acquisition_of_Activision_Blizzard_by_Microsoft', 'approved'),
('eve-001', 'everyday', 'What does Costco charge for its hot dog and soda combo?', 'The food court price in the United States.', 1.5, 'USD', 'Checked December 2026', 1, 'It costs $1.50 USD, the original price. In 2024 Costco''s CEO promised it would not rise on his watch.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Costco', 'approved'),
('eve-002', 'everyday', 'What did the cheapest first-generation iPhone cost at launch?', 'The 4 GB model in the United States in June 2007, with a two-year phone contract.', 499, 'USD', '2007', 1, 'The 4 GB iPhone was $499 USD and the 8 GB model was $599 USD.', 'Wikipedia', 'https://en.wikipedia.org/wiki/IPhone_(1st_generation)', 'approved'),
('eve-003', 'everyday', 'What did the average US wedding cost in 2025?', 'The average total from The Knot''s survey of 10,474 couples who married in 2025.', 34200, 'USD', '2025', 1, 'Couples spent $34,200 USD on average, or about $292 USD per guest.', 'The Knot 2026 Real Weddings Study', 'https://www.theknot.com/content/average-wedding-cost', 'approved'),
('eve-004', 'everyday', 'What did the first commercial handheld cell phone cost?', 'The Motorola DynaTAC in the United States in 1984, not adjusted for inflation.', 3995, 'USD', '1984', 2, 'The DynaTAC cost $3,995 USD, equal to well over $12,000 USD in 2025.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Motorola_DynaTAC', 'approved'),
('eve-005', 'everyday', 'What did the original Apple Macintosh cost?', 'The US launch price in January 1984, not adjusted for inflation.', 2495, 'USD', '1984', 2, 'The first Mac cost $2,495 USD, equal to about $7,700 USD in 2025.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Macintosh_128K', 'approved'),
('eve-006', 'everyday', 'What does a color TV licence cost for a year in the UK?', 'The standard household fee from 1 April 2026.', 180, 'GBP', 'From April 2026', 1, 'A color licence is £180 GBP. A black and white one is still sold, for £60.50 GBP.', 'GOV.UK', 'https://www.gov.uk/government/news/cost-of-tv-licence-fee-set-for-202627', 'approved'),
('eve-007', 'everyday', 'What did the average new car sell for in the US in December 2025?', 'The average price buyers paid for a new vehicle, including trucks and SUVs, from Kelley Blue Book.', 50326, 'USD', 'December 2025', 1, 'The average was $50,326 USD, a record high at the time, pushed up by pricey pickup trucks.', 'Kelley Blue Book / Cox Automotive', 'https://www.coxautoinc.com/insights/dec-2025-atp-report/', 'approved'),
('eve-008', 'everyday', 'What did the Nintendo Entertainment System cost at its US debut?', 'The Deluxe Set sold in the 1985 American test launch, not adjusted for inflation.', 179.99, 'USD', '1985', 2, 'The Deluxe Set was $179.99 USD and came with the console, two controllers and the Zapper light gun.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Nintendo_Entertainment_System', 'approved'),
('wil-001', 'wildcard', 'What did Leonardo da Vinci''s Salvator Mundi sell for?', 'The auction price at Christie''s in November 2017, including fees.', 450300000, 'USD', '2017', 1, 'It sold for $450.3 million USD, a record for any artwork at auction.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Salvator_Mundi_(Leonardo)', 'approved'),
('wil-002', 'wildcard', 'What did Banksy''s self-shredding painting sell for in 2021?', 'Love is in the Bin at Sotheby''s in London, three years after it shredded itself.', 18582000, 'GBP', '2021', 2, 'The half-shredded picture sold for £18,582,000 GBP, a record for Banksy.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Love_is_in_the_Bin', 'approved'),
('wil-003', 'wildcard', 'What did Sue the T. rex sell for at auction?', 'The nearly complete skeleton sold in October 1997, including fees, not adjusted for inflation.', 8362500, 'USD', '1997', 2, 'Sue sold for $8,362,500 USD, the most ever paid for a fossil at that time. She is at Chicago''s Field Museum.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Sue_(dinosaur)', 'approved'),
('wil-004', 'wildcard', 'What did a banana duct-taped to a wall sell for in 2024?', 'Maurizio Cattelan''s artwork Comedian at Sotheby''s in New York, including fees.', 6240000, 'USD', '2024', 1, 'A crypto entrepreneur paid $6.24 million USD with fees, then ate the banana.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Comedian_(artwork)', 'approved'),
('wil-005', 'wildcard', 'What did Dorothy''s ruby slippers sell for in 2024?', 'A pair worn by Judy Garland in The Wizard of Oz, including auction fees.', 32500000, 'USD', '2024', 2, 'Bidding reached $28 million USD, and fees took the total to $32.5 million USD. The pair had once been stolen from a museum.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Ruby_slippers', 'approved'),
('wil-006', 'wildcard', 'What did the most expensive car ever auctioned sell for?', 'The Mercedes-Benz 300 SLR Uhlenhaut Coupé, sold in May 2022.', 135000000, 'EUR', '2022', 2, 'It sold for €135 million EUR. Mercedes-Benz had made only two.', 'Wikipedia', 'https://en.wikipedia.org/wiki/Mercedes-Benz_300_SLR', 'approved'),
('wil-007', 'wildcard', 'What did the British Guiana 1c magenta stamp sell for in 2014?', 'One tiny postage stamp, sold at Sotheby''s in New York, including fees.', 9480000, 'USD', '2014', 3, 'Shoe designer Stuart Weitzman paid $9,480,000 USD for it, a record for a single stamp.', 'Wikipedia', 'https://en.wikipedia.org/wiki/British_Guiana_1c_magenta', 'approved'),
('wil-008', 'wildcard', 'What did Shohei Ohtani''s 50th home run ball sell for?', 'The ball from his 50–50 season, sold at auction in October 2024, including fees.', 4392000, 'USD', '2024', 2, 'The ball sold for $4.392 million USD, a record for any ball in any sport.', 'ESPN', 'https://www.espn.com/mlb/story?id=41954437', 'approved')
on conflict (id) do nothing;
