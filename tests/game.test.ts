import assert from "node:assert/strict";
import { test } from "node:test";
import { COUNTRIES } from "../lib/countries.ts";
import { cleanName, convert, countStreak, currencyName, isOffset, localDate, money, moneyRange, parseAmount, scoreCurve, scoreGuess } from "../lib/game.ts";
import rates from "../data/rates.json" with { type: "json" };
import { questions, retired } from "../data/questions.ts";
import { howFar } from "../lib/how-far.ts";

test("scores match the table in the brief", () => {
  const cases = [[100000, 100], [95000, 95], [110000, 90], [150000, 50], [200000, 0], [900000, 0], [0, 0]];
  for (const [guess, points] of cases) assert.equal(scoreGuess(guess, 100000), points);
});
test("small, zero, half-point and range answers score sensibly", () => {
  assert.equal(scoreGuess(1.35, 1.5), 90);
  assert.equal(scoreGuess(0, 0), 100);
  assert.equal(scoreGuess(1, 0), 0);
  assert.equal(scoreGuess(99.5, 100), 100);
  assert.equal(scoreGuess(1.005, 1), 100);
  assert.equal(scoreGuess(95, 100, 90, 110), 100);
  assert.equal(scoreGuess(81, 100, 90, 110), 90);
  assert.equal(scoreGuess(121, 100, 90, 110), 90);
});
test("amounts are read the way people type them", () => {
  const good: [string, number][] = [["1,500", 1500], ["8.2m", 8.2e6], ["$3 billion", 3e9], [".5", 0.5], ["12.", 12], ["0", 0], ["26.2 bn", 26.2e9], ["9999t", 9999e12]];
  for (const [text, value] of good) assert.equal(parseAmount(text), value, text);
  for (const text of ["", "-5", "abc", "1.2.3", "5 zillion", "9999999t", "1e5"]) assert.equal(parseAmount(text), null, text);
});
test("ranges are shown and measured from the nearer end", () => {
  assert.equal(moneyRange(15000, 40000, "CAD"), "$15,000 to $40,000 CAD");
  assert.equal(moneyRange(100, 100, "CAD"), "$100 CAD");
  assert.equal(howFar(20000, 15000, 40000), "In the range");
  assert.equal(howFar(7500, 15000, 40000), "50% too low");
  assert.equal(howFar(44000, 15000, 40000), "10% too high");
  assert.equal(howFar(100, 100, 100), "Spot on");
});
test("streaks", () => {
  assert.equal(countStreak(["2026-03-02", "2026-03-01", "2026-02-28", "2026-02-26"], "2026-03-02"), 3);
  assert.equal(countStreak(["2026-03-01"], "2026-03-02"), 1);
  assert.equal(countStreak(["2026-02-27"], "2026-03-02"), 0);
  assert.equal(countStreak([], "2026-03-02"), 0);
});
test("names", () => {
  assert.equal(cleanName("  Zoë   B "), "Zoë B");
  for (const bad of ["a", "x".repeat(21), "<b>hi</b>", 5, null]) assert.equal(cleanName(bad), null);
});
test("every country and question has a working currency", () => {
  assert.ok(COUNTRIES.length > 50);
  assert.equal(new Set(COUNTRIES.map((c) => c.code)).size, COUNTRIES.length);
  for (const code of [...COUNTRIES.map((c) => c.currency), ...questions.map((q) => q.currency)]) {
    assert.ok((rates as Record<string, number>)[code] > 0 && currencyName(code) !== code, code);
  }
  assert.equal(convert(1.1, "GBP", "GBP", rates), 1.1);
  const there = convert(100, "USD", "JPY", rates);
  assert.ok(Math.abs(convert(there, "JPY", "USD", rates) - 100) < 1e-9);
});
test("the score curve peaks where the scores are", () => {
  const curve = scoreCurve([{ total: 300, players: 5 }, { total: 600, players: 1 }]);
  assert.equal(curve.length, 71);
  assert.equal(curve.indexOf(Math.max(...curve)), 30);
  assert.ok(curve[60] > curve[50] && curve[60] < 0.5);
  assert.equal(scoreCurve([{ total: 0, players: 3 }])[0], 1);
  assert.equal(scoreCurve([{ total: 700, players: 3 }])[70], 1);
});
test("every amount of money names its currency", () => {
  assert.equal(money(48890955, "USD"), "$48.89M USD");
  assert.equal(money(30e6, "GBP"), "£30M GBP");
  assert.equal(money(26.44, "AUD"), "$26.44 AUD");
  for (const c of COUNTRIES) assert.ok(money(1234.5, c.currency).includes(c.currency), c.currency);
  for (const q of questions) {
    for (const [text] of q.explanation.matchAll(/[$£€₹][\d,.]*\d( million| billion)?(.{0,4})/g)) assert.match(text, / (USD|GBP|EUR|INR|AUD|CAD)$/, q.id);
    assert.doesNotMatch(q.question + q.clarification, /[$£€₹]/, q.id);
  }
});
test("every question is complete", () => {
  assert.equal(new Set(questions.map((q) => q.id)).size, questions.length);
  assert.ok(!questions.some((q) => retired.includes(q.id)));
  for (const q of questions) {
    assert.ok(q.answer > 0 && q.explanation && q.clarification && q.url.startsWith("https://"), q.id);
    assert.ok(q.id.startsWith(q.category.slice(0, 3)), q.id);
    assert.ok(money(q.answer, q.currency), q.id);
    if (q.range) assert.ok(q.range[0] > 0 && q.range[0] < q.range[1] && q.range[0] <= q.answer && q.answer <= q.range[1], q.id);
  }
});
test("time zones that do not exist are refused", () => {
  for (const good of [-720, -360, 0, 345, 840]) assert.ok(isOffset(good));
  for (const bad of [-721, 841, 1e9, 1.5, NaN]) assert.ok(!isOffset(bad));
  assert.equal(localDate(Date.parse("2026-12-24T04:46:00Z"), -360), "2026-12-23");
  assert.equal(localDate(Date.parse("2026-12-24T04:46:00Z"), 780), "2026-12-24");
});
