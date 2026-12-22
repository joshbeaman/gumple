import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "gumple_player";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A random id in a cookie that page scripts cannot read. No sign-up needed. */
export async function getPlayer(): Promise<string | null> {
  const id = (await cookies()).get(COOKIE)?.value;
  return id && UUID.test(id) ? id : null;
}

/** Only allowed in route handlers, which can set cookies. */
export async function getOrCreatePlayer(): Promise<string> {
  const id = (await getPlayer()) ?? randomUUID();
  (await cookies()).set(COOKIE, id, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 400 * 24 * 60 * 60, secure: Boolean(process.env.VERCEL),
  });
  return id;
}
