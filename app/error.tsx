"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="message">
      <h1>The gumball machine is jammed</h1>
      <p>Today&apos;s game did not load. Any answers you locked in are safe.</p>
      <button className="button" onClick={() => { reset(); location.reload(); }}>Try again</button>
    </main>
  );
}
