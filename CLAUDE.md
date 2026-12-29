# Get It Together

A group challenge app for goals and New Year's resolutions. Owner: Mike Inspire. He designs the look and decides how it behaves; explain technical choices to him in plain language.

`web/index.html` is the finished, working app: one file, plain JavaScript, no build step. **It is the reference for look, wording and behaviour.** Keep all three the same unless Mike asks for a change.

## Run it
`node dev/serve.mjs`, then open http://localhost:3000 (Node 18 or later, nothing to install).
- `?u=ana`, `?u=leo` and so on open the app as another person. Tabs in the same browser share data live.
- Mike's own user (`?u=mike`, the default) also has a "Testing as" button for made-up profiles.
- To start over, clear the site's localStorage.

## Goal
Turn this into a real iPhone and Android app, plus a public website, that anyone can use without a Claude account.

The file was built as a Claude artifact. Its only ties to Claude are:
1. `claude.use('db' | 'user' | 'assets')`: storage, identity and pictures. Contract: `dev/mock-claude.js`. Data: `docs/DATA.md`.
2. `APP_URL`, used in invite links.
3. Text telling people to sign in to Claude or to be made an Editor. Search for "Claude" and "Editor".
4. `window.claude.hot`, which restores half-typed forms after an update. Drop it.

Plan and open decisions: `docs/ROADMAP.md`. Every rule: `docs/FEATURES.md`. Read both before changing behaviour.

## Design rules
- Black is `#231f20` and white is `#f1f2f2`, everywhere. Light and dark swap them.
- The accent is always the gradient `linear-gradient(45deg,#5f1035,#801741 50%,#a81f4f)`, never one flat colour, and never on the logo or the title lettering.
- In dark mode the gradient is used for fills and lines, not for text, because its dark end can't be read.
- Red and green mean Object and Allow (and removed or joined in Activity). Always pair them with a word or icon.
- Font: Unbounded (open licence, in `assets/`). Mike tried Panchang and found it harder to read.
- One canvas: the start screen is at the top left, home is below it, and a challenge is to the right of home. Only `#world` moves. The tribal artwork is fixed to the canvas and must never jump or drift. It stays at 13% strength.
- Text sits on solid panels, never straight on the artwork when it can be avoided.
- The logo is three wolves on one baseline with fixed gaps. The running animation passes places along: 1 2 3, 2 3 1, 3 1 2. The opening is 2 laps in 2 seconds, then the title, then "Scroll down".
- Respect `prefers-reduced-motion`. Test at 360, 390 and 1440 px wide, in light and dark.

## Working rules
- Commit before each large change, and keep `web/index.html` as the untouched reference.
- People's text is untrusted: keep escaping it (`esc()`).
- The browser currently enforces all the rules. In the real app the server must enforce them.
- Never put keys in the repository.
