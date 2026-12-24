# Zi'Dara: notes for Claude

This repo is the master copy of the rules for **Zi'Dara**, Mo's tabletop roleplaying game, and its website, zidara.world. It's private. Mo runs Dice Goblin in Auckland and playtests every week.

On 24 Dec 2026 the game moved to a new core and the whole site moved with it. On 25 Dec it lost its Power number, foes started rolling, and the sheet was redesigned. The rules, sheet, builder, GM tools and tests from before are the branch `archive/old-rules-2026-12-24`, and the plans behind them are in `notes/old/` (`CLAUDE-before-24-dec.md` explains the old code). Nothing in there is current.

## Where things are

- `content/rules/*.md`: the rules, a chapter a file. Front matter has `title`, `id`, `slug` (the address, so keep it), `order`, `partNumber` and `updated`. `_parts.yaml` describes the parts.
- `src/sheet/powers.js`: every power's unlocks and menu, everyone's menu and what Aura buys, in Mo's words. The chapters pull them in (`{{menu summoner}}`, `{{unlocks summoner}}`, `{{powers}}`, `{{limits}}`, `{{universal}}`, `{{aura}}`) and the sheet reads the same lines, so change them there and nowhere else. `src/sheet/weapons.js` is the same for what steps buy with each weapon (`{{weapon sword}}`), and `src/sheet/gear.js` for everything else they carry, armour and shields included (`{{gear light}}`, a group at a time; `stops` is what steps buy when a blow's been stopped).
- `content/changes.md`: the change log, newest first. `changes-before.md` is the old rules' own.
- `content/learn.md`: the Learn deck, 22 cards, each naming the section it teaches.
- `content/worlds/retired.yaml`: the notices for the whole worlds that came off on 14 Nov, for campaigns that brought one in.
- `notes/to-confirm.md`: every call Claude made where the rules were open, for Mo. `notes/abnu-canon.md`: his setting. `notes/sign-in-setup.md`: accounts. `notes/worlds-plan.md`: what he wanted from worlds and maps. `notes/website-brief.md`: what he wants from the site.
- `tools/voice_check.py` checks the voice, and `tools/build_book.py OUT.html` makes one page of the whole book to read.

## The rules

- **Mo decides them.** His newest message wins, then the rules document ("Zi'Dara core rules", a Claude Doc). When it leaves a gap the site has to fill, make the smallest call, mark it **On trial** in the chapter (`:::trial`), list it in chapter 18 and add it to `notes/to-confirm.md`. When he's left something open, don't invent an answer.
- **Changing one:** the chapter where it lives, `powers.js` if it's a power's, the quick reference (17), the worked scenes (16), the Learn deck, the sheet (`src/sheet/rules.js`, `roll.js`, `tips.js`), `tests/check-rules.mjs` first, then an entry on top of `content/changes.md` with links to the sections. Those links are what mark a section New.
- **Any change to what a sheet holds** has to read every character already saved. `normal()` in `rules.js` tidies whatever it's given and never throws, so add a field there with a default, and never rename one without reading the old name.

## The voice

Write as Mo, teaching at the table with dice in hand. Use the `zi-voice` skill. Contractions, plain sentences, NZ spelling, a quick example with real numbers after a rule. No em dashes, semicolons or exclamation marks in prose, no slogans, no designer's notes, and don't name other games. Digits for dice and steps. The crew: Vesk (she, the thief), Dorrie (she), Bram (he, the fighter), Isolde (she), Wren (she), Ash.

Each page has one job (the `diataxis-pages` skill): learn, do, look up or understand. Explanations on the app are question bubbles, and anything long is folded shut.

## The site

