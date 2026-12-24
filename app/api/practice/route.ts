import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { CATEGORIES, localDate } from "@/lib/game";
import { getOffset } from "@/lib/player";
import { isPractice } from "@/lib/practice";

/** Practice only: picks seven new questions at random and makes you a new player. */
export async function POST() {
  if (!isPractice()) return new NextResponse(null, { status: 404 });
  const today = localDate(Date.now(), await getOffset());
  for (const table of ["guesses", "turns", "daily_games"]) await query(`delete from ${table} where game_date = $1::date`, [today]);
  for (const [i, category] of CATEGORIES.entries()) {
    await query(
      `insert into daily_games (game_date, position, question_id)
       select $1::date, $2::int, id from questions where category = $3::text and status = 'approved' order by random() limit 1`,
      [today, i + 1, category]);
  }
  // Past totals stay, so the score curve fills in with your own attempts.
  (await cookies()).delete("gumple_player");
  return NextResponse.json({ ok: true });
}
