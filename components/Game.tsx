"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Closeness, Versus } from "@/components/Answer";
import { Timer } from "@/components/Timer";
import { COUNTRIES, currencyOf } from "@/lib/countries";
import { CATEGORY_NAMES, QUESTION_COUNT, QUESTION_SECONDS, currencyName, parseAmount, type PlayState } from "@/lib/game";

/** Adds thousands separators while leaving words such as "million" alone. */
function tidy(text: string) {
  const match = text.replace(/,/g, "").match(/^(\d+)(\.\d*)?(.*)$/);
  return match ? match[1].replace(/\B(?=(\d{3})+$)/g, ",") + (match[2] ?? "") + match[3] : text;
}

function pointsLine(score: number, timedOut: boolean) {
  if (timedOut) return "Time ran out.";
  if (score === 100) return "Perfect!";
  if (score >= 90) return "So close!";
  if (score >= 60) return "Nice guess.";
  if (score >= 25) return "In the neighborhood.";
  return score > 0 ? "A long way off." : "Not even close.";
}

export function Game({ initial, suggested }: { initial: PlayState; suggested: string }) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [country, setCountry] = useState(initial.country ?? suggested);
  const [viewing, setViewing] = useState(initial.answered.length - 1);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dropped, setDropped] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const { answered, turn } = state;
  const done = answered.length === QUESTION_COUNT;
  const setup = !turn && !done && (answered.length === 0 || !state.country);
  const shown = turn || setup ? null : answered[viewing];
  const position = turn ? turn.question.position : shown ? shown.position : answered.length + 1;
  const total = answered.reduce((sum, r) => sum + r.score, 0);
  const amount = parseAmount(text);
  const unit = text.match(/[a-z]+$/i)?.[0] ?? "";

  // A new question is ready to type into; a result is announced from its heading.
  const screen = turn ? `q${position}` : `a${position}`;
  const firstRender = useRef(true);
  useEffect(() => {
    if (turn) input.current?.focus({ preventScroll: true });
    if (firstRender.current) { firstRender.current = false; return; }
    window.scrollTo(0, 0);
    if (!turn) heading.current?.focus({ preventScroll: true });
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(path: string, body: object): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(path, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: state.date, ...body }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (data.answered.length > answered.length) setDropped(data.answered.length - 1);
      setState(data);
      setViewing(data.answered.length - 1);
      setText("");
      return true;
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) && !(e instanceof SyntaxError)
        ? e.message : "We could not reach GUMPLE. Check your connection and try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const start = () => send("/api/start", { country });
  const guess = (value: number | null) => send("/api/guess", { position, guess: value });
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (amount === null) setError("Enter an amount, such as 1,500 or 2.5 million.");
    else guess(amount);
  }
  function toggleUnit(name: string) {
    if (/\d/.test(text)) setText(text.replace(/\s*[a-z]*$/i, "") + (unit === name ? "" : ` ${name}`));
    input.current?.focus();
  }

  const category = turn?.question.category ?? shown?.category;
  return (
    <main className={`play ${category ?? "lobby"}`}>
      <header className="bar">
        <Link className="wordmark" href="/" prefetch={false}>GUMPLE</Link>
        <ol className="track" aria-label="Progress">
          {state.categories.map((name, i) => {
            const finished = i < answered.length;
            const current = i === position - 1;
            return (
              <li key={i}>
                <button
                  type="button" disabled={!finished || Boolean(turn) || setup} onClick={() => setViewing(i)}
                  style={{ "--ball": `var(--${name})` } as React.CSSProperties}
                  className={[finished ? "done" : current && turn ? "now" : "", finished && current ? "viewing" : "", i === dropped ? "dropped" : ""].join(" ")}
                  aria-current={current ? "step" : undefined}
                  aria-label={`Question ${i + 1}${finished ? `, ${answered[i].score} points` : current ? "" : ", not reached yet"}`}
                >{i + 1}</button>
              </li>
            );
          })}
        </ol>
      </header>
      {turn && <Timer key={position} remainingMs={turn.remainingMs} stopped={busy} onEnd={() => guess(amount)} />}

      <section className="question" key={screen}>
        {setup && (
          <>
            <h1 ref={heading} tabIndex={-1}>Where are you playing from?</h1>
            <p className="clarify">You&apos;ll guess every price in your own currency. It stays the same for the whole game.</p>
            <div className="field">
              <label htmlFor="country">Country</label>
              <select id="country" value={country} onChange={(e) => setCountry(e.target.value)}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            </div>
            <p className="readout">You&apos;ll play in <b>{currencyName(currencyOf(country))}</b>.</p>
            <p className="clarify">You get {QUESTION_SECONDS} seconds for each question. The clock starts as soon as you do.</p>
          </>
        )}

        {turn && (
          <>
            <p className="where">Question {position} of {QUESTION_COUNT}: {CATEGORY_NAMES[turn.question.category]}</p>
            <h1>{turn.question.question}</h1>
            <p className="clarify">{turn.question.clarification}{turn.question.converted && " Converted at today's exchange rate."}{turn.question.range && " The answer is a range: any guess inside it scores 100."}</p>
            <form onSubmit={submit} noValidate>
              <div className="field">
                <label htmlFor="guess">Your estimate in {currencyName(turn.question.currency)}</label>
                <div className="amount">
                  <span aria-hidden="true">{turn.question.currency}</span>
                  <input
                    id="guess" ref={input} value={text} onChange={(e) => { setText(tidy(e.target.value)); setError(""); }}
                    inputMode="decimal" autoComplete="off" enterKeyHint="done" placeholder="0" maxLength={30}
                    aria-describedby="readout" aria-invalid={error ? true : undefined}
                  />
                </div>
              </div>
              <div className="units" role="group" aria-label="Multiply by">
                {["thousand", "million", "billion", ...(turn.trillions ? ["trillion"] : [])].map((name) => (
                  <button key={name} type="button" aria-pressed={unit === name} onMouseDown={(e) => e.preventDefault()} onClick={() => toggleUnit(name)}>{name}</button>
                ))}
              </div>
              <p className="readout" id="readout" aria-live="polite">
                {amount !== null && `That's ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(amount)} ${turn.question.currency}.`}
              </p>
              {error && <p className="error" role="alert">{error}</p>}
              <button className="button" disabled={busy || !text}>{busy ? "Checking…" : "Lock it in"}</button>
            </form>
          </>
        )}

        {shown && (
          <>
            <p className="where">{shown.question}</p>
            <h1 ref={heading} tabIndex={-1} className="points">
              <span>{shown.score}</span> {shown.score === 1 ? "point" : "points"}
            </h1>
            <p className="clarify"><b>{pointsLine(shown.score, shown.guess === null)}</b> {done ? "Your final score is" : "Your total so far is"} {total}.</p>
            <div className="reveal"><Versus row={shown} /><Closeness row={shown} /></div>
          </>
        )}

        {!turn && (
          <>
            {error && <p className="error" role="alert">{error}</p>}
            {done
              ? <button className="button" onClick={() => router.replace("/results")}>See how you did</button>
              : <button className="button" disabled={busy} onClick={start}>
                  {busy ? "Loading…" : answered.length === 0 ? "Start the clock" : `Next question`}
                </button>}
          </>
        )}
      </section>
    </main>
  );
}
