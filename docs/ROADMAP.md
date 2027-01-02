# From this file to a real app

Suggested route, chosen because it keeps the design exactly as it is. Confirm it with Mike before starting.

1. **Set up.** Done. Split `web/index.html` into files with a light build (Vite). Check it against `screenshots/` and move on only when it matches.
2. **Real backend.** Done. The database is live on Mike's Supabase project, and the built app was played on it by four people: joining, live updates, pictures, a trial, chat, banning and deleting. The rules are in `supabase/` and tested as an outsider, a member, a banned member and the person running the challenge.
3. **No account needed.** Guests are signed in the first time they make or look up a challenge (done). The sign-in screens are built and their rules are live, and nothing is lost when a guest signs in (done). Google is set up and Mike has signed in with it on the live site (done). Left to do: email waits for a web address and an email-sending service (step 4), Apple for the developer account (step 5). None shows in the app until it is listed in `VITE_SIGN_IN`. A guest who never does this loses access if they clear their browser, so keep the prompt after creating and joining. Protect guest sign-in from bots with Cloudflare Turnstile in step 4, before the app is public.
4. **Public website.** Online at https://snoogiest.github.io/get-it-together/ on GitHub's free hosting, for a trial with Mike's friends, with changes along the way; the phone app and stores wait until he is happy with it. Before opening it to everyone: its own web address, email sign-in, and protection from bots.
   Notifications work on the website (done): Android and computers from the browser, iPhones once the site is on the home screen. Still to confirm on real phones.
5. **Phone app.** Wrap the same app with Capacitor for iOS and Android. Connect the same notifications to Apple's and Google's app services, and add the camera for proof photos, invite links that open the app, safe areas and offline messages. An app that is only a website in a wrapper risks rejection by Apple, so these come before submitting.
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
