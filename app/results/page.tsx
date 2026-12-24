import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Versus } from "@/components/Answer";
import { Countdown } from "@/components/Countdown";
import { NameForm } from "@/components/NameForm";
import { ScoreCurve } from "@/components/ScoreCurve";
import { Share } from "@/components/Share";
import { Total } from "@/components/Total";
import { query } from "@/lib/db";
import { getResults, latestFinishedDate } from "@/lib/engine";
import { CATEGORY_NAMES, MAX_TOTAL, gameNumber, localDate, verdict } from "@/lib/game";
import { getOffset, getPlayer } from "@/lib/player";

export const metadata: Metadata = { title: "Your results" };
export const dynamic = "force-dynamic";

export default async function ResultsPage() {
  const player = await getPlayer();
  const date = await latestFinishedDate(query, player, localDate(Date.now(), await getOffset()));
  const results = date && (await getResults(query, player, date));
  if (!results) redirect("/play");

  const number = gameNumber(results.date);
  const scores = results.rows.map((r) => r.score);
  const best = scores.indexOf(Math.max(...scores));
  const worst = scores.indexOf(Math.min(...scores));
  return (
    <main className="page">
      <header className="bar">
        <Link className="wordmark" href="/" prefetch={false}>GUMPLE</Link>
        <Link href="/leaderboard" prefetch={false}>Leaderboard</Link>
      </header>
      <section className="total">
        <Total value={results.total} />
        <p className="outof">out of {MAX_TOTAL} in Gumple #{number}</p>
        <h1>{verdict(results.total)}</h1>
        <Share number={number} total={results.total} rows={results.rows.map((r) => ({ category: r.category, score: r.score }))} />
      </section>
      <dl className="standing">
        <div><dt>world rank</dt><dd>#{results.rank.toLocaleString("en-US")}</dd></div>
        <div>
          <dt>{results.outperformed === null ? "first to finish" : "of players beaten"}</dt>
          <dd>{results.outperformed === null ? "1st" : `${results.outperformed}%`}</dd>
        </div>
        <div><dt>average score</dt><dd>{results.average}</dd></div>
      </dl>
      <h2>How everyone scored</h2>
      <ScoreCurve scores={results.scores} you={results.total} />
      <NameForm initial={results.name} />

      <h2>What it really cost</h2>
      <ol className="answers">
        {results.rows.map((r, i) => (
          <li key={r.position} className={r.category}>
            <div className="gumball" style={{ "--fill": `${r.score}%` } as React.CSSProperties}>
              <i style={{ animationDelay: `${300 + i * 120}ms` }} />
              <span>{r.score}<span className="sr"> points out of 100</span></span>
            </div>
            <div>
              <p className="tag">
                {CATEGORY_NAMES[r.category]}
                {best !== worst && i === best && " (your best)"}
                {best !== worst && i === worst && " (your worst)"}
              </p>
              <h3>{r.question}</h3>
              <Versus row={r} />
              <p>{r.explanation}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2>Your record</h2>
      <dl className="stats">
        <div><dt>day streak</dt><dd>{results.streak}</dd></div>
        <div><dt>games played</dt><dd>{results.played}</dd></div>
        <div><dt>best score</dt><dd>{results.best}</dd></div>
        <div><dt>your average</dt><dd>{results.personalAverage}</dd></div>
      </dl>
      <p className="next"><Countdown /></p>
      <p className="credit"><a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">Rates By Exchange Rate API</a></p>
    </main>
  );
}
