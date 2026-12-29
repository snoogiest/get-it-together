# Data today

This is what the app uses now. The real database that replaces it is in `supabase/migrations/`.

Collection/id, then fields. Times are milliseconds. Dates are local `YYYY-MM-DD`. `mid` is a person's id, `cid` a challenge id, `eid` an entry id.

| Path | Fields |
|---|---|
| `challenges/{cid}` | title, kind (`money`, `count`, `check`), unit, start, end, goal (0 = none), rules[], milestones[{at, label}], sched {t: `any`, `week`, `month`, `days`; d}, solo, code, by, created, pic |
| `members/{cid}_{mid}` | cid, mid, name, joined; after leaving: left, leftPos, deleted, out (`kicked`, `banned` or empty) |
| `entries/{id}` | cid, mid, amount, source, note, date, photo, at |
| `trials/{eid}` | cid, by0 (first objector), at, due |
| `votes/{eid}_{mid}` | cid, eid, mid, side (`object`, `allow`), final, at |
| `messages/{id}` | cid, eid (empty = group chat), mid, name, side, text, at |
| `accounts/{mid}` | name, pic, created |
| `prefs/{mid}` | look (`light`, `dark` or empty) |
| `testers/{id}` | name, by, at. Test profiles only; do not carry over |

Pictures are stored separately and referred to by id, served at `/_blob/{id}`.
Older records may hold `updateDay` in place of `sched`, `banner`, or `prefs.bg` and `prefs.fade`. All are retired.
Totals, positions, activity and trial results are never stored. They are calculated from the records above: see `board()`, `feed()`, `activity()` and `trial()`.

## What the real server must enforce
- Only members can read a challenge. Banned people can't read or rejoin.
- People write only their own entries, votes and messages. Only the person running a challenge edits it, kicks or bans.
- One vote per person per trial, no change after finalizing or closing, and only by people who were members when it opened.
- No edits to an entry once it has a trial.
- Codes are looked up on the server with rate limits, and are never listed.
- The server sets times, so nobody can backdate an update or a vote.
