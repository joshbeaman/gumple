import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Game } from "@/components/Game";
import { isCountry } from "@/lib/countries";
import { query } from "@/lib/db";
import { currentDate, getPlayState } from "@/lib/engine";
import { QUESTION_COUNT } from "@/lib/game";
import { getPlayer } from "@/lib/player";

export const metadata: Metadata = { title: "Play today's game" };
export const dynamic = "force-dynamic";

export default async function Play() {
  const player = await getPlayer();
  const state = await getPlayState(query, player, await currentDate(query, player));
  if (state.answered.length === QUESTION_COUNT) redirect("/results");
  // Vercel says which country a visit comes from. It only pre-fills the list and is not stored.
  const from = (await headers()).get("x-vercel-ip-country");
  return <Game initial={state} suggested={isCountry(from) ? from : "US"} />;
}
