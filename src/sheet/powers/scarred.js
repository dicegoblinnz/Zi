// The Scarred, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "scarred",
  name: "Scarred",
  slug: "scarred",
  trial: true,
  runs: "All three, all at the same price",
  tracks: "Your scars, and which are open",
  line: "Magic took pieces of your soul, and you’ve learned to use the gaps. Using them leaves you open.",
  abnu: "Nobody sets out to learn this. You stumble on it, or somebody does it to you, and a piece of your soul’s gone. The skin there turns shadow black. Most people take it for a bad omen, and your enemies know it’s a way in. Nobody’s heard of a scar giving something back.",
  coreName: "Scars",
  core: `
A scar is a gap where a piece of your soul’s gone. It’s got a gift, and it’s a weak spot. You start with one, so pick where it is.

**Open it** any time, free, the way you’d open an eye. You’ve got its gift until the end of next round, but every hit on you does 1 more for each scar you’ve got open.

**Burn a piece of your soul,** once a scene, before or after any roll of yours. The die becomes a 20 (no Aura for it), you get 3 more steps, and you don’t need a permission. If it’s a blow, those 3 steps do 1 damage each, whatever you’re holding. You lose 1 from a pool’s maximum for good (never below 3), and you get a new scar in a clear place, already open.

- **Eyes:** see anything living, through walls, dark and disguises, and the Garden of Souls where the sky should be. You also know who the toughest foe will go for next round.
- **Mouth:** swallow flame, smoke, poison or sound in close range. An attack made of one of those only comes at you.
- **Hands:** reach, grab or hit through anything that isn’t alive, shields and walls too.
- **Chest:** you choose which pool each hit on you comes off. You don’t need air.
- **Back:** two extra arms, as black as the scar. They carry, climb, or hold on to a foe you’ve hit, if it’s weaker than you.
- **Legs:** you weigh nothing. Run up walls, cross water, and move two bands.

There are six places and you start with one, so you’ve got five burns for the whole campaign.
`.trim(),
  example: "Ash swings with Might 2 at a challenge 3 foe who rolled a 6. The foe’s 1 above, so it’s on 9, and Ash rolls a 4. Ash burns 1 off their Stamina maximum, and the new scar’s on their legs. The 4 becomes a 20. That’s 1 for the hit, 3 for the burn, and 3 steps to spend on the sword. Then Ash misses a dodge by 3 and loses 3: 1 for the miss, 1 for the step and 1 for the open scar.",
  outside: "An insult counts as a hit too. Burn to hold up a bridge or talk down a king.",
  limit: "One burn gives you 6 steps instead of 3.",
  perPick: "Raise any pool’s maximum by 1, even one you’ve burnt. The scar stays.",
  start: "Wandering scar. It makes your one scar whichever one you need.",
  nums: { steps: 3, limit: 6, cuts: 2, aura: 3, floor: 3 },
  unlocks: [
    { at: 1, name: "Scars, and Burn", text: "Open a scar for its gift. Once a scene, burn a piece of your soul and the die’s a 20 with 3 more steps." },
    { at: 3, name: "It cuts both ways", text: "Your hits do 1 more for each open scar too, up to 2 more." },
    { at: 5, name: "Burn for a friend", text: "Burn on a friend’s roll: their die, your maximum, your scar." },
    { at: 7, name: "Cover one scar", text: "It never heals, but you guard it now. Its gift’s always on and it never counts as open." },
    { at: 9, name: "Burn right through", text: "A burn covers every roll you make until the end of the round. And once a session, burn an old scar again: it opens, and you lose no maximum." },
  ],
  aura: [
    { name: "All black", did: "Every part of me goes black.", text: "Until the end of next round all six places are open, scarred or not. You’ve got every gift, and hits on you do 3 more in all." },
  ],
  menu: [
    { key: "wandering-scar", skill: "agility", name: "Wandering scar", did: "My scar goes where I want it.", cost: "1 from any pool", pay: { any: 1 }, text: "Slide a scar to a clear place for the scene and get that gift instead. You still can’t burn its old place." },
    { key: "it-wont-come-out", skill: "endure", name: "It won’t come out", did: "It sticks in the black.", cost: "1 from any pool", pay: { any: 1 }, text: "When a weapon hits you with a scar open, it sticks in the black. The foe’s without it until every scar’s shut." },
    { key: "nobody-home", skill: "reason", name: "Nobody home", did: "It reaches in, and there’s nobody home.", cost: "2 from any pool", pay: { any: 2 }, text: "When a trick or a power reaches into you with a scar open, the piece it wanted isn’t there. Nothing happens, and the foe can’t aim at you until the end of next round." },
    { key: "have-one-of-mine", skill: "presence", name: "Have one of mine", did: "I lend a friend one of my scars.", cost: "1 from any pool", pay: { any: 1 }, text: "Lend a scar to a friend who says yes, for the scene. They get its gift and the extra hurt. You go without." },
    { key: "blow-it-open", skill: "might", name: "Blow it open", did: "I blow a scar wide open.", cost: "2 from any pool", pay: { any: 2 }, text: "Your hit lands on every foe in close range and throws them back a band. One of your scars opens and stays open all scene." },
    { key: "not-done-yet", skill: "endure", name: "Not done yet", did: "I’m not done yet.", cost: "once a scene", once: "scene", free: true, text: "Once a scene, when your last pool hits 0, you stay up until the end of next round with every scar open. Then you’re out." },
    { key: "burn-a-bond", skill: "insight", name: "Burn a bond", cost: "once a session", once: "session", hint: "It’s waiting for you once you’ve rolled.", text: "Once a session, burn by crossing out a line in Yours, with no maximum lost. You remember it and feel nothing, and they can tell. An old scar creeps wider and opens instead of a new one." },
    { key: "bad-omen", skill: "presence", name: "Bad omen", did: "I show the room a scar.", cost: "1 from any pool", pay: { any: 1 }, out: true, text: "Show a room a scar. Nobody weaker than you will touch or stop you until you touch someone. It won’t work once a fight’s started." },
    { key: "deep-pocket", skill: "attune", name: "Deep pocket", cost: "always on", on: true, out: true, text: "Keep one thing up to your size inside a scar, where no search finds it." },
    { key: "way-through", skill: "channel", name: "Way through", did: "I leave a hole in the wall.", cost: "2 from any pool", pay: { any: 2 }, out: true, text: "Press a scar to a wall and leave a hole anyone can walk through, for the scene." },
  ],
};
