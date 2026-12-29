# From this file to a real app

Suggested route, chosen because it keeps the design exactly as it is. Confirm it with Mike before starting.

1. **Set up.** Done. Split `web/index.html` into files with a light build (Vite). Check it against `screenshots/` and move on only when it matches.
2. **Real backend.** In progress: the rules are written and tested (`supabase/`), and the app runs on them locally, with the approval screens. The database is live on Mike's Supabase project and its rules pass there. Left to do: Mike turns on anonymous sign-ins, then test the app against it (sign-in, live updates and pictures have only run on the local copy). Supabase: database, live updates, pictures, sign-in. Write the rules in `DATA.md` as row-level security and server functions, and test them as an outsider, a member, a banned member and the person running the challenge.
3. **No account needed.** Sign visitors in as guests. The existing account prompt then links an email, Google or Apple sign-in to that guest so nothing is lost. A guest who never does this loses access if they clear their browser, so keep the prompt after creating and joining. Protect guest sign-in from bots.
4. **Public website.** Host it, replace `APP_URL`, and remove the wording about Claude. Try it with friends.
5. **Phone app.** Wrap the same app with Capacitor for iOS and Android. Add notifications (update due, objection, someone passed you), camera for proof photos, invite links that open the app, safe areas and offline messages. An app that is only a website in a wrapper risks rejection by Apple, so these come before submitting.
6. **Stores.** Check current Apple and Google rules when you get here. Expect: Apple and Google developer accounts, a privacy policy, in-app account deletion, ways to report and block people (there is chat and photos), screenshots, and Google's testing period for new personal accounts.
7. **Later.** Home screen widgets for the leaderboard. These need native code.

## Decided by Mike
- **Deleted accounts:** show "Deleted user", remove the picture, keep the scores.
- **Joining:** whoever runs the challenge approves everyone who joins, including people coming back.
- **Trials:** never close in under 24 hours, unless everyone finalizes sooner.
- **Time zones:** each challenge has one, set when it is made. "Today" and deadlines follow it for everyone.

`app/` works this way. `web/index.html` keeps the old behaviour.

## To settle
- A deleted person's chat messages and entry notes stay, under "Deleted user". Should they go too?
- Photos of deleted entries and challenges stay in storage, where nobody can see them. Clear them out on the server.
- `app/src/testers.js` and `app/src/actions.js` (test profiles, and the old way of saving) are no longer used and can be deleted.
