# For Mo: calls to confirm (24 Dec 2026)

The new core went live on 24 Dec with some of it still open. Everything Mo's decided is in the chapters as a rule. Everything below is a call Claude made so the site could go up and people could play. Say "yes", "no, do this instead" or "leave it", and the chapters, the Learn deck, the sheet and the change log get updated.

The calls from before the new rules are in `notes/old/to-confirm-before-24-dec.md`.

## Proposed in the rules document, and the sheet relies on them

The chapters mark each of these **On trial**, and `/rules/on-trial-and-still-to-come/` lists them for players.

1. **Your bonus** is (Power + the skill's permissions) × 3.
2. **The rating counts on every use** of the skill, whether or not the line's about what you're doing.
3. **New characters start at Power 1.** Every moved character's Power 1 too.
4. **A plain hit takes 1 off**, and a plain failed defence costs you 1.
5. **The threat picks the pool** a hit comes off.
6. **Pushing spends the skill's own pool**: Might and Agility off Stamina, and so on.
7. **You lose what you paid** when you miss.
8. **Harder, Shift and Open up**, at 1 step each, are everyone's menu.
9. **The helper rolls** against their own challenge, steps add and lost steps come back at them.
10. **A bond's level is its bigger column**, and the GM's use of a line is 1 step.
11. **Foes have one pool of hits** (your 22 Dec plan) and no three pools, bosses act twice, and a challenge level with the party's Power is a fair fight.
12. **Reads your tricks** is 3 on that ability's target for the fight.
13. **The nine skill names.**

## Small calls on the sheet

- **Making a character** guides to 6 permissions and 1 power pick. It's a guide and nothing stops anyone.
- **Growing:** the sheet lets a player change their Power, permissions and picks at any time, since when you grow isn't written. More than one power's allowed.
- **Traits** add a step to their skill and don't raise the pool's maximum.
- **Pushing** can be more than 1 step on a roll.
- **Fury** stays when a scene ends. Hits drain it only on Stamina.
- **Only a berserker pushes after the die's landed**, and only with Stamina, since that's how your example plays it.
- **Resolve 0** drops Channel, and any roll that uses one of your powers.
- **Harder** and a plain hit on the sheet count 1 each, so the damage it shows is 1, plus each step, plus Harder.
- **The Shifter's Aura** is called *A copy of you* till you name it.
- **Break the limit**, awakenings and weapons are words on the sheet, with nothing worked out, since they aren't written yet.
- **The ready-made crew** are your six on the new rules. Their permissions and concepts are yours, and their vices, powers and picks are mine.
- **When you grow** is your GM's call for now, since it isn't written.
- **A telegraph** says who it's aimed at and what happens if nobody stops it.
- **Downtime** is "the stretch between adventures, and your GM says when you've got some", since three oracle abilities need it and nothing says what it is.
- **Pushing** happens before you roll, for everyone but a berserker.
- **Moving** takes you one band (melee, close, long, very long), lifted out of the berserker's Charge.
- **Linked Fates** is read the same way as Foresight, 1 Focus for 1 step on a linked person's roll, since Deeper sight's what takes it to 2. The sheet doesn't stop anyone giving more, since the roll's on someone else's phone.
- **Bram's in the examples** where the rules document has Vesk swinging a blade at +12 Might, since Bram's the fighter and Vesk's the thief. The numbers are yours.

## How old characters moved

- Each permission went under the skill that fits what it says. The 258 from the old book and the crew were placed by hand (`src/sheet/old-permissions.json`), and ones people wrote go by their words (`src/sheet/place.js`). Every one they had was kept, so older characters have more than six.
- The first Title's the concept, the rest are kept to read. Bond threads are in Yours and hostile ones in Theirs.
- A Summoner, Oracle, Seer or Shifter has that power with no picks yet, and picks their own.
- Everyone starts with full pools and an Aura.
- Items, notes and Aspirations came across. Snapped threads and broken things are kept to read, and don't count. What has no home is under *From the old sheet*.
- The old sheet's still saved underneath, and the server has a copy of every character and world from the moment before the switch (`migrations/0006_before_new_rules.sql` says how to put one back).

## Decided since

- **Foresight's once a roll** (Mo, 24 Dec), so Deeper sight's second Focus is 1 more step on top: 3 steps for 2 Focus on your own roll.

## Off the site for now

The faction turn, the world builder and dealing a world, downtime, the dice roller, the learning round, the old party sheet (it can still be read), the kit page and the printable PDFs. The character sheet prints from the browser instead. Places, people, maps, pins, fog and factions all stay, as notes with no dice in them.

## Waiting on you

- The Speaker, on hold.
- The berserker and the summoner need more to do outside a fight.
- A name for the shifter's trait idea of *Shift*, or for the bond's, since both use the word, and so does everyone's menu.
