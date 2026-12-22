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

/**
 * How close the guess was. The answer sits in the middle, with nothing at the left
 * end and double the answer at the right, so the ends are where the score reaches 0.
 */
export function Closeness({ row }: { row: ResultRow }) {
  if (row.guess === null) return null;
  const ratio = row.guess / row.answer;
  const at = Math.min(100, ratio * 50);
  const beyond = ratio > 2;
  // Keeps the label inside the card when the marker is near either end.
  const shift = at < 12 ? "0" : at > 88 ? "-100%" : "-50%";
  return (
    <div className="closeness" role="img" aria-label={`Your guess was ${howFar(row.guess, row.answer).toLowerCase()}.`}>
      <span className="yours" style={{ left: `${at}%`, transform: `translateX(${shift})` }}>{beyond ? "You: off the scale" : "You"}</span>
      <div className="scale">
        <i className="gap" style={{ left: `${Math.min(at, 50)}%`, width: `${Math.abs(at - 50)}%`, transformOrigin: at < 50 ? "right" : "left" }} />
        <i className="target" />
        <i className={beyond ? "marker beyond" : "marker"} style={{ left: `${at}%` }} />
      </div>
      <div className="ends"><span>Too low</span><b>Answer</b><span>Too high</span></div>
    </div>
  );
}
