# For Mo: calls to confirm (25 Dec 2026)

Everything Mo's decided is in the chapters as a rule. Everything below is a call Claude made so the game could be played while it was open. Say "yes", "no, do this instead" or "leave it", and the chapters, the Learn deck, the sheet and the change log get updated.

What each of these says in full is in the rules document ("Zi'Dara core rules", its Open questions part) and on the Your calls tab of "Zi'Dara: 17 new powers and how you grow". The 17 new powers went on the site on 25 Dec, because Mo asked for them live and said he can change them later. The calls from 24 Dec that are settled now, and the ones from before, are in git and `notes/old/`.

## On trial, and marked so in the chapters

`/rules/on-trial-and-still-to-come/` lists them for players, with links.

1. **Can't fight back:** 3 on the d20 for each level it's above you, and if it can want something, it fights back.
2. **A round:** the GM says what's coming and rolls each foe once, in the open, for the whole round. A boss nobody goes at gets one more blow.
3. **A plain blow does 1 damage,** and stopping one with a step to spare does 1 back.
4. **An area** compares with each foe's own roll, and nobody's hit for free.
5. **The whole skill counts** on every use, whatever the line says.
6. **Six permissions and one ability** to start, 2 in one skill at most, and saying how a skill does an ability.
7. **The threat picks the pool,** and pushing spends the skill's own pool, before the roll, as many steps as you like.
8. **What counts** for a vice and an aspiration, what's at stake, and when a scene ends.
9. **You lose what you paid** when you miss, and a step can buy 1 pool point back once a roll.
10. **Cases:** no roll when your skill's as high, and 3 hits off for each new place you look. (The weapon lists were settled on 25 Dec: Mo said they were good.)
11. **Make room and Open up** at 1 step each.
12. **Mixing powers:** as many abilities as you like on a roll, two powers adding damage at most, and doubling only the hit and the weapon.
13. **Growing:** the 0 to 3 ladder, how a mountain's built, finishing an aspiration, swapping your latest pick, and Awakening.
14. **The four powers:** your best skill as a bound's limit and its 2 hits a level, the oracle's limits on rerolls and Focus back, foes rolling fresh after a rewind, Rage checked at the end of the round, Execute once a foe, Free hit's die as a 1, one trait raising a skill (1 over the ceiling at most), how a trait moves its pool (grow it and the most and what's in it both go up 1, lose it and the most drops 1 and only what's over goes, Reabsorb takes the 1 back; that it raises the pool at all is Mo's, 25 Dec), a grafted trait raising the friend's skill and pool and not the shifter's, Enlarge and shrink raising neither, the copy only knowing shifter abilities, and Expose taking 3 off what they got.
15. **Help:** the helper rolls against their own challenge.
16. **Bonds:** the level's the bigger column, and the GM's use of a line is 1 step.
17. **The GM's side:** the challenge guide, foe hits, boss sizes, when it's a crowd, a swing that goes wrong only costing the steps, and Reads your tricks at 3.
18. **The nine skill names.**
19. **Gear, nearly all of it** (`src/sheet/gear.js` and the Gear chapter): 47 things, one job each with no roll, one piece of gear a roll beside a list, one free 1 step thing a scene when you didn't roll, what a blank can turn out to be (six things with up to two blank is decided, Mo, 25 Dec), the GM spending a step to break one, no coins, and what stuck and on the floor mean. The things under Only in Abnu lean on his canon, and what they do is new.
20. **Armour and shields** (the same file, and the Armour and Shields chapter): 17 things. Armour takes 1, 2 or 3 off one blow a scene, every suit and shield has a list for when you've stopped a blow, a shield can take a whole blow and break, and four things look after Focus and Resolve.
21. **The 17 new powers, every word and number of them** (a file each in `src/sheet/powers/`), and the rules they share (`content/rules/16-rules-the-new-powers-share.md`). The one thing Mo's decided is the Speaker: its steps don't do normal damage, each one sets off a listener, and many steps set them all off at once.

## Asked, no answer yet

- What a foe's natural 20 does. The site says nothing special for now.
- Can you call on a bond that's only got lines in Theirs? The sheet lets you.
- What can the steps left after a defence buy? The sheet offers everyone's menu and your powers, after the 1 damage back.
- Pushing till your skill's as high as something that can't fight back means you don't roll, so you get no steps. Meant?

## Small calls on the sheet

**The 17 new powers:**

- **A Scarred's burn** in a fight spends its 3 steps on damage straight away. Out of one, they're steps to spend. Burning again and burning a bond both count as the scene's one burn.
- **A Speaker's defence** (from the 3rd pick) does its usual 1 back, then a step sets off each listener.
- **A Quickmind's beats** and a Mender's points go on after the die's landed, so they never save you from rolling.
- **A Blade's finisher** from the 9th pick keeps its chain the first time each scene, without asking.
- **A Gatherer's steady dice** are the first ones in the pile.
- **An open scar** adds 1 to a hit taken by hand as well as one off a roll.
- **What a page saved before today sends back** can't lose any of this (`keepPowers` in `rules.js`).

**Everything else:**

- **The ready-made crew** each have a blank or two beside what they already carried.
- **What a thing is** comes from its name, and its player can change it. Someone with more than six keeps them all, and the sheet only says so.
- **Making a character** guides to 6 permissions and 1 ability. It's a guide and nothing stops anyone.
- **The GM's steps** can go on the story out of a fight.
- **Someone already over the ceiling** keeps what they've got.
- **A 24 Dec sheet that was past Power 1** has a note of it under *From the old sheet*. Mo settled on 25 Dec that it's 1 growth point for each level past the first, and the player adds them.
- **An ability already picked** went under the skill that suits it, and its player can move it.
- **Hurl, Blood for blood, Call more and Guard me** stay with anyone who'd picked them, and nobody else is offered them.
- **Pushing** happens before you roll, for everyone but a berserker, and it can be more than 1 step.
- **Fury** stays when a scene ends. Hits drain it only on Stamina.
- **Resolve 0** drops Channel, and any roll that uses one of your powers.
- **The Shifter's Aura** is called *A copy of you* till you name it.
- **The ready-made crew** are your six on the new rules. Their permissions and concepts are yours, and their vices, powers and picks are mine.
- **Downtime** is "the stretch between adventures, and your GM says when you've got some", since three oracle abilities need it and nothing says what it is.
- **Bram's in the examples** where the rules document has Vesk swinging a sword, since Bram's the fighter and Vesk's the thief. The numbers are yours.
- **A picture** is cut down on the phone, and all of a character's together stay under 110,000 characters, because the account turns away anything over 200,000.

## How old characters moved

- Each permission went under the skill that fits what it says. The 258 from the old book and the crew were placed by hand (`src/sheet/old-permissions.json`), and ones people wrote go by their words (`src/sheet/place.js`). Every one they had was kept, so older characters have more than six.
- The first Title's the concept, the rest are kept to read. Bond threads are in Yours and hostile ones in Theirs.
- A Summoner, Oracle, Seer or Shifter has that power with no picks yet, and picks their own.
- Items, notes and Aspirations came across. Snapped threads and broken things are kept to read, and don't count. What has no home is under *From the old sheet*.
- The old sheet's still saved underneath, and the server has a copy of every character and world from before each switch (`migrations/0006_before_new_rules.sql` and `0007_before_levels.sql` say how to put one back).

## Off the site for now

The faction turn, the world builder and dealing a world, downtime, the dice roller, the learning round, the old party sheet (it can still be read), the kit page and the printable PDFs. The character sheet prints from the browser instead. Places, people, maps, pins, fog and factions all stay, as notes with no dice in them.
