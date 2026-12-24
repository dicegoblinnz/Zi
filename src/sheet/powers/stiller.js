// The Stiller, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "stiller",
  name: "Stiller",
  slug: "stiller",
  trial: true,
  pool: "stamina",
  runs: "Stamina, and no Resolve",
  tracks: "Which locks are on whom",
  line: "You watch what it’s about to do, shut that off, and take it alive.",
  abnu: "Abnu’s also the name of a rock. The moons are made of it, and it stills any soul it touches. Alysta worked its dust into cuffs, whips, bolas and nets, and took down one of the Anunnaki with them. You’d find it on Alysta’s agents, or whoever’s robbed one. It stills its carrier too.",
  coreName: "Locks",
  core: `
When you hit, you can pay 1 Stamina to put one lock on as well as the damage. If the foe’s telegraph needed what you just shut, it loses that action. A lock stays on till the foe spends an action tearing it off.

**When a foe has at least as many locks on as hits left, it’s caught:** beaten, alive and held.

A foe can have one of each:

- **Bolas (legs):** it can’t leave the spot.
- **Cuffs (hands):** it can’t use weapons or claws.
- **Whip (voice):** it can’t speak, roar or give orders.
- **Net (eyes):** it can only go for someone in melee.
- **Dust (soul):** it can’t use its power or its trick.

Friends’ powers still work on a locked foe.

**The price:** while you carry this gear, no power gets into you, friend’s or foe’s. It can’t heal you, lend you steps or get in your head. Anything that’d work without magic, like a thrown boulder, still does. Of your other powers, only the ones that run on your body and Stamina work, like a Blade’s chain, a Bulwark’s catch or a berserker’s Fury. You can’t spend Resolve, or roll Channel or Attune. Dropping it’s free. Picking it up takes your action.
`.trim(),
  example: "A champion with 12 hits is raising an axe at Isolde. Bram beats it by 6: 2 steps on the sword, 3 damage, 9 hits left. Bram pays 1 Stamina for the Cuffs, so the axe never comes down. Later it’s on 3 hits with 3 locks: caught.",
  outside: "Whip a guard’s voice shut and nobody hears you. Curses have hits, so you can catch those too.",
  limit: "This lock can’t be torn off this scene.",
  perPick: "Your Stamina maximum goes up by 1.",
  start: "Leash. From round 1, you decide where the biggest thing here stands.",
  nums: { strong: 2 },
  buys: [
    { key: "second-lock", at: 3, stop: false, name: "A second lock", steps: 2, text: "It costs 1 more Stamina as well." },
    { key: "lock-back", at: 5, stop: true, name: "Lock whoever made it", steps: 1, text: "And 1 Stamina, for the lock." },
  ],
  unlocks: [
    { at: 1, name: "Locks", text: "When you hit, pay 1 Stamina to put a lock on as well. With as many locks on as it’s got hits left, it’s caught." },
    { at: 3, name: "A second lock", text: "Spend 2 steps and 1 more Stamina to put on a second lock." },
    { at: 5, name: "Lock what you stop", text: "When you beat an attack, spend 1 step and 1 Stamina to lock whoever made it." },
    { at: 7, name: "Every lock counts for 2", text: "Every lock counts as 2 towards catching a foe." },
    { at: 9, name: "Lock anything", text: "Once a scene, at the usual cost, roll to lock something that isn’t a creature, for the scene. Bolas on a river and it stands still. Cuffs on a fire and it can’t take the next house." },
  ],
  aura: [
    { name: "Dust storm", did: "Every power near me stops.", text: "Every power in close range stops, and nobody there, friends included, can use a power or a trick until the end of next round." },
  ],
  menu: [
    { key: "cuffed-to-me", skill: "might", name: "Cuffed to me", did: "I cuff it to my wrist.", cost: "1 Stamina", pay: { stamina: 1 }, text: "When you hit, cuff the foe to your wrist (the 1 covers the lock). It can’t tear that off, and you go where it goes till you undo it. It can still swing at you." },
    { key: "enough-for-everyone", skill: "agility", name: "Enough for everyone", did: "I’ve got enough for everyone.", cost: "2 Stamina", pay: { stamina: 2 }, text: "Your hit puts one lock on every foe in close range (see Hitting an area), all for the 2. Only the one you aimed at takes damage." },
    { key: "leash", skill: "might", name: "Leash", did: "I drag it where I want it.", cost: "1 Stamina", pay: { stamina: 1 }, text: "This hit reaches long range and drags the foe one band any way you like, even in Bolas." },
    { key: "not-so-fast", skill: "perceive", name: "Not so fast", did: "I shut it off before it lands.", cost: "3 Stamina", pay: { stamina: 3 }, text: "When a telegraph’s about to land, roll to lock that foe without using your action. It does no damage, and the 3 covers the lock." },
    { key: "lend-a-piece", skill: "presence", name: "Lend a piece", did: "I hand a friend one of my locks.", cost: "1 Stamina", pay: { stamina: 1 }, text: "Hand a friend a lock, and their next hit puts it on for free. Till then, no power gets into them." },
    { key: "ring-of-dust", skill: "endure", name: "Ring of dust", did: "I pour a ring of dust round us.", cost: "2 Stamina", pay: { stamina: 2 }, text: "Pour a ring around your group. No power or bodiless thing crosses it till the scene ends or somebody spends an action breaking it." },
    { key: "nobody-noticed", skill: "agility", name: "Nobody noticed", did: "I put it on, and nobody notices.", cost: "1 Stamina", pay: { stamina: 1 }, out: true, text: "Roll Agility to lock someone by touch (the 1 covers it). They don’t notice until they use what you’ve shut. Dust in their wine works." },
    { key: "let-them-walk", skill: "insight", name: "Let them walk", did: "I let them walk.", cost: "once a session", once: "session", free: true, out: true, text: "Let someone you’ve caught go free. They say who sent them, and you get a line in Yours. One day that’s a Last ask." },
    { key: "paper-walls", skill: "endure", name: "Paper walls", did: "We walk through it like it’s paper.", cost: "1 Stamina", pay: { stamina: 1 }, out: true, text: "You and a friend walk through anything a power’s holding up, like a ward." },
    { key: "cut-the-link", skill: "reason", name: "Cut the link", did: "I cut what’s holding it.", cost: "2 Stamina", pay: { stamina: 2 }, out: true, text: "Touch something a power has hold of, person or thing, and roll against whoever did it. Beat them and it’s over." },
  ],
};
