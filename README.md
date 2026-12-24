# GUMPLE

Seven money questions a day, the same for everyone. Built with Next.js and a Supabase database, for hosting on Vercel.

## The live site

https://gumple.vercel.app, in the Vercel project `gumple`. Its Supabase database, `gumple-db`, was added through Vercel and is on the free plan. To open it, go to the project in Vercel, then **Storage**.

**Publish a change:** push to the `main` branch on GitHub. Vercel builds it and puts it live, usually within a couple of minutes. If the build fails, the live site stays as it was. To undo a bad change, open the project in Vercel, go to **Deployments** and roll back to an earlier one.

Questions live in the database, so pushing to GitHub does not change them.

**Add new questions** from `data/questions.ts` to the live database:

```bash
export PATH=~/Projects/.tools/node/bin:$PATH && cd ~/builds/gumple && npm run db:sql && npx vercel env run -e production -- node scripts/db-setup.ts
```

**Use your own domain:** add it in Vercel under **Settings > Domains**. Then add an environment variable `NEXT_PUBLIC_SITE_URL` (for example `https://gumple.com`) and publish again, so shared scores link to it.

## Practice version

Double-click `Practice.command` in Finder to play on your computer as many times as you like. **New game** picks seven new questions at random. It uses its own throwaway database, so nothing reaches the live site. Close the Terminal window it opens to stop it.

## Run it on your computer

```bash
export PATH=~/Projects/.tools/node/bin:$PATH && cd ~/builds/gumple && npm run dev
```

Open http://localhost:3000. It uses a small test database in the `.data` folder. To start over, stop the site and delete that folder. To play again the same day, use a private browser window.

`npm test` checks scoring, currency conversion, the timer, answer locking, ranking and scheduling.

## Questions

There are 74, at least 10 per category, which is **10 days without a repeat**. After that, the site reuses the ones shown longest ago. Add more before then.

- **Add or edit:** use the `questions` table in Supabase's **Table Editor**. A new question is a `draft` until you set `status` to `approved`. Give the answer in any currency; players see it converted to theirs.
- **Retire a question:** set its `status` to `draft`. Do not delete it, because past results point to it. Ids in the `retired` list in `data/questions.ts` are set to `draft` each time `supabase/setup.sql` runs.
- **Plan a day:** add rows to `daily_games` with the date, the position (1 to 7) and the question's id. Any position you leave empty is filled automatically the first time someone opens that day's game. That can be up to 14 hours before the date begins in UTC, because New Zealand and the Pacific islands get there first, so plan at least two days ahead. Don't change a day once people are playing it.
- **Accept a range:** fill in both `answer_min` and `answer_max`, or set `range: [15000, 40000]` in `data/questions.ts`. Any guess inside scores 100, and outside it points are lost by the distance from the nearer end. `answer` still needs a value inside the range, but players see the range. They are told beforehand that the answer is a range, but not what it is.

`data/questions.ts` is the starting set. `npm run db:sql` rebuilds `supabase/setup.sql` from it. Running that file again adds new questions but does not change existing ones.

**Some answers go out of date.** Check the ones whose `period` says "Since", "From" or "Checked", such as Netflix, Costco prices, minimum wages and Disneyland tickets.

## How it works

- `lib/game.ts`: scoring and other rules, shared with the browser. It holds no answers.
- `lib/engine.ts`: daily questions, answer locking, results and ranking. Runs only on the server.
- **Timer:** 30 seconds a question, set by `QUESTION_SECONDS` in `lib/game.ts`. The server keeps the time, so refreshing the page does not restart it. When time runs out, whatever is typed is submitted; an empty box scores 0.
- **Day:** each player gets the new game at midnight in the time zone their device is set to. `components/LocalDay.tsx` saves the device's offset from UTC in a cookie, and the server adds it to its own clock. Everyone still gets the same questions for a given date, and each date's leaderboard stays open until that day has ended everywhere, about 50 hours.
- **Currency:** players choose a country before the first question, and the choice is saved with their player record. When accounts are added, they can use that same setting. `lib/countries.ts` holds the list.
- **Exchange rates:** fetched once a day from [ExchangeRate-API](https://www.exchangerate-api.com) and kept for that whole game. If that fails, the site uses the last saved rates. The free service requires the credit link on the results page.
- Every amount shows its currency code. When you write an explanation, do the same: "$15 million USD".
- Question sources are kept in the database for fact-checking but are not shown to players.
- Old prices are converted at today's rate, not the rate of the time.
- Each answer is sent to a player only after they have locked in that question.
- Players are recognised by a cookie, with no sign-up. Someone who clears it can play again as a new player. Proper accounts would close that gap.
- Streaks are worked out from past results, so there is no separate table for them.
- To remove a rude leaderboard name, clear `name` for that row in the `players` table.
