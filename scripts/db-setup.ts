// Runs supabase/setup.sql against the database in POSTGRES_URL. Safe to repeat.
import { readFileSync } from "node:fs";
import postgres from "postgres";

const url = process.env.POSTGRES_URL;
if (!url) throw new Error("POSTGRES_URL is not set");
const address = new URL(url);
address.search = "";
const sql = postgres(address.toString(), { ssl: "require", prepare: false, max: 1, onnotice: () => {} });
try {
  await sql.unsafe(readFileSync(new URL("../supabase/setup.sql", import.meta.url), "utf8"));
  const [{ count }] = await sql`select count(*)::int as count from questions`;
  const open = await sql`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`;
  console.log(`Ready: ${count} questions. Tables open to the public API: ${open.length}`);
} finally {
  await sql.end();
}
