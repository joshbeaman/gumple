import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Game } from "@/components/Game";
import { isCountry } from "@/lib/countries";
import { query } from "@/lib/db";
import { currentDate, getPlayState } from "@/lib/engine";
import { QUESTION_COUNT } from "@/lib/game";
import { getOffset, getPlayer } from "@/lib/player";

export const metadata: Metadata = { title: "Play today's game" };
export const dynamic = "force-dynamic";

export default async function Play() {
  const player = await getPlayer();
  const state = await getPlayState(query, player, await currentDate(query, player, Date.now(), await getOffset()));
  if (state.answered.length === QUESTION_COUNT) redirect("/results");
  // Vercel says which country a visit comes from. It only pre-fills the list and is not stored.
  const from = (await headers()).get("x-vercel-ip-country");
  // The key starts the screen afresh if the player turns out to be on a different day.
  return <Game key={state.date} initial={state} suggested={isCountry(from) ? from : "US"} />;
}
