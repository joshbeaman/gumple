import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { setName } from "@/lib/engine";
import { cleanName } from "@/lib/game";
import { getPlayer } from "@/lib/player";

export async function POST(request: Request) {
  const name = cleanName((await request.json().catch(() => null))?.name);
  if (!name) return NextResponse.json({ error: "Use 2 to 20 letters, numbers or spaces." }, { status: 400 });
  const player = await getPlayer();
  try {
    if (!player || !(await setName(query, player, name)).length) {
      return NextResponse.json({ error: "Play today's game first." }, { status: 409 });
    }
    return NextResponse.json({ name });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Your name was not saved. Try again." }, { status: 500 });
  }
}
