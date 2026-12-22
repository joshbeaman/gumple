import "server-only";
import postgres from "postgres";
import { isPractice } from "./practice";

export type Row = Record<string, any>;
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;
export class DatabaseNotSetUp extends Error {}

const store = globalThis as unknown as { gumpleDb?: Promise<Query> };

export const query: Query = async (text, params) => {
  store.gumpleDb ??= connect().catch((error) => { store.gumpleDb = undefined; throw error; });
  return (await store.gumpleDb)(text, params);
};

async function connect(): Promise<Query> {
  const url = process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (url) {
    const address = new URL(url);
    // Hosted URLs carry extra settings that Postgres itself would reject.
    address.search = "";
    const local = ["localhost", "127.0.0.1"].includes(address.hostname);
    const sql = postgres(address.toString(), { ssl: local ? false : "require", prepare: false, max: 3, idle_timeout: 20 });
    return (text, params = []) => sql.unsafe(text, params as any[]) as unknown as Promise<Row[]>;
  }
  if (process.env.VERCEL) throw new DatabaseNotSetUp("POSTGRES_URL is not set");

  // On your own computer: a small real Postgres, saved in the .data folder.
  const [{ PGlite }, fs] = await Promise.all([import("@electric-sql/pglite"), import("node:fs/promises")]);
  await fs.mkdir(".data", { recursive: true });
  const db = await PGlite.create(isPractice() ? ".data/practice" : ".data/gumple");
  await db.exec(await fs.readFile("supabase/setup.sql", "utf8"));
  return async (text, params = []) => (await db.query<Row>(text, params as any[])).rows;
}