Astro 7, static, on Cloudflare Workers in Mo's account. The Worker's called `zi`, and a push to `main` builds and deploys it (`npm run build`, then `npm run deploy`, which runs new migrations on the live database, then `scripts/check-backup.mjs`, which stops the deploy if either copy of everyone's characters is missing anyone, before the Worker goes out). A second Worker called `zidara` sometimes fails its own check on GitHub and doesn't serve the site.

- `scripts/build-content.mjs` turns `content/` into `src/generated/book.json`, and stops on a broken link, box or card. `scripts/build-sw.mjs` lists what the service worker (`scripts/sw.js`) keeps on phones. `public/_redirects` sends old addresses to new ones.
- **The character sheet** is `/characters/` and `src/sheet/`. It leads with who they are and what they can do, and the sums come after. `app.js` has the screens, saving, Undo and the list. `sheet.js` draws the tabs (**Play**, **Skills**, **Powers**, **People**, **Gear**, **Story**, and **You**, which their picture opens), making a character, and every card that opens. A phone shows one tab at a time. From 1000px across they're all panels on one screen that can be moved and switched off (`panels.js`, kept in `zi-panels` on that browser). `roll.js` is doing something and something coming at you: a line of theirs, how hard it is, what they put on it, the die, and how it landed. `words.js` turns that into a line of their story, told as it happens ("I hold the line"), and only ever says what the player tapped or typed. `rules.js` is the rules, pure. `plugs.js` is where a power plugs in: its line in the bar at the bottom, what goes on a roll before it's thrown and what it can do after. `weapons.js` is what a step buys with each kind of weapon, and `gear.js` what everything else they carry does. An item's `w` is the key of either one, `none`, or `blank` for one they haven't said yet, and without a `w` it goes by its name. `pics.js` cuts a picture down on the phone before it's saved (kept in `ch.pics`, 110,000 characters for all of a character's together, because the server turns away a character over 200,000). The rest are `powers.js`, `crew.js` (the six ready-made), `gm.js` (a GM's look at one), `print.js`, `tips.js` (the bubbles), `move.js` (old characters, below) and `place.js` (which skill an old permission goes under).
- **A new power on the sheet** needs its menu, unlocks and Aura in `powers.js`, and that's enough for it to show and be used. If it keeps something of its own (a pile, a track), add it to `normalPlay()` in `rules.js`, draw it in `TRACK` in `sheet.js`, and give it an entry in `plugs.js`.
- **Their name on the sheet is their three pools**, a third each, emptying from the top. The numbers are in the bar at the bottom of every screen, so nothing's only said in colour.
- **The core since 25 Dec** (`core: 2` on `z`): no Power number. A skill's level is the permissions and abilities under it, from 0, and the crew's ceiling holds it at 5, 7, 9, then 10 (`falls`, the mountains they've brought down). A level's 3 on the d20 of whoever's ahead, and the sheet only ever shows the level. Something that can't fight back is a set number. A pool's 3 and the permissions in its group. `normal()` brings a save from the 24 Dec rules across.
- **Links from before** (`&t=bonds`, `&t=build`, `&t=so-far`) still work (`WAS` in `sheet.js`).
- **What's saved:** characters are in localStorage `zi-characters`, and in the account once there's one (`src/companion/sync.js` sends each whole, with a version). The new sheet is `ch.z`. A character from before 24 Dec has `build` and `state` and no `z`: `move.js` works its sheet out each time it's opened, and `z` is only saved when the player changes something. `build` and `state` are never changed or deleted, and when two phones' copies meet, a `z` is kept over a copy that hasn't got one. December's phone-only sheets (`zi-fresh`) are brought in once each. `tests/fixtures/old-characters.json` has one of every shape, and `check-move.mjs` checks nothing's lost.
- **Backups:** `migrations/0006_before_new_rules.sql` (24 Dec) and `0007_before_levels.sql` (25 Dec, taken again by 0008) and `0009_before_gear.sql` (later on 25 Dec) each copied every character and world as they were at the switch, and say how to put one back. A page from before 25 Dec that's still open saves only what it knew about, so `putCharacter` in `src/worker/index.js` puts back what it couldn't see (`keepCore` in `rules.js`).
- **Accounts and campaigns:** `src/worker/` answers `/api/` only. `auth.js` is Better Auth on D1 (Google, and Discord once it's switched on). Every campaign request checks who's asking on the server: the GM gets each player's character whole, a player gets names, anyone else gets a 404. `src/companion/campaigns.js` is the campaign's pages and joining. The old party sheet is read only (`party.js`).
- **The live round:** foes, telegraphs and answers. `src/table/round.js` is what can change and who sees what, the same code on the phone and in the Durable Object (`src/worker/table.js`). `src/table/live.js` draws it. A foe's hits only ever go to the GM. The table screen (`/table/#code`, `src/companion/table-screen.js`) never signs in and gets characters' names and nothing else about anyone.
- **The world:** a GM's factions, places, people and maps, in `src/companion/` (`board.js` and `world*.js` for factions, `pages.js` and `places.js`, `maps*.js`, `fog.js`), stored in `world` with pictures in R2 (`zi-maps`). They're notes now: no dice, no faction turn. Old boards still have dice fields saved in them, which stay and aren't shown.
- **Looks:** `site.css`, `sheet.css`, `companion.css` (campaigns and the world), `kit.css` (tokens and seals), both themes, phone first.

## Before anything goes to main

`npm run build`, then `npm test` (`PW_CHROMIUM=<path>` if Playwright can't download Chromium). They can run side by side, since each has its own port: `check-rules` (the maths), `check-move` (old characters), `check-site` (every page at five sizes in both themes, old addresses, links, search, no signal), `check-play` (a character made and each power played through) and `check-campaigns` (accounts, the backup, a live round, the world, who sees what, deleting). A bug gets a failing check first. A fresh reviewer reads the change before it goes live.

## Helpers

Mo's usage pays for all of it. The helpers in `.claude/agents/` run on Haiku for legwork: finding things, running checks, mechanical edits. The rules, every word people read, design and judgement stay with the lead.
