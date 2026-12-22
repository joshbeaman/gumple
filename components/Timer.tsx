"use client";
import { useEffect, useRef, useState } from "react";
import { QUESTION_SECONDS } from "@/lib/game";

/** A bar that drains to nothing, then calls onEnd once. */
export function Timer({ remainingMs, stopped, onEnd }: { remainingMs: number; stopped: boolean; onEnd: () => void }) {
  const [left, setLeft] = useState(remainingMs);
  const [endsAt] = useState(() => (typeof performance === "undefined" ? 0 : performance.now()) + remainingMs);
  const end = useRef(onEnd);
  useEffect(() => { end.current = onEnd; });
  useEffect(() => {
    if (stopped) return;
    const timer = setInterval(() => {
      const now = Math.max(0, endsAt - performance.now());
      setLeft(now);
      if (now === 0) { clearInterval(timer); end.current(); }
    }, 100);
    return () => clearInterval(timer);
  }, [stopped, endsAt]);
  const seconds = Math.ceil(left / 1000);
  return (
    <div className={`timer ${seconds <= 8 ? "low" : ""}`}>
      <div className="rail"><div style={{ transform: `scaleX(${Math.min(1, left / (QUESTION_SECONDS * 1000))})` }} /></div>
      <span className="count" role="timer">{seconds}<span className="sr"> seconds left</span></span>
      <span className="sr" aria-live="assertive">{seconds <= 10 && seconds > 0 ? "10 seconds left" : ""}</span>
    </div>
  );
}
