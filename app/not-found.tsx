import Link from "next/link";
export default function NotFound() {
  return (
    <main className="message">
      <h1>There is no page here</h1>
      <p>The address may be mistyped.</p>
      <Link className="button" href="/">Go to GUMPLE</Link>
    </main>
  );
}
