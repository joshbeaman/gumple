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
