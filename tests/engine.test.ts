import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { currentDate, getLeaderboard, getPlayState, getResults, setName, startTurn, submitGuess as lockGuess } from "../lib/engine.ts";
import { CATEGORIES, addDays, convert } from "../lib/game.ts";
import { questions, retired } from "../data/questions.ts";
import rates from "../data/rates.json" with { type: "json" };

const DAY = "2027-01-10";
const NOON = Date.parse(DAY) + 12 * 3600_000;
let q: (text: string, params?: unknown[]) => Promise<Record<string, any>[]>;

// Starts the question, then answers it a second later.
async function submitGuess(query: typeof q, player: string, date: string, position: number, guess: number | null, now: number, offset = 0) {
  await startTurn(query, player, date, "US", now, offset);
  await lockGuess(query, player, date, position, guess, now + 1000, offset);
}

before(async () => {
  globalThis.fetch = async () => { throw new Error("offline"); }; // Uses the backup rates.
  const db = await PGlite.create();
  const sql = readFileSync("supabase/setup.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql); // Running it twice must be harmless.
  q = async (text, params = []) => (await db.query<Record<string, any>>(text, params as any[])).rows;
});

const answers = async (date: string) => (await q(
  `select x.answer, x.currency from daily_games d join questions x on x.id = d.question_id where game_date = $1::date order by position`, [date])).map((r) => convert(Number(r.answer), r.currency, "USD", rates));
async function play(player: string, date: string, factor: number) {
  await getPlayState(q, player, date);
  const a = await answers(date);
  for (let i = 0; i < 7; i++) await submitGuess(q, player, date, i + 1, a[i] * factor, Date.parse(date) + 12 * 3600_000);
}

test("everyone gets the same seven questions, one per category", async () => {
  const [a, b] = await Promise.all([getPlayState(q, null, DAY), getPlayState(q, randomUUID(), DAY)]);
  assert.deepEqual(a, b);
  assert.deepEqual(a.categories, [...CATEGORIES]);
  assert.equal(a.turn, null); // The question stays hidden until the clock starts.
});
test("a week and a day of games has no repeated question", async () => {
  for (let i = 1; i <= 7; i++) await getPlayState(q, null, addDays(DAY, i));
  const [row] = await q(`select count(distinct question_id)::int as n, count(*)::int as total from daily_games`);
  assert.deepEqual(row, { n: 56, total: 56 });
  await getPlayState(q, null, addDays(DAY, 8)); // Then it reuses the oldest ones.
});
test("a hand-picked question is kept", async () => {
  await q(`insert into daily_games values ('2027-06-01', 3, 'wil-012')`);
  const state = await getPlayState(q, null, "2027-06-01");
  assert.equal(state.categories[2], "wildcard");
  assert.equal(state.categories.length, 7);
});
test("answers lock, keep their order, and are revealed one at a time", async () => {
  const player = randomUUID();
  await assert.rejects(lockGuess(q, player, DAY, 1, 5, NOON, 0), /not started/);
  await assert.rejects(startTurn(q, player, DAY, null, NOON, 0), /country/);
  await startTurn(q, player, DAY, "US", NOON, 0);
  const asking = await getPlayState(q, player, DAY, NOON + 5000);
  assert.equal(asking.turn!.remainingMs, 25_000);
  assert.deepEqual(Object.keys(asking.turn!.question).sort(), ["category", "clarification", "converted", "currency", "position", "question", "range"]);
  assert.deepEqual(asking.answered, []);
  await assert.rejects(lockGuess(q, player, DAY, 2, 5, NOON, 0), /not started/);
  await lockGuess(q, player, DAY, 1, 5, NOON + 5000, 0);
  await assert.rejects(lockGuess(q, player, DAY, 1, 6, NOON + 6000, 0), /locked/);
  await assert.rejects(startTurn(q, player, addDays(DAY, 1), "US", NOON, 0), /ended/);
  const state = await getPlayState(q, player, DAY, NOON + 7000);
  assert.deepEqual([state.answered.length, state.answered[0].guess, state.turn], [1, 5, null]);
  assert.ok(state.answered[0].low > 0);
  assert.equal(await getResults(q, player, DAY), null);
});
test("the clock cannot be restarted, and running out scores 0", async () => {
  const player = randomUUID();
  await startTurn(q, player, DAY, "US", NOON, 0);
  await startTurn(q, player, DAY, "US", NOON + 20_000, 0);
  assert.equal((await getPlayState(q, player, DAY, NOON + 20_000)).turn!.remainingMs, 10_000);
  await lockGuess(q, player, DAY, 1, 5, NOON + 60_000, 0); // Too late, so the guess is dropped.
  let state = await getPlayState(q, player, DAY, NOON + 61_000);
  assert.deepEqual([state.answered[0].guess, state.answered[0].score], [null, 0]);
  await startTurn(q, player, DAY, null, NOON + 70_000, 0);
  state = await getPlayState(q, player, DAY, NOON + 200_000); // Closed the page and came back.
  assert.deepEqual([state.answered.length, state.answered[1].guess, state.turn], [2, null, null]);
});
test("guesses in another currency are scored fairly, and the country sticks", async () => {
  const player = randomUUID();
  await getPlayState(q, player, DAY);
  const yen = convert((await answers(DAY))[0], "USD", "JPY", rates);
  await startTurn(q, player, DAY, "JP", NOON, 0);
  await startTurn(q, player, DAY, "GB", NOON, 0);
  await lockGuess(q, player, DAY, 1, yen * 0.9, NOON, 0);
  const { answered: [row], country } = await getPlayState(q, player, DAY, NOON);
  assert.deepEqual([country, row.currency, row.score, row.originalCurrency, row.converted], ["JP", "JPY", 90, "USD", true]);
  assert.ok(Math.abs(row.low / yen - 1) < 1e-9);
});
test("two answers sent at once: only one is saved", async () => {
  const player = randomUUID();
  await startTurn(q, player, DAY, "US", NOON, 0);
  const tries = await Promise.allSettled([1, 2, 3].map((g) => lockGuess(q, player, DAY, 1, g, NOON, 0)));
  assert.equal(tries.filter((t) => t.status === "fulfilled").length, 1);
});
test("totals, ranks, ties and leaderboard", async () => {
  const [ace, tieA, tieB, last] = [1, 2, 3, 4].map(() => randomUUID());
  await play(ace, DAY, 1); await play(tieA, DAY, 0.5); await play(tieB, DAY, 0.5); await play(last, DAY, 3);
  const top = (await getResults(q, ace, DAY))!;
  assert.deepEqual([top.total, top.rank, top.outperformed, top.players], [700, 1, 100, 4]);
  assert.deepEqual(top.scores.map((s) => s.players), [1, 2, 1]);
  const tied = (await getResults(q, tieB, DAY))!;
  assert.deepEqual([tied.rank, tied.outperformed], [2, 33]);
  assert.equal((await getResults(q, last, DAY))!.total, 0);
  await setName(q, ace, "Ace");
  const board = await getLeaderboard(q, ace, DAY);
  assert.deepEqual(board.map((r) => r.rank), [1, 2, 2, 4]);
  assert.deepEqual(board[0], { rank: 1, name: "Ace", total: 700, you: true });
  await play(ace, addDays(DAY, 1), 1);
  assert.equal((await getResults(q, ace, addDays(DAY, 1)))!.streak, 2);
});
test("a game started before midnight can be finished just after", async () => {
  const player = randomUUID();
  const after = (minutes: number) => Date.parse(addDays(DAY, 1)) + minutes * 60_000;
  assert.equal(await currentDate(q, player, after(5), 0), addDays(DAY, 1));
  await submitGuess(q, player, DAY, 1, 5, NOON);
  assert.equal(await currentDate(q, player, after(5), 0), DAY);
  await submitGuess(q, player, DAY, 2, 5, after(5));
  await assert.rejects(submitGuess(q, player, DAY, 3, 5, after(61)), /ended/);
});
test("the day changes at the player's own midnight", async () => {
  const [EDMONTON, TOKYO] = [-6 * 60, 9 * 60];
  const next = addDays(DAY, 1);
  const utc = (date: string, time: string) => Date.parse(`${date}T${time}Z`);
  const when = (now: number, offset: number) => currentDate(q, null, now, offset);
  assert.equal(await when(utc(next, "05:59:59"), EDMONTON), DAY);
  assert.equal(await when(utc(next, "06:00:00"), EDMONTON), next);
  assert.equal(await when(utc(DAY, "14:59:59"), TOKYO), DAY);
  assert.equal(await when(utc(DAY, "15:00:00"), TOKYO), next);

  // Past midnight UTC, but still the evening before in Edmonton.
  const player = randomUUID();
  await submitGuess(q, player, DAY, 1, 5, utc(next, "05:50:00"), EDMONTON);
  await assert.rejects(startTurn(q, player, next, "US", utc(next, "05:51:00"), EDMONTON), /ended/);
  // The hour to finish also runs from their own midnight.
  assert.equal(await currentDate(q, player, utc(next, "06:59:00"), EDMONTON), DAY);
  assert.equal(await currentDate(q, player, utc(next, "07:01:00"), EDMONTON), next);
});
test("any guess inside a range scores 100, in any currency", async () => {
  const date = "2027-07-01";
  const noon = Date.parse(date) + 12 * 3600_000;
  await q(`insert into daily_games values ($1::date, 1, 'his-009')`, [date]);
  for (const [guess, score] of [[15000, 100], [27000, 100], [40000, 100], [7500, 50], [44000, 90], [90000, 0]]) {
    for (const [country, currency] of [["CA", "CAD"], ["JP", "JPY"]]) {
      const player = randomUUID();
      await startTurn(q, player, date, country, noon, 0);
      const { turn } = await getPlayState(q, player, date, noon);
      assert.equal(turn!.question.range, true);
      assert.ok(!JSON.stringify(turn).includes("15000"));
      await lockGuess(q, player, date, 1, Math.round(convert(guess, "CAD", currency, rates) * 100) / 100, noon + 1000, 0);
      const { answered: [row] } = await getPlayState(q, player, date, noon + 2000);
      assert.deepEqual([row.score, row.originalLow, row.originalHigh], [score, 15000, 40000], `${guess} ${currency}`);
    }
  }
});
test("retired questions are never picked, and results that used them survive", async () => {
  const old = retired[0];
  await q(`insert into questions (id, category, question, answer, currency, period, explanation, source, source_url, status)
           values ($1, 'history', 'Old?', 100, 'USD', 'x', 'x', 'x', 'x', 'approved')`, [old]);
  await q(`insert into daily_games values ('2027-08-01', 1, $1)`, [old]);
  const player = randomUUID();
  await play(player, "2027-08-01", 1);
  const file = readFileSync("supabase/setup.sql", "utf8");
  await q(file.slice(file.indexOf("update questions set status")).replace(/;\s*$/, ""));
  assert.equal((await getResults(q, player, "2027-08-01"))!.total, 700);
  assert.equal((await q(`select count(*)::int as n from questions where status = 'approved'`))[0].n, questions.length);
  for (let i = 0; i < 15; i++) await getPlayState(q, null, addDays("2027-09-01", i));
  assert.equal((await q(`select 1 from daily_games where question_id = $1 and game_date > '2027-08-01'`, [old])).length, 0);
});
