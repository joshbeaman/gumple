import { badRequest, isDate, playMove } from "@/lib/api";
import { isCountry } from "@/lib/countries";
import { query } from "@/lib/db";
import { startTurn } from "@/lib/engine";

export async function POST(request: Request) {
  const { date, country = null } = (await request.json().catch(() => null)) ?? {};
  if (!isDate(date) || (country !== null && !isCountry(country))) return badRequest("Choose a country from the list.");
  return playMove(date, (player, now, offset) => startTurn(query, player, date, country, now, offset));
}
