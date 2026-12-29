# From this file to a real app

Suggested route, chosen because it keeps the design exactly as it is. Confirm it with Mike before starting.

1. **Set up.** Done. Split `web/index.html` into files with a light build (Vite). Check it against `screenshots/` and move on only when it matches.
2. **Real backend.** Supabase: database, live updates, pictures, sign-in. Write the rules in `DATA.md` as row-level security and server functions, and test them as an outsider, a member, a banned member and the person running the challenge.
3. **No account needed.** Sign visitors in as guests. The existing account prompt then links an email, Google or Apple sign-in to that guest so nothing is lost. A guest who never does this loses access if they clear their browser, so keep the prompt after creating and joining. Protect guest sign-in from bots.
4. **Public website.** Host it, replace `APP_URL`, and remove the wording about Claude. Try it with friends.
5. **Phone app.** Wrap the same app with Capacitor for iOS and Android. Add notifications (update due, objection, someone passed you), camera for proof photos, invite links that open the app, safe areas and offline messages. An app that is only a website in a wrapper risks rejection by Apple, so these come before submitting.
6. **Stores.** Check current Apple and Google rules when you get here. Expect: Apple and Google developer accounts, a privacy policy, in-app account deletion, ways to report and block people (there is chat and photos), screenshots, and Google's testing period for new personal accounts.
7. **Later.** Home screen widgets for the leaderboard. These need native code.

## Decisions for Mike
- When someone deletes their account, keep their name or show "Deleted user"? Privacy law in some places gives people the right to be erased.
- Bans are easy to dodge with guest accounts. Let the creator approve people, or require an account for group challenges?
- Minimum trial length? An objection the day before an update is due gets only until midnight.

## Remove before launch
Test profiles: the `#dev` button, code marked TEST PROFILES, and the `testers` collection.
