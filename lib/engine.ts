// All game logic that touches answers. It takes the query function as an
// argument so the tests can run it against a throwaway database.
import { currencyOf } from "./countries.ts";
import {
  CATEGORIES, QUESTION_COUNT, QUESTION_SECONDS, addDays, convert, countStreak, localDate, localTime, scoreGuess,
  type Category, type LeaderboardRow, type PlayState, type PublicQuestion, type Rates, type ResultRow, type Results, type ScoreGroup,
} from "./game.ts";
import { getRates } from "./rates.ts";

type Row = Record<string, any>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;
export class GameError extends Error {}

const MIDNIGHT_GRACE_MS = 60 * 60 * 1000;
// Allows for a slow connection when an answer is sent on the last second.
const LATE_GRACE_MS = 3000;

/** Returns the day's seven questions, choosing any that were not scheduled by hand. */
async function dailyQuestions(q: Query, date: string): Promise<Row[]> {
  const load = () => q(
    `select d.position, x.* from daily_games d join questions x on x.id = d.question_id
     where d.game_date = $1::date order by d.position`, [date]);
  let rows = await load();
  for (let position = 1; rows.length < QUESTION_COUNT && position <= QUESTION_COUNT; position++) {
    if (rows.some((r) => r.position === position)) continue;
    // The approved question in this category that has gone longest without being used.
    // If two visitors arrive at once, the first insert wins and both read it back.
    await q(
      `insert into daily_games (game_date, position, question_id)
       select $1::date, $2::int, x.id from questions x
       left join (select question_id, max(game_date) as last_used from daily_games group by question_id) u on u.question_id = x.id
       where x.status = 'approved' and x.category = $3::text
         and not exists (select 1 from daily_games t where t.game_date = $1::date and t.question_id = x.id)
       order by u.last_used asc nulls first, md5(x.id) limit 1
       on conflict do nothing`, [date, position, CATEGORIES[position - 1]]);
  }
  if (rows.length < QUESTION_COUNT) rows = await load();
  if (rows.length < QUESTION_COUNT) throw new GameError("Today's game is not ready yet.");
  return rows;
}

const loadGuesses = (q: Query, player: string | null, date: string) => player
  ? q(`select position, guess, local_guess, currency, score from guesses where player_id = $1::uuid and game_date = $2::date order by position`, [player, date])
  : Promise.resolve([] as Row[]);

async function loadTurn(q: Query, player: string, date: string, position: number): Promise<number | null> {
  const [turn] = await q(`select started_at from turns where player_id = $1::uuid and game_date = $2::date and position = $3::int`, [player, date, position]);
  return turn ? new Date(turn.started_at).getTime() : null;
}

const loadCountry = async (q: Query, player: string | null): Promise<string | null> =>
  (player && (await q(`select country from players where id = $1::uuid`, [player]))[0]?.country) || null;

/** The lowest and highest right answers, in the question's own currency. */
const bounds = (r: Row): [number, number] => [Number(r.answer_min ?? r.answer), Number(r.answer_max ?? r.answer)];

const toPublic = (r: Row, currency: string): PublicQuestion => ({
  position: r.position, category: r.category as Category, question: r.question,
  clarification: r.clarification, currency, converted: currency !== r.currency,
  range: bounds(r)[0] !== bounds(r)[1],
});

/** A question the player has finished, with its answer. */
function toResult(r: Row, g: Row, rates: Rates): ResultRow {
  const currency = g.currency ?? r.currency;
  const guess = g.local_guess ?? g.guess;
  const [low, high] = bounds(r);
  return {
    ...toPublic(r, currency), guess: guess == null ? null : Number(guess), score: g.score,
    low: convert(low, r.currency, currency, rates), high: convert(high, r.currency, currency, rates),
    originalLow: low, originalHigh: high, originalCurrency: r.currency,
    explanation: r.explanation,
  };
}

