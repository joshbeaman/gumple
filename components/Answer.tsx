import { money, moneyRange, type ResultRow } from "@/lib/game";
import { howFar } from "@/lib/how-far";

/** The player's guess beside the real answer, in their currency. */
export function Versus({ row }: { row: ResultRow }) {
  return (
    <dl className="versus">
      <div><dt>You said</dt><dd>{row.guess === null ? "Out of time" : money(row.guess, row.currency)}</dd></div>
      <div>
        <dt>{row.range ? "Answer: anything from" : "Answer"}</dt>
        <dd>{moneyRange(row.low, row.high, row.currency)}{row.converted && <small> ({moneyRange(row.originalLow, row.originalHigh, row.originalCurrency)})</small>}</dd>
      </div>
      {row.guess !== null && <div><dt>You were</dt><dd>{howFar(row.guess, row.low, row.high)}</dd></div>}
    </dl>
  );
}

/**
 * How close the guess was. The answer sits in the middle, as a line or, for a range,
 * a band. The left end is nothing and the right end is double the highest right answer,
 * so the ends are where the score reaches 0.
 */
export function Closeness({ row }: { row: ResultRow }) {
  if (row.guess === null) return null;
  const { guess, low, high } = row;
  const [from, to] = row.range ? [38, 62] : [50, 50];
  const at = guess < low ? (guess / low) * from
    : guess <= high ? (row.range ? from + ((guess - low) / (high - low)) * (to - from) : from)
    : Math.min(100, to + (guess / high - 1) * (100 - to));
  const beyond = guess > 2 * high;
  const edge = Math.min(to, Math.max(from, at));
  // Keeps the label inside the card when the marker is near either end.
  const shift = at < 12 ? "0" : at > 88 ? "-100%" : "-50%";
  return (
    <div className="closeness" role="img" aria-label={`Your guess was ${howFar(guess, low, high).toLowerCase()}.`}>
      <span className="yours" style={{ left: `${at}%`, transform: `translateX(${shift})` }}>{beyond ? "You: off the scale" : "You"}</span>
      <div className="scale">
        <i className="gap" style={{ left: `${Math.min(at, edge)}%`, width: `${Math.abs(at - edge)}%`, transformOrigin: at < edge ? "right" : "left" }} />
        <i className={row.range ? "target band" : "target"} style={row.range ? { left: `${from}%`, width: `${to - from}%` } : undefined} />
        <i className={beyond ? "marker beyond" : "marker"} style={{ left: `${at}%` }} />
      </div>
      <div className="ends"><span>Too low</span><b>Answer</b><span>Too high</span></div>
    </div>
  );
}
