"use client";
import { useState } from "react";
import { MAX_TOTAL, scoreCurve, type ScoreGroup } from "@/lib/game";

const W = 700, H = 230, TOP = 34;
const BANDS = Array.from({ length: 7 }, (_, i) => ({ from: i * 100, to: i === 6 ? MAX_TOTAL : i * 100 + 99 }));

/** Where everyone's scores fall today, from 0 to 700, with the player marked. */
export function ScoreCurve({ scores, you }: { scores: ScoreGroup[]; you: number }) {
  const [active, setActive] = useState<number | null>(null);
  const curve = scoreCurve(scores);
  const y = (h: number) => H - h * (H - TOP);
  const line = curve.map((h, i) => `${i ? "L" : "M"}${i * 10} ${y(h).toFixed(1)}`).join("");
  const at = Math.min(curve.length - 1, Math.floor(you / 10));
  const next = Math.min(curve.length - 1, at + 1);
  const youY = y(curve[at] + (curve[next] - curve[at]) * ((you % 10) / 10));
  const inBand = (b: { from: number; to: number }) =>
    scores.reduce((sum, s) => sum + (s.total >= b.from && s.total <= b.to ? s.players : 0), 0);
  const players = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "player" : "players"}`;
  const all = scores.reduce((sum, s) => sum + s.players, 0);
  // Keeps the label inside the card when the score is near either end.
  const shift = you < 70 ? "0" : you > 630 ? "-100%" : "-50%";

  return (
    <figure className="curve">
      <div className="plot" onPointerLeave={() => setActive(null)}>
        <span className="you-label" style={{ left: `${(100 * you) / MAX_TOTAL}%`, transform: `translateX(${shift})` }}>You: {you}</span>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Curve of today's scores from 0 to ${MAX_TOTAL}. You scored ${you}.`}>
          <path d={`${line}L${W} ${H}L0 ${H}Z`} fill="var(--red)" opacity="0.16" />
          <path d={line} fill="none" stroke="var(--red)" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <line x1={you} x2={you} y1={TOP - 6} y2={H} stroke="var(--ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          {BANDS.map((b, i) => (
            <rect key={b.from} x={b.from} y="0" width="100" height={H} fill="var(--ink)" opacity={active === i ? 0.09 : 0}
              onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />
          ))}
        </svg>
        <i className="dot" style={{ left: `${(100 * you) / MAX_TOTAL}%`, top: `${(100 * youY) / H}%` }} />
      </div>
      <div className="axis" aria-hidden="true">
        {[0, 100, 200, 300, 400, 500, 600, 700].map((n) => <span key={n} style={{ left: `${(100 * n) / MAX_TOTAL}%` }}>{n}</span>)}
      </div>
      <figcaption>
        {active !== null
          ? `${BANDS[active].from} to ${BANDS[active].to} points: ${players(inBand(BANDS[active]))}`
          : all === 1 ? "You're the first to finish today. The curve fills in as others play." : `Scores from ${players(all)} so far today.`}
      </figcaption>
      <details>
        <summary>See the numbers</summary>
        <table>
          <thead><tr><th scope="col">Score</th><th scope="col">Players</th></tr></thead>
          <tbody>{BANDS.map((b) => <tr key={b.from}><td>{b.from} to {b.to}</td><td>{inBand(b)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
