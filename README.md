# GUMPLE

Seven money questions a day, the same for everyone. Built with Next.js and a Supabase database, for hosting on Vercel.

## The live site

https://gumple.vercel.app, in the Vercel project `gumple`. Its Supabase database, `gumple-db`, was added through Vercel and is on the free plan. To open it, go to the project in Vercel, then **Storage**.

**Publish a change:** push to the `main` branch on GitHub. Vercel builds it and puts it live, usually within a couple of minutes. If the build fails, the live site stays as it was. To undo a bad change, open the project in Vercel, go to **Deployments** and roll back to an earlier one.

Questions live in the database, so pushing to GitHub does not change them.

**Add new questions** from `data/questions.ts` to the live database:

```bash
export PATH=~/Projects/.tools/node/bin:$PATH && cd ~/Projects/gumple && npm run db:sql && npx vercel env run -e production -- node scripts/db-setup.ts
```

**Use your own domain:** add it in Vercel under **Settings > Domains**. Then add an environment variable `NEXT_PUBLIC_SITE_URL` (for example `https://gumple.com`) and publish again, so shared scores link to it.

## Practice version

Double-click `Practice.command` in Finder to play on your computer as many times as you like. **New game** picks seven new questions at random. It uses its own throwaway database, so nothing reaches the live site. Close the Terminal window it opens to stop it.

## Run it on your computer

```bash
export PATH=~/Projects/.tools/node/bin:$PATH && cd ~/Projects/gumple && npm run dev
```

Open http://localhost:3000. It uses a small test database in the `.data` folder. To start over, stop the site and delete that folder. To play again the same day, use a private browser window.

`npm test` checks scoring, currency conversion, the timer, answer locking, ranking and scheduling.

## Questions

There are 56, eight per category, which is **eight days without a repeat**. After that, the site reuses the ones shown longest ago. Add more before then.

- **Add or edit:** use the `questions` table in Supabase's **Table Editor**. A new question is a `draft` until you set `status` to `approved`. Give the answer in any currency; players see it converted to theirs.
- **Plan a day:** add rows to `daily_games` with the date, the position (1 to 7) and the question's id. Any position you leave empty is filled automatically when that day starts (midnight UTC). Don't change a day once people are playing it.
- **Accept a range:** fill in `answer_min` and `answer_max`. Any guess inside scores 100.

`data/questions.ts` is the starting set. `npm run db:sql` rebuilds `supabase/setup.sql` from it. Running that file again adds new questions but does not change existing ones.

**Some answers go out of date.** Check the ones whose `period` says "Since", "From" or "Checked", such as minimum wages, the UK TV licence and the Taj Mahal ticket.

## How it works

- `lib/game.ts`: scoring and other rules, shared with the browser. It holds no answers.
- `lib/engine.ts`: daily questions, answer locking, results and ranking. Runs only on the server.
- **Timer:** 30 seconds a question, set by `QUESTION_SECONDS` in `lib/game.ts`. The server keeps the time, so refreshing the page does not restart it. When time runs out, whatever is typed is submitted; an empty box scores 0.
- **Currency:** players choose a country before the first question, and the choice is saved with their player record. When accounts are added, they can use that same setting. `lib/countries.ts` holds the list.
- **Exchange rates:** fetched once a day from [ExchangeRate-API](https://www.exchangerate-api.com) and kept for that whole game. If that fails, the site uses the last saved rates. The free service requires the credit link on the results page.
- Every amount shows its currency code. When you write an explanation, do the same: "$15 million USD".
- Question sources are kept in the database for fact-checking but are not shown to players.
- Old prices are converted at today's rate, not the rate of the time.
- Each answer is sent to a player only after they have locked in that question.
- Players are recognised by a cookie, with no sign-up. Someone who clears it can play again as a new player. Proper accounts would close that gap.
- Streaks are worked out from past results, so there is no separate table for them.
- To remove a rude leaderboard name, clear `name` for that row in the `players` table.
