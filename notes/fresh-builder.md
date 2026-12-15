# The fresh character sheet (`/fresh/`)

15 Dec 2026: Mo asked for the site to use the character sheet he designed (his claude.ai artifact "Zi'Dara Character Sheet", 8 Dec) and to make it live. `/fresh/` is now that sheet: one page you build and play from, with Sheet, Roll and Rules tabs. The list, builder and play views below are gone; what they did lives on the one sheet.

## The 15 Dec sheet

- Sheet: your characters (a picker, New, Delete that asks first and can be undone, Save to file, Load from file, paste or copy as text), who they are (name, player, a line, the archetype), three big pool cards with meters, This round (3 action dots, an extra one, New round, End scene, the five conditions as chips), the skills in Body, Mind and Soul with permissions written inline, the archetype's own track, items, secrets and hidden wants, and notes. Each "i" opens a short tip in Mo's sheet's words.
- Roll: a clash (attacking or defending, your skill and level, helpers, what fits steps your tie die up, their level, steps and Exposed, then Compare; a losing defender pays the cost or takes a condition), group level, and any die.
- Rules: the sheet's rules text, folded into sections, with Trial marks on what isn't settled.
- Saved files are `{game:"ZiDara",kind:"character",version:1,character}`, the same as Mo's sheet, and `R.unpack()` reads one saved off his claude.ai sheet too.
- Old `#b=<id>` and `#p=<id>` links open that character's sheet.
- Calls made: the site's Sigil look (Cinzel, Alegreya Sans, plum and gold) rather than the design's indigo and Bitter, with its ember kept for accents; all eight archetypes kept, since the design had fewer; the Summoner's minions stay the site's buy list; actions a round are a trial number (`ACTIONS`).
- Not matched: the design's Crew tab (a live shared table), since `/fresh/` has no accounts.

## Before 15 Dec

Mo's ask, 2 Dec 2026: a character sheet builder on the fresh direction, living beside the current one, which stays as it is. The fresh direction is his 29 Nov to 1 Dec chats, written up in the doc "Zi'Dara: fresh direction (one page)". None of it is in the book yet, so `/fresh/` is kept out of search and the chapters, the Learn deck and the change log don't mention it.

## What's where

- `src/fresh/rules.js`: the rules a character needs, pure. Every number Mo might change is a constant at the top.
- `src/fresh/fresh.js`: the page, the one sheet with its Sheet, Roll and Rules tabs (`#sheet`, `#roll`, `#rules`).
- `src/styles/fresh.css`, `src/pages/fresh.astro`.
- Characters are kept on the phone as `zi-fresh`, a list at `v: 1` with `cur`, the one open. Nothing reads or writes `zi-characters`, and there's no account sync yet.
- The Characters page links to it from its intro (the static page and `app.js`).
- `tests/check-fresh.mjs` checks the rules with no browser, and `tests/check-fresh-ui.mjs` plays it on a phone after a build. `/fresh/` is in `tests/check-site.mjs`'s pages too.

## What it does

- Build: a name and a line, permissions written under the nine skills (each skill 1 plus its permissions, with ideas to tap), the three pools adding up as you go, one of three archetypes, items, and checks that warn and never block.
- Play: skills and permissions, each pool spent and got back, New scene (pools fill, conditions stay), what a hit costs (theirs less yours), the tie die (a d4, up a size for each permission or item that fits, rolled on the phone), the five conditions with the fourth taking you out, the archetype's own track, and notes.
- Blade: momentum 0 to 5, +1 for engaging, spend 1, 2 or 3. Seer: three tokens and their three uses. Summoner: spend from a pool, roll that many d6 into summoning points, buy Fodder at 2 or a minion of your own with its cost, and use them one at a time.

## The second five (2 Dec, Mo's calls)

- Gambler: 5d6 at the start of the round, 1 point a reroll and two rerolls at most, read as a poker hand (`handOf()`). A set of 4s to 6s is high. The table of what each hand gives is Claude's and Mo said he loves it.
- Warden: the Wall is the three Body skills added up (Mo's change from Fight plus Endure), full every round, 1 off for each hit it stops, 2 back for bracing.
- Shade: a strike from hidden is a shift of 2, or pay 2 for a shift of 4 (Mo's, in place of Marks).
- Shifter: up to 3 forms of up to 4 permissions each, written on the build screen. Shifting gives the first, each point paid adds the next, and one permission lost stands in for 1 point of a hit (Mo's: a dragon's 7 is seven permissions). A form's permissions raise the skill and never the pool.
- Broker: Debts and secrets. A secret's +1 against its person, burned for +3, five held. A Debt's cashed for a secret or to back an action.
- Bloodsworn was proposed and Mo cut it.

## Calls made to build it, all Mo's to change

- "Max 3 on each" is read as level 3, so two permissions a skill on a new character. The builder warns past it and allows up to 5.
- A new character has 8 permissions (`START_PERMS`).
- The Mind pool is called Focus.
- One resource cost is 1 point.
- New scene sets momentum to 0, gives every Seer token back, fills the Wall, ends hiding and a form, and clears the Gambler's hand. When each really comes back isn't settled.
- Which pool a Shifter's next permission costs: the pool of that permission's skill. A Gambler's reroll and a Shade's 2 come from any pool the player picks.
- A form can take a skill past 5.
- Exposed still reads "you lose every tie", and the tie card says so.
- The Summoner's other minions have no prices yet, so the player types a name and a cost. The third kind has no name.
- The 36 permission ideas in `IDEAS` are Claude's draft. Mo hasn't read them.
- No magic permissions in the ideas, since how magic works in Abnu is open.

## Not built

Accounts and campaigns (so no Crew tab), printing, a second archetype, progression between sessions, enemies and potential, telegraphs.
