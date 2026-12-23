# The fresh character sheet (`/fresh/`)

16 Dec 2026: Mo asked for the rest of the archetypes on the new system, and for the sheet to be reworked from the ground up: a proper tab structure instead of one long scroll, and Body, Mind and Soul showing the permissions under each skill so you can read them at a glance. Not merged until Mo says yes.

## The 16 Dec sheet

- Six tabs, stuck under the band on every screen, each with a drawing over its name so it's easy to find again: Sheet, Archetype (named for yours once you've picked), Gear, Roll, Build and Rules (`#sheet`, `#arch`, `#gear`, `#roll`, `#build`, `#rules`). All six fit across a 320px phone.
- The band shows who it is, the character picker, and the numbers that move in play (each pool now and most, conditions carried, actions left), so you see them on every tab.
- Sheet: This round (actions, conditions and what they do), then Body, Mind and Soul as three cards, each in its own colour: the pool on top, then the three skills, each with its permissions listed one to a line under it (a form's marked "from your form"), or "No permissions. Anyone can try it." Tap a skill to roll it.
- Archetype: no archetype yet shows all fifteen as cards to pick from. Once picked, its track, How it works, and Set up (a Shifter's forms, a Tinker's Rig), with Change archetype folded away under them.
- Gear: items, secrets and hidden wants, notes.
- Build: Before you play (the checks, which nothing showed before), who they are, permissions under the nine skills in the same three coloured cards, then the character bar (new, delete, files, paste).
- Rules: one part at a time, picked from a list (buttons on a phone). The archetypes part has all fifteen.

## The seven new archetypes (16 Dec, Claude's designs on Mo's 2 Dec rules, all Mo's to change)

Mo's 2 Dec list needed a healer, a maker, a leader and intrigue, with spellcasters held until magic in Abnu is settled. Each has a track only its player needs, outputs only core things (shifts, tie die sizes, pool points, conditions, extra actions, potential), and costs 1 pool point where it costs anything.

- Mender (healer): a Well of 5, on 1 at the start of each scene, +1 whenever you or a friend pays for a hit or takes a condition. Pour, an action: 1 gives 2 points back in one pool, 2 a shift of 1 on a friend's next defence, 3 clears a condition, 5 stands a friend taken out this scene back up, carrying 3.
- Tinker (maker): one Rig, named with what it does. Using it on an action adds 1 Heat (most 3) and gives a shift of the Heat, then a d6: at or under the Heat it blows (+1 shift, the Rig's wrecked, you're Exposed). 1 Focus skips the roll. Venting to 0 is an action, rebuilding is an action and 1 Focus, a new scene cools and patches it.
- Marshal (leader): Call the play on a target, an action. Every crew action on it this round gets a shift of 1, and the third different person to act gets an extra action straight away (the second, with two of you). 1 Confidence moves the call.
- Whisper (intrigue): plant up to 3 rumours, an action each. Each starts at 1 and grows 1 each round and each scene, to 3. 1 Confidence grows one now. Cash one for a shift of its size, or break one at 3: a person takes Shaken or Afraid, or a group loses its potential for the round.
- Hunter: up to 2 traps, each with a written trigger, ready from the next round. Springing one is a free action with a shift of 2. 1 Focus rewrites a trigger once you've seen the telegraph. A new scene clears them.
- Bard: names a friend as their hero each round (1 Confidence to change it mid-round). When the hero wins a clash, +1 Verse, three held across scenes. 1 Verse steps a friend's tie die up two sizes or clears Afraid or Shaken, and all three is the Ballad, an extra action for the hero with a shift of 1.
- Scholar: Study a thing, an action, a page a study up to 3, three studies kept across scenes. Spend a page for a shift of 1 for anyone acting on it, or all 3 for its weak point, Exposed till the end of the scene.
- Not built: the spellcasters (Elementalist, Illusionist, Teleporter) until magic in Abnu is settled, and the Mimic.
- In the live book, "Warden" now means the threats a summon guards against (main, 5b2fc3e). The fresh Warden archetype has the same name. Mo's call.

## The 15 Dec sheet (replaced on 16 Dec)

- Sheet: your characters (a picker, New, Delete that asks first and can be undone, Save to file, Load from file, paste or copy as text), who they are (name, player, a line, the archetype), three big pool cards with meters, This round (3 action dots, an extra one, New round, End scene, the five conditions as chips), the skills in Body, Mind and Soul with permissions written inline, the archetype's own track, items, secrets and hidden wants, and notes. Each "i" opens a short tip in Mo's sheet's words.
- Roll: a clash (attacking or defending, your skill and level, helpers, what fits steps your tie die up, their level, steps and Exposed, then Compare; a losing defender pays the cost or takes a condition), group level, and any die.
- Rules: the sheet's rules text, folded into sections, with Trial marks on what isn't settled.
- Saved files are `{game:"ZiDara",kind:"character",version:1,character}`, the same as Mo's sheet, and `R.unpack()` reads one saved off his claude.ai sheet too.
- Old `#b=<id>` and `#p=<id>` links open that character's sheet.
- Calls made: the site's look (since 16 Dec 2026 the Field guide, which is close to the design's own indigo, Bitter and ember); all eight archetypes kept, since the design had fewer; the Summoner's minions stay the site's buy list; actions a round are a trial number (`ACTIONS`).
- Not matched: the design's Crew tab (a live shared table), since `/fresh/` has no accounts.

