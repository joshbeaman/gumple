"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function NameForm({ initial }: { initial: string | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [name, setName] = useState(initial ?? "");
  const [editing, setEditing] = useState(!initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/name", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }),
      });
      const data = await response.json();
      if (response.ok) { setSaved(data.name); setEditing(false); router.refresh(); } else setError(data.error);
    } catch {
      setError("Your name was not saved. Check your connection and try again.");
    }
    setBusy(false);
  }

  if (!editing) {
    return <p style={{ marginTop: "0.75rem" }}>You&apos;re on the leaderboard as <b>{saved}</b>.
      <button className="link" onClick={() => setEditing(true)}>Change name</button></p>;
  }
  return (
    <form className="name" onSubmit={save}>
      <label>Your name on the leaderboard
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="nickname" />
      </label>
      <button className="button plain" disabled={busy || name.trim().length < 2}>Save name</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
