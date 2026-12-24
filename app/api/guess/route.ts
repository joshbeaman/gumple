import { badRequest, isDate, playMove } from "@/lib/api";
import { query } from "@/lib/db";
import { submitGuess } from "@/lib/engine";
import { MAX_GUESS, QUESTION_COUNT } from "@/lib/game";

export async function POST(request: Request) {
  const { date, position, guess } = (await request.json().catch(() => null)) ?? {};
  // A null guess means the player ran out of time.
  const amountOk = guess === null || (typeof guess === "number" && Number.isFinite(guess) && guess >= 0 && guess <= MAX_GUESS);
  if (!isDate(date) || !Number.isInteger(position) || position < 1 || position > QUESTION_COUNT || !amountOk) {
    return badRequest("Enter an amount as a number.");
  }
  const amount = guess === null ? null : Math.round(guess * 100) / 100;
  return playMove(date, (player, now, offset) => submitGuess(query, player, date, position, amount, now, offset));
}