/** Answers are included only for finished questions, and a question only once its timer is running. */
export async function getPlayState(q: Query, player: string | null, date: string, now = Date.now()): Promise<PlayState> {
  if (player) await closeExpiredTurn(q, player, date, now);
  const [questions, guesses, country, rates] = [await dailyQuestions(q, date), await loadGuesses(q, player, date), await loadCountry(q, player), await getRates(q, date)];
  const next = questions[guesses.length];
  const started = player && next ? await loadTurn(q, player, date, next.position) : null;
  const currency = currencyOf(country);
  return {
    date, country,
    categories: questions.map((r) => r.category),
    answered: guesses.map((g, i) => toResult(questions[i], g, rates)),
    turn: started === null ? null : {
      question: toPublic(next, currency),
      remainingMs: Math.max(0, started + QUESTION_SECONDS * 1000 - now),
      trillions: rates[currency] >= 100,
    },
  };
}

/** The day it is for the player. A game started before their midnight can be finished for one hour after it. */
export async function currentDate(q: Query, player: string | null, now: number, offset: number): Promise<string> {
  const today = localDate(now, offset);
  if (!player || localTime(now, offset) % 86_400_000 > MIDNIGHT_GRACE_MS) return today;
  const yesterday = addDays(today, -1);
  const done = (await loadGuesses(q, player, yesterday)).length;
  const started = done > 0 || (await loadTurn(q, player, yesterday, 1)) !== null;
  return started && done < QUESTION_COUNT ? yesterday : today;
}

async function requireOpen(q: Query, player: string, date: string, now: number, offset: number) {
  if (date !== (await currentDate(q, player, now, offset))) throw new GameError("That game has ended. Refresh to play today's.");
}

/** Shows the next question and starts its clock. Asking again does not restart the clock. */
export async function startTurn(q: Query, player: string, date: string, country: string | null, now: number, offset: number) {
  await requireOpen(q, player, date, now, offset);
  await closeExpiredTurn(q, player, date, now);
  await q(`insert into players (id) values ($1::uuid) on conflict do nothing`, [player]);
  const position = (await loadGuesses(q, player, date)).length + 1;
  if (position > QUESTION_COUNT) throw new GameError("You have finished today's game.");
  // The country can be changed before the first question, then stays put for the game.
  if (country) {
    await q(
      `update players set country = $2::text where id = $1::uuid and (country is null
         or not exists (select 1 from turns where player_id = $1::uuid and game_date = $3::date))`, [player, country, date]);
  }
  if (!(await loadCountry(q, player))) throw new GameError("Choose your country first.");
  await q(
    `insert into turns (player_id, game_date, position, started_at) values ($1::uuid, $2::date, $3::int, $4::text::timestamptz)
     on conflict do nothing`, [player, date, position, new Date(now).toISOString()]);
}

/** Locks in an answer, given in the player's currency. null means they ran out of time. */
export async function submitGuess(q: Query, player: string, date: string, position: number, guess: number | null, now: number, offset: number) {
  await requireOpen(q, player, date, now, offset);
  const started = await loadTurn(q, player, date, position);
  if (started === null) throw new GameError("That question has not started yet.");
  const late = now > started + QUESTION_SECONDS * 1000 + LATE_GRACE_MS;
  if (!(await saveGuess(q, player, date, position, late ? null : guess))) throw new GameError("That answer is already locked in.");
}

/** If the player closed the page and the clock ran out, that question scores 0. */
async function closeExpiredTurn(q: Query, player: string, date: string, now: number) {
  const position = (await loadGuesses(q, player, date)).length + 1;
  if (position > QUESTION_COUNT) return;
  const started = await loadTurn(q, player, date, position);
  if (started !== null && now > started + QUESTION_SECONDS * 1000 + LATE_GRACE_MS) await saveGuess(q, player, date, position, null);
}

