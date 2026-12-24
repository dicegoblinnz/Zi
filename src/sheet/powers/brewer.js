// The Brewer, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "brewer",
  name: "Brewer",
  slug: "brewer",
  trial: true,
  pool: "focus",
  runs: "Focus, and a little Stamina",
  tracks: "Your handful of dice",
  line: "A handful of ingredients in front of you, and there’s always something you can cook.",
  abnu: "You can only bend what you know, and you know what grows. In the Polythusian Marshes poison’s everywhere, and small tribes live by knowing what’ll kill them. You’d find Brewers there, or in any palace kitchen.",
  coreName: "The handful",
  core: `
At the start of a scene, roll 5 six-sided dice. That’s your handful. Once a round, for no action, cook a set and use it on the spot. Those dice are gone.

The shape is what you’ve made. The numbers are the dose: 1 to 3 is small, 4 to 6 is big. A run goes by its middle die.

**A pair: a smear, for skin or a blade**
- **Small, Numb:** they ignore 3 of the next damage they take.
- **Big, Venom:** put it on a weapon, and the next hit with it also takes 1 off the foe at the end of each round, for as many rounds as the number on the dice. It doesn’t stack.

**A run of three: a smoke, in close range**
- **Small, Quick smoke:** every friend in it moves a band now.
- **Big, Choke:** your action and a Reason roll. Every foe you beat takes 1, plus 1 for each step up to 3, and can’t speak until they’re out.

**Three of a kind: a draught, for one person**
- **Small, Strange blood:** for the scene they breathe water, walk up walls or the like.
- **Big, Rush:** an extra action now, then they lose 2 Stamina. Once a scene each.

**Good to know:** 1 Focus rolls 2 dice back in, up to a full handful. 1 Stamina turns one die to any number. Each extra die in a set reaches one more person, or one more band for a smoke. If someone’s unwilling, it takes your action and a Reason roll, unless it’s on a weapon.
`.trim(),
  example: "Dorrie rolls 2, 2, 5, 5, 6. The 5s put Venom on Bram’s axe, and the captain it hits loses 1 a round for 5 rounds. Or Dorrie pays 1 Stamina to turn the 6 into a 5, and three 5s make a Rush, so Bram swings twice.",
  outside: "Venom goes in a cup, and Strange blood gets someone in by the canal.",
  limit: "One set gives you both its doses at once.",
  perPick: "1 more die in your handful with each pick after your 1st, so 13 at your 9th.",
  start: "Harvest. It’s free, and everything that drops goes back in the pot.",
  nums: { hand: 5, back: 2, aura: 2 },
  unlocks: [
    { at: 1, name: "The handful", text: "Roll 5 dice at the start of a scene. Once a round, cook a pair, a run or three of a kind out of them." },
    { at: 3, name: "The bottle", text: "Stopper a brew instead of using it. Keep 1 ready, or give it away." },
    { at: 5, name: "Your dose", text: "You say if a set’s small or big, whatever the numbers." },
    { at: 7, name: "Two pots", text: "Cook 2 sets a round." },
    { at: 9, name: "The whole marsh", text: "Once a scene, use your action to cook a run from 1 to 6 that fills everywhere you can see. Make one Reason roll. The foes you beat take Venom until the scene ends, or forget the fight until someone hurts them (only for 1 action, if they’re stronger than you)." },
  ],
  aura: [
    { name: "The perfect pot", did: "Everything in the pot’s perfect, and I cook the lot.", text: "Fill your handful, turn every die to any number, and cook every set you’ve got right now, for no action. Only 2 people can get a Rush out of it." },
  ],
  menu: [
    { key: "fast-seed", skill: "channel", name: "Fast seed", cost: "any run", hint: "Cook the set it needs, and use it for this.", text: "It grows where you throw it: thorns across a street, vines up a tower, a mushroom big enough to land on. It’s dead by morning." },
    { key: "boil-it-off", skill: "reason", name: "Boil it off", did: "I boil it off into smoke.", cost: "2 Focus", pay: { focus: 2 }, text: "A smear comes out as a smoke. Give Numb to the whole crew, or use your action and a Reason roll to put Venom on every foe you beat." },
    { key: "breathe-it", skill: "endure", name: "Breathe it", did: "I breathe it out where I want it.", cost: "1 Stamina", pay: { stamina: 1 }, text: "Blow a smoke anywhere in long range. It only touches who you want." },
    { key: "harvest", skill: "perceive", name: "Harvest", cost: "free, once a round", hint: "It’s with your handful.", text: "When a creature goes down in close range, cut a piece off it for 1 die, on any number. Once a round." },
    { key: "bait", skill: "attune", name: "Bait", cost: "any pair", hint: "Cook the set it needs, and use it for this.", text: "For the scene, no beast goes near whoever’s wearing a small dose, and every beast goes for a big one first." },
    { key: "eat-through", skill: "might", name: "Eat through", cost: "any pair", hint: "Cook the set it needs, and use it for this.", text: "It rots a hand-sized hole in wood, leather or iron. To get it on a foe’s gear, spend 2 steps of a hit." },
    { key: "steal-the-recipe", skill: "perceive", name: "Steal the recipe", did: "I taste it and work out the recipe.", cost: "1 Focus", pay: { focus: 1 }, text: "Taste someone else’s brew, or a monster’s venom. This scene, any three of a kind cooks it." },
    { key: "bad-stew", skill: "agility", name: "Bad stew", cost: "any pair", hint: "Cook the set it needs, and use it for this.", out: true, text: "Get it in the pot and everyone who eats is in the privy all night. Nobody’s hurt, and nobody’s at their post." },
    { key: "dead-sleep", skill: "endure", name: "Dead sleep", cost: "any three of a kind", hint: "Cook the set it needs, and use it for this.", out: true, text: "Someone willing goes cold, no breath and no pulse, for up to a day." },
    { key: "the-only-cure", skill: "insight", name: "The only cure", did: "I’m the only one who can stop it.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "Your Venom waits until this time tomorrow, then puts them in bed for a week. They can feel it, and only you can stop it." },
  ],
};
