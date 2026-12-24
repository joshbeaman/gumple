import type { Metadata } from "next";
import Link from "next/link";
import { query } from "@/lib/db";
import { getLeaderboard } from "@/lib/engine";
import { gameNumber, localDate } from "@/lib/game";
import { getOffset, getPlayer } from "@/lib/player";

export const metadata: Metadata = { title: "Today's leaderboard" };
export const dynamic = "force-dynamic";

export default async function Leaderboard() {
  const date = localDate(Date.now(), await getOffset());
  const rows = await getLeaderboard(query, await getPlayer(), date);
  const played = rows.some((r) => r.you);
  return (
    <main className="page">
      <header className="bar">
        <Link className="wordmark" href="/" prefetch={false}>GUMPLE</Link>
        {played && <Link href="/results" prefetch={false}>Your results</Link>}
      </header>
      <h1>Leaderboard</h1>
      <p>Gumple #{gameNumber(date)}. A new one starts at midnight your time.</p>
      {rows.length === 0 ? <p style={{ margin: "2rem 0" }}>Nobody has finished today&apos;s game yet. First place is open.</p> : (
        <table className="board">
          <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Score</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={r.you ? "you" : undefined}>
                <td>{r.rank}</td><td>{r.name ?? "Anonymous"}{r.you && " (you)"}</td><td>{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!played && <Link className="button" href="/play" prefetch={false}>Play today&apos;s game</Link>}
    </main>
  );
}
