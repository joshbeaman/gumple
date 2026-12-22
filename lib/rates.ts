import type { Rates } from "./game.ts";
import backup from "../data/rates.json" with { type: "json" };

type Query = (text: string, params?: unknown[]) => Promise<Record<string, any>[]>;
const saved = new Map<string, Rates>();

/** The day's exchange rates. The first visitor of the day fetches them; everyone after gets the same ones. */
export async function getRates(q: Query, date: string): Promise<Rates> {
  const known = saved.get(date);
  if (known) return known;
  const load = async () => (await q(`select rates from exchange_rates where game_date = $1::date`, [date]))[0]?.rates as Rates | undefined;
  let rates = await load();
  if (!rates) {
    const [latest] = await q(`select rates from exchange_rates order by game_date desc limit 1`);
    const fresh = (await fetchRates()) ?? latest?.rates ?? (backup as Rates);
    await q(`insert into exchange_rates (game_date, rates) values ($1::date, $2::text::jsonb) on conflict do nothing`, [date, JSON.stringify(fresh)]);
    rates = (await load())!;
  }
  saved.set(date, rates);
  return rates;
}

async function fetchRates(): Promise<Rates | null> {
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(4000), cache: "no-store" });
    const rates = (await response.json()).rates as Rates;
    // Use them only if every currency we rely on is there and makes sense.
    return Object.keys(backup).every((c) => rates[c] > 0) ? rates : null;
  } catch {
    return null;
  }
}
