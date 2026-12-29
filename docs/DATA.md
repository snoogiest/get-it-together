# Data

The tables, who can read them and every change are in `supabase/migrations/`, which is the full description. `app/src/data.js` loads what the signed-in person may see and turns it into the lists in `app/src/state.js`:

| List | Table | Named differently in the app |
|---|---|---|
| `S.ch` | challenges | start, end |
| `S.mem` | members | left, leftPos |
| `S.req` | requests | people waiting to be let in |
| `S.ent` | entries | |
| `S.tri` | trials | id is the entry's id |
| `S.vot` | votes | |
| `S.msg` | messages | eid is empty for group chat; name comes from members |
| `S.acc` | accounts | |
| `S.prf` | prefs | |

Times are milliseconds in the app. Dates are `YYYY-MM-DD` in the challenge's own time zone (`tz`). `mid` is a person's id, `cid` a challenge id, `eid` an entry id.
Pictures are private. They are stored under the uploader's id, and shown through links that last an hour (`S.url`).
Totals, positions, activity and trial results are never stored. They are calculated: see `board()`, `feed()`, `activity()` and `trial()`.
The original's storage is described by `dev/mock-claude.js`.

## What the server enforces
- Only members can read a challenge. Banned people can't read or rejoin.
- People write only their own entries, votes and messages. Only the person running a challenge edits it, kicks or bans.
- One vote per person per trial, no change after finalizing or closing, and only by people who were members when it opened.
- No edits to an entry once it has a trial.
- Codes are looked up on the server with rate limits, and are never listed.
- The server sets times, so nobody can backdate an update or a vote.
