import { money, type ResultRow } from "@/lib/game";

export function howFar(guess: number, answer: number) {
  const off = (100 * Math.abs(guess - answer)) / answer;
  if (off < 0.05) return "Spot on";
  if (guess > answer && off >= 900) return `${Math.round(guess / answer).toLocaleString("en-US")} times too high`;
  return `${off < 1 ? "Under 1" : Math.round(off)}% ${guess > answer ? "too high" : "too low"}`;
}

/** The player's guess beside the real answer, in their currency. */
export function Versus({ row }: { row: ResultRow }) {
  return (
    <dl className="versus">
      <div><dt>You said</dt><dd>{row.guess === null ? "Out of time" : money(row.guess, row.currency)}</dd></div>
      <div>
        <dt>Answer</dt>
        <dd>{money(row.answer, row.currency)}{row.converted && <small> ({money(row.originalAnswer, row.originalCurrency)})</small>}</dd>
      </div>
      {row.guess !== null && <div><dt>You were</dt><dd>{howFar(row.guess, row.answer)}</dd></div>}
    </dl>
  );
}

export function Explanation({ row }: { row: ResultRow }) {
  return (
    <>
      <p>{row.explanation}</p>
      <p className="source"><a href={row.sourceUrl} target="_blank" rel="noreferrer">Source: {row.source}</a></p>
    </>
  );
}
