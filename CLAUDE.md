# Get It Together

A group challenge app for goals and New Year's resolutions. Owner: Mike Inspire. He designs the look and decides how it behaves; explain technical choices to him in plain language.

`app/` is the app being built: the same app split into files, built with Vite. Work here.

`web/index.html` is the original: one file, plain JavaScript, no build step. **It is the reference for look, wording and behaviour.** Keep all three the same unless Mike asks for a change, and don't edit it.

## Run it
`npm install` once, then `npm run dev` and open http://localhost:3000 (Node 20.19 or later, or 22.12 or later).
- `npm run build` writes the finished site to `dist/`. `npm run preview` serves that.
- `npm run check` plays the same scenes in the original and the built app at five sizes and compares pictures, HTML and styles. Takes about a minute. Needs Playwright with Chromium on the computer. Scenes Mike asked to change are listed in `CHANGED` there and are not compared. Add to it only for changes he asked for.
- `node dev/serve.mjs` runs the original.
- `?u=ana`, `?u=leo` and so on open the app as another person. Tabs in the same browser share data live.
- Local data is kept in `dev/.data/`. Delete that folder and restart to start over.
- The app talks to Supabase when `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the public key, never the secret one) are set for the build, in a `.env` file or by the host. Without them it uses the local copy, so a site built for the public needs both. `VITE_APP_URL` sets the address used in invite links.
- `VITE_SIGN_IN` lists the ways to sign in to show, such as `google` or `apple,google,email`. Add one only after it is switched on in Supabase. Without it, people stay guests and no sign-in buttons show.
- `VITE_PUSH=on` shows everything about notifications. The database and the push function must be live first. On your own computer it is always shown but nothing is sent; `?push=off` hides it.
- On your own computer signing in is pretend: Apple and Google ask which email to use, and the emailed code is always 123456. `?ways=google` shows only some ways, `?ways=none` shows none.
- **Everything pushed to `main` goes live** at https://snoogiest.github.io/get-it-together/ through `.github/workflows/website.yml`, once its tests pass. Friends are using it, so run the checks first, and put new database files live before pushing code that needs them. The site's settings are in that file and in GitHub's repository variables.

## Where things are in `app/`
- `index.html`: the fixed page and the tribal artwork. Its small inline script stops a flash or jump before the code arrives; keep it.
- `src/main.js` starts the app. `src/state.js` holds everything the app knows. `src/data.js` is the only link to storage, through `src/backend/supabase.js` or `local.js`.
- `src/rules.js`: positions, trials, schedules, activity. No HTML.
- `src/render.js` draws; `src/views/` has one file per screen; `src/forms/` has the create form and pop-ups (`signin.js` has the sign-in ones); `src/clicks.js` handles every button.
- `src/push.js`: whether notifications are on for this device. `src/forms/notify.js`: their pop-ups, settings and muting. `public/sw.js` shows them while the app is closed, and keeps no copies of the app.
- `src/styles/`: loaded in the order listed in `index.css`, which matters. Colours, font and sizes are at the top of `base.css`. `changes.css` comes last: changes to the look that Mike asked for since the original. The check gives the original the same file, so put such changes there. `looks.css` has the accents and backgrounds people can choose, and is shared with the original in the same way.
- `public/` has the browser tab and home screen icons: Mike's white wolf on black. Large versions are in `assets/app-icon/`: square, circle, and `icon-app-store` for the phone app (full square with room around the wolf, because the stores cut the shape themselves).
- `src/assets/` has the wolves as the app uses them, which differ slightly from the originals in `assets/`.
- `dev/local-services.mjs`: runs the real database rules for `npm run dev`, `preview` and `check`. Never in the built site.

## The database in `supabase/`
- `migrations/`: tables, who can read what, and one function for each change. The app never writes to a table directly.
- `npm run test:db` tests every rule as outsider, member, late joiner, banned member and the person running the challenge, on a throwaway copy. Add a test with every new rule.
- Notifications: triggers fill `private.outbox`, and `functions/push` sends what is ready. A job each minute adds reminders and retries. Triggers must never stop the change that set them off. The push function is put live by hand with "verify JWT" off; it checks a key from `private.push_setup`, which also holds the signing key it made for itself. Never change that signing key: every phone would have to turn notifications on again.
- `local.mjs` runs the migrations on your own computer.
- The files there now are live on Mike's Supabase project "Get It Together". Never edit a live one: add a new file, and name it after the version Supabase gives it.
- `live-test.sql` tests the main rules on the real server and undoes itself.

## Goal
Turn this into a real iPhone and Android app, plus a public website, that anyone can use without a Claude account.

The app was built as a Claude artifact. `app/` no longer depends on Claude; the original does.

Plan and open decisions: `docs/ROADMAP.md`. Every rule: `docs/FEATURES.md`. Read both before changing behaviour.

## Design rules
- Black is `#231f20` and white is `#f1f2f2`, everywhere. Light and dark swap them.
- The accent is always a gradient, never one flat colour, and never on the logo or the title lettering. Wine, `linear-gradient(45deg,#5f1035,#801741 50%,#a81f4f)`, is the default; people can pick others in Settings. White text must be readable on all of it (4.5:1).
- Backgrounds are ready-made designs only, no custom photos. Mike is drawing more. To add an accent or a background: a name in `src/look.js` and its styles in `styles/looks.css`. The database needs no change. Backgrounds lie on `#world`, behind everything, and boxes must still stand out from them.
- In dark mode the gradient is used for fills and lines, not for text, because its dark end can't be read.
- Red and green mean Object and Allow (and removed or joined in Activity). Always pair them with a word or icon.
- Boxes have sharp corners. Only people's pictures, position badges and the two round buttons at the top are round.
- On phones (under 800 px) content starts near the top and the tribal artwork is about twice as large; on desktop content is centred. The opening logo is centred on both.
- Font: Unbounded (open licence, in `assets/`). Mike tried Panchang and found it harder to read.
- One canvas: the start screen is at the top left, home is below it, and a challenge is to the right of home. Only `#world` moves. The tribal artwork is fixed to the canvas and must never jump or drift. It stays at 13% strength.
- Text sits on solid panels, never straight on the artwork when it can be avoided.
- The logo is three wolves on one baseline with fixed gaps. The running animation passes places along: 1 2 3, 2 3 1, 3 1 2. The opening is 2 laps in 2 seconds, then the title, then "Scroll down".
- Respect `prefers-reduced-motion`. Test at 360, 390 and 1440 px wide, in light and dark.

## Working rules
- Commit before each large change, and keep `web/index.html` as the untouched reference.
- People's text is untrusted: keep escaping it (`esc()`).
- The server enforces the rules. The browser only repeats some to explain them; never rely on that.
- Never put keys in the repository.
