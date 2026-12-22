import "server-only";

/** Practice mode is only for your own computer. It is off on Vercel and whenever a real database is set. */
export const isPractice = () =>
  process.env.GUMPLE_PRACTICE === "1" && !process.env.VERCEL && !process.env.POSTGRES_URL && !process.env.DATABASE_URL;
