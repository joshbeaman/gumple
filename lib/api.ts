import "server-only";
import { NextResponse } from "next/server";
import { query } from "./db";
import { GameError, getPlayState } from "./engine";
import { getOffset, getOrCreatePlayer } from "./player";

export const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const badRequest = (error: string) => NextResponse.json({ error }, { status: 400 });

/** Runs one move for the player, then sends back where their game stands. */
export async function playMove(date: string, move: (player: string, now: number, offset: number) => Promise<void>) {
  try {
    const player = await getOrCreatePlayer();
    await move(player, Date.now(), await getOffset());
    return NextResponse.json(await getPlayState(query, player, date));
  } catch (error) {
    if (error instanceof GameError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error(error);
    return NextResponse.json({ error: "That did not go through. Try again." }, { status: 500 });
  }
}