## Before 15 Dec

Mo's ask, 2 Dec 2026: a character sheet builder on the fresh direction, living beside the current one, which stays as it is. The fresh direction is his 29 Nov to 1 Dec chats, written up in the doc "Zi'Dara: fresh direction (one page)". None of it is in the book yet, so `/fresh/` is kept out of search and the chapters, the Learn deck and the change log don't mention it.

## What's where

- `src/fresh/rules.js`: the rules a character needs, pure. Every number Mo might change is a constant at the top.
- `src/fresh/fresh.js`: the page, the one sheet with its six tabs.
- `src/styles/fresh.css`, `src/pages/fresh.astro`.
- Characters are kept on the phone as `zi-fresh`, a list at `v: 1` with `cur`, the one open. The page only reads `zi-characters`, for the names to bring over, and never writes it. There's no account sync yet.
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

## Bringing a character over (16 Dec, Mo's ask)

Mo asked for a clean way to convert a character on the current rules to the new sheet.

- Characters page, any sheet: Bring to the new sheet, under Print. It packs what's on the sheet as it stands now (`bringOf` in `src/fresh/bring.js`) into `zi-fresh-bring` and opens `/fresh/#bring`. `/characters/?bring=<id>` does the same from a link, and the fresh page's Build tab and its empty Sheet list those characters to tap.
- `/fresh/#bring` shows them on the new sheet before anything's made: every permission under the skill it fits best, each with a Move list, the pools adding up, the archetype, the items and what goes into the notes. Bring them over makes a new fresh character. Not now throws the copy away. The old character is never touched.
- How each permission is placed (`guessSkill`): its old Root picks the group (Body, Mind, Soul), words in it pick the skill, and the emptiest skill wins a tie. It keeps every skill at 3 or under while there's room, then up to 5. A permission over 60 letters is cut at a word, and the whole one goes in the notes.
- Archetypes (`ARCH_MAP`, Claude's call, Mo's to change): Bard, Gambler, Hunter, Shifter and Summoner keep their names. Guardian is a Warden, Healer a Mender, Leader a Marshal, Maker a Tinker, Oracle a Seer, Shadow a Shade, Warrior a Blade and Face a Broker. Bloodsworn's closest is the Blade. Elementalist, Illusionist and Teleporter have nothing yet, so the player picks.
- Into the notes, ahead of their own so nothing that exists only there is cut: permissions with no room or cut short, in full, items past 12 or cut short, then Titles, archetypes with their abilities, attuned things and awakenings, the Aspiration, threads, trouble and Scars. Over 2000 letters the end of their own notes is cut, and the review screen says so. Items carry over by name with the keepsake, tiers dropped. Play state starts fresh.
- A character from before the Roots change has no sheet to read: the fresh page leaves them off its list, and the Characters page says to rebuild them on Roots first.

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

Accounts and campaigns (so no Crew tab), printing, a second archetype, the spellcasters, progression between sessions, enemies and potential, telegraphs.

Live 16 Dec (9ba58a9). The button's handler is ACT.bringover, not bring: ACT already had a bring(el) for bringing a Root in on a roll, and the later key silently won. tests/check-fresh.mjs now fails on any duplicate ACT key.
