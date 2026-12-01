# The fresh builder (`/fresh/`)

Mo's ask, 2 Dec 2026: a character sheet builder on the fresh direction, living beside the current one, which stays as it is. The fresh direction is his 29 Nov to 1 Dec chats, written up in the doc "Zi'Dara: fresh direction (one page)". None of it is in the book yet, so `/fresh/` is kept out of search and the chapters, the Learn deck and the change log don't mention it.

## What's where

- `src/fresh/rules.js`: the rules a character needs, pure. Every number Mo might change is a constant at the top.
- `src/fresh/fresh.js`: the page. The list, the builder (`#b=<id>`) and the play sheet (`#p=<id>`).
- `src/styles/fresh.css`, `src/pages/fresh.astro`.
- Characters are kept on the phone as `zi-fresh`, a list at `v: 1`. Nothing reads or writes `zi-characters`, and there's no account sync yet.
- The Characters page links to it from its intro (the static page and `app.js`).
- `tests/check-fresh.mjs` checks the rules with no browser, and `tests/check-fresh-ui.mjs` plays it on a phone after a build. `/fresh/` is in `tests/check-site.mjs`'s pages too.

## What it does

- Build: a name and a line, permissions written under the nine skills (each skill 1 plus its permissions, with ideas to tap), the three pools adding up as you go, one of three archetypes, items, and checks that warn and never block.
- Play: skills and permissions, each pool spent and got back, New scene (pools fill, conditions stay), what a hit costs (theirs less yours), the tie die (a d4, up a size for each permission or item that fits, rolled on the phone), the five conditions with the fourth taking you out, the archetype's own track, and notes.
- Blade: momentum 0 to 5, +1 for engaging, spend 1, 2 or 3. Seer: three tokens and their three uses. Summoner: spend from a pool, roll that many d6 into summoning points, buy Fodder at 2 or a minion of your own with its cost, and use them one at a time.

## Calls made to build it, all Mo's to change

- "Max 3 on each" is read as level 3, so two permissions a skill on a new character. The builder warns past it and allows up to 5.
- A new character has 8 permissions (`START_PERMS`).
- The Mind pool is called Focus.
- One resource cost is 1 point.
- New scene sets momentum to 0 and gives every Seer token back. When either really comes back isn't settled.
- Exposed still reads "you lose every tie", and the tie card says so.
- The Summoner's other minions have no prices yet, so the player types a name and a cost. The third kind has no name.
- The 36 permission ideas in `IDEAS` are Claude's draft. Mo hasn't read them.
- No magic permissions in the ideas, since how magic works in Abnu is open.

## Not built

Accounts and campaigns, printing, a second archetype, progression between sessions, enemies and potential, telegraphs.
