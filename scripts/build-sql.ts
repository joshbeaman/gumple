// Combines the tables and the questions into supabase/setup.sql.
import { readFileSync, writeFileSync } from "node:fs";
import { questions } from "../data/questions.ts";

const q = (v: string | number) => (typeof v === "number" ? String(v) : `'${v.replaceAll("'", "''")}'`);
const rows = questions.map((x) =>
  `(${[x.id, x.category, x.question, x.clarification, x.answer, x.currency, x.period, x.difficulty, x.explanation, x.source, x.url, "approved"].map(q).join(", ")})`);
const root = new URL("..", import.meta.url);
writeFileSync(new URL("supabase/setup.sql", root), `${readFileSync(new URL("supabase/schema.sql", root), "utf8")}
-- Questions, built from data/questions.ts. Existing questions are left as they are.
insert into questions (id, category, question, clarification, answer, currency, period, difficulty, explanation, source, source_url, status) values
${rows.join(",\n")}
on conflict (id) do nothing;
`);
console.log(`supabase/setup.sql written with ${rows.length} questions`);
