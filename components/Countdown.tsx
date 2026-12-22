"use client";
import { useEffect, useState } from "react";
import { msToNextGame, utcDate } from "@/lib/game";

/** Counts down to midnight UTC, then offers the new game. */
export function Countdown() {
  const [now, setNow] = useState<number | null>(null);
  const [loadedOn, setLoadedOn] = useState("");
  useEffect(() => {
    setLoadedOn(utcDate());
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (now === null) return <span className="count">Next game at midnight UTC</span>;
  if (utcDate(now) !== loadedOn) return <a href="/">A new game is ready</a>;
  const s = Math.floor(msToNextGame(now) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return <span className="count">Next game in <b>{pad(Math.floor(s / 3600))}:{pad(Math.floor(s / 60) % 60)}:{pad(s % 60)}</b></span>;
}
