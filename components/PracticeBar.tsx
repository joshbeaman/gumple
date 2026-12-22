"use client";
import { useState } from "react";

export function PracticeBar() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function restart() {
    setBusy(true);
    const ok = await fetch("/api/practice", { method: "POST" }).then((r) => r.ok, () => false);
    if (ok) location.assign("/play");
    else { setBusy(false); setFailed(true); }
  }
  return (
    <aside className="practice" aria-label="Practice mode">
      <span>{failed ? "That did not work. Try again." : "Practice version"}</span>
      <button onClick={restart} disabled={busy}>{busy ? "Starting…" : "New game"}</button>
    </aside>
  );
}
