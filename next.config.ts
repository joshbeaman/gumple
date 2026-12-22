import type { NextConfig } from "next";

const config: NextConfig = {
  // The local test database. It is a dev dependency and never runs on Vercel.
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root: import.meta.dirname },
};
export default config;
