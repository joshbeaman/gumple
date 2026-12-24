// Combines the tables and the questions into supabase/setup.sql.
import { readFileSync, writeFileSync } from "node:fs";
import { questions, retired } from "../data/questions.ts";

const q = (v: string | number | null) => (v === null ? "null" : typeof v === "number" ? String(v) : `'${v.replaceAll("'", "''")}'`);
const rows = questions.map((x) =>
  `(${[x.id, x.category, x.question, x.clarification, x.answer, x.range?.[0] ?? null, x.range?.[1] ?? null, x.currency, x.period, x.difficulty, x.explanation, x.source, x.url, "approved"].map(q).join(", ")})`);
const root = new URL("..", import.meta.url);
writeFileSync(new URL("supabase/setup.sql", root), `${readFileSync(new URL("supabase/schema.sql", root), "utf8")}
-- Questions, built from data/questions.ts. Existing questions are left as they are.
insert into questions (id, category, question, clarification, answer, answer_min, answer_max, currency, period, difficulty, explanation, source, source_url, status) values
${rows.join(",\n")}
on conflict (id) do nothing;

-- Retired questions are kept as drafts, so they are never picked again.
update questions set status = 'draft' where status <> 'draft' and id in (${retired.map(q).join(", ")});
`);
console.log(`supabase/setup.sql written with ${rows.length} questions`);
