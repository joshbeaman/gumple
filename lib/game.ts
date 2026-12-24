// Rules shared by the server and the browser. Never put answers in this file.
export const CATEGORIES = ["history", "people", "world", "property", "business", "everyday", "wildcard"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_NAMES: Record<Category, string> = {
  history: "History", people: "People & wealth", world: "World money", property: "Property",
  business: "Business", everyday: "Everyday life", wildcard: "Wildcard",
};
export const QUESTION_COUNT = 7;
export const MAX_TOTAL = 700;
export const MAX_GUESS = 1e18; // Room for trillions of dollars in rupiah or dong.
export const QUESTION_SECONDS = 30;
const LAUNCH_DATE = "2026-12-22";
const DAY = 86_400_000;

export const utcDate = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const addDays = (date: string, days: number) => utcDate(Date.parse(date) + days * DAY);
export const gameNumber = (date: string) => Math.max(1, Math.round((Date.parse(date) - Date.parse(LAUNCH_DATE)) / DAY) + 1);

/** Minutes ahead of UTC. The limits are the earliest and latest time zones on Earth. */
export const isOffset = (v: number) => Number.isInteger(v) && v >= -12 * 60 && v <= 14 * 60;
/** The player's local time, written as if it were UTC, so its date and hour can be read directly. */
export const localTime = (now: number, offset: number) => now + offset * 60_000;
export const localDate = (now: number, offset: number) => utcDate(localTime(now, offset));
/** Set by the browser so the server knows the player's time zone. */
export const OFFSET_COOKIE = "gumple_offset";
/** Browser only: what the player's own device says. */
export const deviceOffset = (now = Date.now()) => -new Date(now).getTimezoneOffset();

/** 100 for an exact guess, losing one point per 1% of error. A range, if set, counts as exact. */
export function scoreGuess(guess: number, answer: number, min?: number | null, max?: number | null): number {
  const low = min ?? answer;
  const high = max ?? answer;
  if (guess >= low && guess <= high) return 100;
  const target = guess < low ? low : high;
  if (target <= 0) return 0;
  // The tiny nudge stops floating point turning an exact half into the lower point.
  return Math.max(0, Math.round(100 - (100 * Math.abs(guess - target)) / target + 1e-9));
}

const UNITS: Record<string, number> = {
  "": 1, k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6,
  b: 1e9, bn: 1e9, billion: 1e9, t: 1e12, tn: 1e12, trillion: 1e12,
};

/** Reads "1,500", "8.2m" or "3 billion". Returns null if it is not a usable amount. */
export function parseAmount(text: string): number | null {
  const match = text.toLowerCase().replace(/[\s,_]/g, "").match(/^[^\d.a-z-]*(\d+\.?\d*|\.\d+)([a-z]*)$/);
  if (!match || !(match[2] in UNITS)) return null;
  const value = Math.round(Number(match[1]) * UNITS[match[2]] * 100) / 100;
  return Number.isFinite(value) && value <= MAX_GUESS ? value : null;
}

/** Always names the currency, since "$" alone could mean many: "$48.89M USD", "CHF 6.70". */
export function money(value: number, currency: string): string {
  const big = value >= 1e6;
  const text = new Intl.NumberFormat("en-US", {
    style: "currency", currency, currencyDisplay: "narrowSymbol", notation: big ? "compact" : "standard",
    ...(big ? { minimumFractionDigits: 0, maximumFractionDigits: 2 } : Number.isInteger(value) || value >= 10_000 ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  }).format(value);
  return text.includes(currency) ? text : `${text} ${currency}`;
}

/** One price, or both ends if any price in a range is right: "$15,000 to $40,000 CAD". */
export function moneyRange(low: number, high: number, currency: string): string {
  return low === high ? money(low, currency) : `${money(low, currency).replace(` ${currency}`, "")} to ${money(high, currency)}`;
}

export const currencyName = (currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "name" })
    .formatToParts(2).find((part) => part.type === "currency")?.value ?? currency;

export function verdict(total: number): string {
  if (total >= 600) return "Priceless performance!";
  if (total >= 500) return "Great guessing!";
  if (total >= 350) return "Right on the money. Mostly.";
  if (total >= 200) return "Some sense, some nonsense.";
  if (total >= 80) return "Your wallet needs supervision.";
  return "Money is a mystery.";
}

export const scoreEmoji = (score: number) => (score >= 90 ? "🟢" : score >= 60 ? "🟡" : score >= 25 ? "🟠" : "🔴");

export function cleanName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const name = input.normalize("NFKC").trim().replace(/\s+/g, " ");
  return /^[\p{L}\p{M}\p{N} ._'-]{2,20}$/u.test(name) ? name : null;
}

/** Counts days in a row, given played dates newest first. Not having played today yet keeps it alive. */
export function countStreak(dates: string[], today: string): number {
  let expected = dates[0] === today ? today : addDays(today, -1);
  let streak = 0;
  for (const date of dates) {
    if (date !== expected) break;
    streak++;
    expected = addDays(expected, -1);
  }
  return streak;
}

export type Rates = Record<string, number>;
/** Rates are units per US dollar. The same currency is returned untouched, with no rounding drift. */
export const convert = (amount: number, from: string, to: string, rates: Rates) =>
  from === to ? amount : (amount / rates[from]) * rates[to];

export type ScoreGroup = { total: number; players: number };
/** A smooth curve through everyone's scores: one height, 0 to 1, for every 10 points from 0 to 700. */
export function scoreCurve(groups: ScoreGroup[]): number[] {
  const spread = 40;
  const bell = (d: number) => Math.exp(-0.5 * (d / spread) ** 2);
  const heights = Array.from({ length: MAX_TOTAL / 10 + 1 }, (_, i) => {
    const x = i * 10;
    // Mirrored at both ends so scores near 0 and 700 are not flattened.
    return groups.reduce((sum, g) => sum + g.players * (bell(x - g.total) + bell(x + g.total) + bell(x - 2 * MAX_TOTAL + g.total)), 0);
  });
  const top = Math.max(...heights, 1e-9);
  return heights.map((h) => h / top);
}

// What the browser is allowed to see.
export type PublicQuestion = { position: number; category: Category; question: string; clarification: string; currency: string; converted: boolean; range: boolean };
/**
 * A finished question. Amounts are in the player's currency; guess is null if time ran out.
 * Any guess from low to high is right. They are the same number unless the answer is a range.
 */
export type ResultRow = PublicQuestion & {
  guess: number | null; low: number; high: number; score: number; originalLow: number; originalHigh: number; originalCurrency: string;
  explanation: string;
};
export type PlayState = {
  date: string; country: string | null; categories: Category[]; answered: ResultRow[];
  turn: { question: PublicQuestion; remainingMs: number; trillions: boolean } | null;
};
export type Results = {
  date: string; total: number; rows: ResultRow[]; name: string | null; scores: ScoreGroup[];
  players: number; average: number; rank: number; outperformed: number | null;
  streak: number; played: number; best: number; personalAverage: number;
};
export type LeaderboardRow = { rank: number; name: string | null; total: number; you: boolean };