async function saveGuess(q: Query, player: string, date: string, position: number, local: number | null): Promise<boolean> {
  const question = (await dailyQuestions(q, date))[position - 1];
  const [rates, country] = [await getRates(q, date), await loadCountry(q, player)];
  const currency = currencyOf(country);
  const guess = local === null ? null : convert(local, currency, question.currency, rates);
  const score = guess === null ? 0 : scoreGuess(guess, Number(question.answer), ...bounds(question));
  // Saved only if it is the next question in order and has no answer yet.
  const saved = await q(
    `insert into guesses (player_id, game_date, position, question_id, guess, score, local_guess, currency)
     select $1::uuid, $2::date, $3::int, $4::text, $5::text::numeric, $6::int, $7::text::numeric, $8::text
     where (select count(*) from guesses where player_id = $1::uuid and game_date = $2::date) = $3::int - 1
     on conflict do nothing returning position`,
    [player, date, position, question.id, guess === null ? null : String(guess), score, local === null ? null : String(local), currency]);
  if (saved.length && position === QUESTION_COUNT) await finish(q, player, date);
  return saved.length > 0;
}

const finish = (q: Query, player: string, date: string) => q(
  `insert into results (player_id, game_date, total)
   select $1::uuid, $2::date, sum(score)::int from guesses where player_id = $1::uuid and game_date = $2::date
   having count(*) = ${QUESTION_COUNT} on conflict do nothing`, [player, date]);

/** Returns null until all seven questions are done. */
export async function getResults(q: Query, player: string | null, date: string): Promise<Results | null> {
  const guesses = await loadGuesses(q, player, date);
  if (!player || guesses.length < QUESTION_COUNT) return null;
  await finish(q, player, date);
  const [questions, rates] = [await dailyQuestions(q, date), await getRates(q, date)];
  const total = guesses.reduce((sum, g) => sum + g.score, 0);
  const [[day], history, [person], scores] = await Promise.all([
    q(`select count(*)::int as players, avg(total)::float8 as average,
         (count(*) filter (where total > $2::int))::int as above, (count(*) filter (where total < $2::int))::int as below
       from results where game_date = $1::date`, [date, total]),
    q(`select game_date::text as date, total from results where player_id = $1::uuid order by game_date desc`, [player]),
    q(`select name from players where id = $1::uuid`, [player]),
    q(`select total, count(*)::int as players from results where game_date = $1::date group by total order by total`, [date]),
  ]);
  return {
    date, total, name: person?.name ?? null,
    rows: questions.map((r, i) => toResult(r, guesses[i], rates)),
    scores: scores.map((s): ScoreGroup => ({ total: s.total, players: s.players })),
    players: day.players, average: Math.round(day.average), rank: day.above + 1,
    outperformed: day.players > 1 ? Math.round((100 * day.below) / (day.players - 1)) : null,
    streak: countStreak(history.map((h) => h.date), date),
    played: history.length,
    best: Math.max(...history.map((h) => h.total)),
    personalAverage: Math.round(history.reduce((s, h) => s + h.total, 0) / history.length),
  };
}

/** The player's most recent finished game, for the results page. */
export async function latestFinishedDate(q: Query, player: string | null, today: string): Promise<string | null> {
  if (!player) return null;
  const [row] = await q(
    `select game_date::text as date from guesses where player_id = $1::uuid and game_date >= $2::date
     group by game_date having count(*) = ${QUESTION_COUNT} order by game_date desc limit 1`, [player, addDays(today, -1)]);
  return row?.date ?? null;
}

export async function getLeaderboard(q: Query, player: string | null, date: string): Promise<LeaderboardRow[]> {
  const rows = await q(
    `select r.total, p.name, r.player_id = $2::uuid as you, (rank() over (order by r.total desc))::int as rank
     from results r join players p on p.id = r.player_id
     where r.game_date = $1::date order by r.total desc, r.completed_at limit 100`, [date, player]);
  // Player ids are never sent out: they are what proves who you are.
  return rows.map((r) => ({ rank: r.rank, name: r.name, total: r.total, you: r.you === true }));
}

export const setName = (q: Query, player: string, name: string) =>
  q(`update players set name = $2::text where id = $1::uuid returning id`, [player, name]);
