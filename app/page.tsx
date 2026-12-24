import Link from "next/link";
import { Countdown } from "@/components/Countdown";
import { Machine } from "@/components/Machine";
import { query } from "@/lib/db";
import { currentDate, getPlayState } from "@/lib/engine";
import { QUESTION_COUNT, gameNumber } from "@/lib/game";
import { getOffset, getPlayer } from "@/lib/player";

export const dynamic = "force-dynamic";

export default async function Home() {
  const player = await getPlayer();
  const date = await currentDate(query, player, Date.now(), await getOffset());
  const { answered: finished, turn } = await getPlayState(query, player, date);
  const answered = finished.length;
  const done = answered === QUESTION_COUNT;
  return (
    <main className="home">
      <div className="hero">
        <div>
          <h1>GUMPLE</h1>
          <p className="tagline">How well do you know the value of the world?</p>
          <p className="how">Seven questions about what things cost, from famous towers to hot dogs. You get 30 seconds for each one, in your own currency. The closer your guess, the more you score.</p>
          <div className="actions">
            <Link className="button" href={done ? "/results" : "/play"} prefetch={false}>
              {done ? "See your results" : answered || turn ? "Keep playing" : "Play"}
            </Link>
            <Link href="/leaderboard" prefetch={false}>Today&apos;s leaderboard</Link>
          </div>
        </div>
        <Machine />
      </div>
      <div className="today">
        <span><b>Gumple #{gameNumber(date)}</b></span>
        <span>7 questions, about 4 minutes</span>
        <Countdown />
      </div>
    </main>
  );
}
