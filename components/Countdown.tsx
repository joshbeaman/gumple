"use client";
import { useEffect, useState } from "react";
import { deviceOffset, localDate } from "@/lib/game";

const today = (now: number) => localDate(now, deviceOffset(now));
function msToMidnight(now: number) {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - now;
}

/** Counts down to midnight on the player's own device, then offers the new game. */
export function Countdown() {
  const [now, setNow] = useState<number | null>(null);
  const [loadedOn, setLoadedOn] = useState("");
  useEffect(() => {
    setLoadedOn(today(Date.now()));
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (now === null) return <span className="count">Next game at midnight</span>;
  if (today(now) !== loadedOn) return <a href="/">A new game is ready</a>;
  const s = Math.floor(msToMidnight(now) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return <span className="count">Next game in <b>{pad(Math.floor(s / 3600))}:{pad(Math.floor(s / 60) % 60)}:{pad(s % 60)}</b></span>;
}
