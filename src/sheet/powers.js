// The powers, in Mo's words from the rules document (24 Dec 2026). This is
// the one place their abilities are written: the rules pages draw their menus
// and unlocks from here (scripts/build-content.mjs, {{menu summoner}}) and the
// sheet reads the same lines, so the two never say different things.
//
//   cost    what the player reads beside its name
//   steps   its price in steps, paid out of a roll or before it
//   pay     its price in a pool ("either" is the berserker's Stamina or Fury)
//   per     what the price is worked out from when it isn't a fixed number
//   on      always on once you've picked it
//   aura    it's bought with your Aura
//   act     it takes your action as well
export const PICKS_AT = [1, 3, 5, 7, 9];

export const POWERS = [
  {
    key: "summoner", name: "Summoner", slug: "summoner", pool: "resolve",
    line: "You call up a host and spend it to win rolls, and you keep the foes you’ve beaten.",
    perPick: "Each summoner pick gives you 1 pact.",
    unlocks: [
      { at: 1, name: "Calling your host, on d4s", text: "Pay Resolve and roll a d4 for each point. The total’s how many summons you’ve got." },
      { at: 3, name: "Your summon dice are d6s", text: "Every summon die you roll is a d6." },
      { at: 5, name: "Your summon dice are d8s", text: "Every summon die you roll is a d8." },
      { at: 7, name: "Your summon dice are d10s", text: "Every summon die you roll is a d10." },
      { at: 9, name: "Your summon dice are d12s", text: "Every summon die you roll is a d12. That’s as big as they get, and only Greater call takes them to d20s." },
    ],
    aura: [],
    menu: [
      { key: "call-more", name: "Call more", cost: "3 steps", steps: 3, text: "Roll one more summon die and add it to your host." },
      { key: "swarm", name: "Swarm", cost: "2 steps", steps: 2, text: "Your hit lands on every foe in close range, the same way as hitting an area. The 2 steps come out of your margin against the foe you aimed at." },
      { key: "guard-me", name: "Guard me", did: "I put one of my bound between me and the hit.", cost: "1 Stamina", pay: { stamina: 1 }, text: "One of your bound takes a hit meant for you." },
      { key: "swap", name: "Swap", did: "I swapped places with one of my bound.", cost: "1 Focus", pay: { focus: 1 }, text: "Swap places with one of your bound." },
      { key: "recall", name: "Recall", did: "I called one of my bound back inside me.", cost: "Focus equal to its challenge", per: "challenge", payIn: "focus", text: "Store one of your bound inside you and carry it from scene to scene. Calling it back out is free. You can only hold one at a time, and it comes out as hurt as it went in, so storing it doesn’t heal it. A challenge 4 bound costs 4 Focus to store." },
      { key: "command-again", name: "Command again", cost: "steps equal to its challenge", per: "challenge", payIn: "steps", text: "One of your bound acts again straight away. A challenge 4 bound costs 4 steps." },
      { key: "greater-call", name: "Greater call", cost: "your Aura", aura: true, text: "When you roll your summon dice, every die goes up a size for that roll. Your summon dice normally stop at d12, and Greater call is the only way to roll d20s." },
      { key: "swift-binding", name: "Swift binding", did: "I bound it the moment it dropped.", cost: "your Aura", aura: true, text: "Bind a foe the moment it drops, mid-fight, and call it up straight away for free." },
      { key: "grand-invocation", name: "Grand invocation", did: "I called on every bound I had, all at once.", cost: "your Aura", aura: true, text: "Every bound you’ve called up takes a free action at once." },
      { key: "true-name", name: "True name", cost: "always on", on: true, text: "One bound gets a name and a signature move you write." },
    ],
  },
  {
    key: "oracle", name: "Oracle", slug: "oracle", pool: "focus",
    line: "You’ve already seen how this goes, so you fix the roll after it’s landed.",
    perPick: "Each oracle pick raises your Focus maximum by 1.",
    unlocks: [
      { at: 1, name: "Foresight", text: "Once your own roll’s been made, attacking or defending, spend 1 Focus for 2 steps on it. Once a roll." },
      { at: 3, name: "Your number", text: "Choose a number on your d20, anything but 20. Whenever you roll it, you gain an Aura. If you’re already holding one, it works like a natural 20, so you use it now or give it away." },
      { at: 5, name: "Reroll a die", text: "Pay 1 Stamina, 1 Focus and 1 Resolve to reroll any die rolled near you." },
      { at: 7, name: "Steps for Focus", text: "Pay 3 steps from a success to get 1 Focus back." },
      { at: 9, name: "A foreseen truth", text: "Once a session, declare one truth you’ve foreseen. It has to fit the story, and the GM has to approve it." },
    ],
    aura: [{ name: "Rewind", did: "I saw how it ended, so I went back to the start.", text: "Rewind to the start of the scene and play it again. Every pool and position goes back to how it was when the scene started, but the players keep everything they know now." }],
    menu: [
      { key: "expose", name: "Expose", cost: "2 steps", steps: 2, text: "Put a weakness tag on the target. The next roll that uses it either lowers the creature’s challenge by 1 for that roll or adds 2 steps if it succeeds, your choice, and then the tag’s gone." },
      { key: "glimpse", name: "Glimpse", did: "I looked for the truth of it, and I saw.", cost: "1 Focus", pay: { focus: 1 }, text: "Ask the GM one yes or no question about the scene, and get a true answer." },
      { key: "still-mind", name: "Still mind", cost: "always on", on: true, text: "Your Focus maximum goes up by 2, on top of the 1 every oracle pick gives you, so it’s 3 all up." },
      { key: "twist-fate", name: "Twist fate", did: "I turned it towards someone else.", cost: "1 Focus", pay: { focus: 1 }, text: "Change who a telegraph’s aimed at." },
      { key: "touch-of-the-past", name: "Touch of the Past", did: "I laid a hand on them and saw what they’d been.", cost: "your action and 1 Focus", pay: { focus: 1 }, act: true, text: "Touch a creature and see its past, and you learn something true about it. If it resists, roll against its challenge the usual way. If you fail, the feedback costs you double, so you lose 2 Focus instead of 1." },
      { key: "dream-weaver", name: "Dream weaver", cost: "your action in downtime", act: true, text: "Step into someone’s dream. Inside, you can plant a fact on them, and it sticks until a big story beat clears it. The GM says which beat that is. Or you can talk with the people in the dream instead. An unwilling dreamer resists the same way as Touch of the Past." },
      { key: "deeper-sight", name: "Deeper sight", cost: "a 2nd Focus on the same roll", text: "Foresight’s once a roll, and this lets you spend a second Focus on the same roll for 1 more step. That’s 3 steps on your own roll, or 2 on someone you’re linked with." },
      { key: "linked-fates", name: "Linked Fates", cost: "1 Focus", pay: { focus: 1 }, text: "At the end of every downtime, choose up to 3 people to link your fate with. You can spend 1 Focus to give a linked person 1 step on their roll, once a roll, and your other oracle abilities work on them too. You can only give steps to people you’re linked with." },
      { key: "omen", name: "Omen", cost: "in downtime", text: "Ask about a task the party’s planning, and the GM gives you information about that task. That’s all it does." },
      { key: "echo-of-the-past", name: "Echo of the Past", did: "I touched it and saw what last happened there.", cost: "your action and 1 Focus", pay: { focus: 1 }, act: true, text: "Touch an object or a place and see what last happened there." },
    ],
  },
  {
    key: "berserker", name: "Berserker", slug: "berserker", pool: "stamina",
    line: "Every Stamina you spend comes back as Fury, and you spend that on hitting people too.",
    perPick: "Each berserker pick raises your Stamina maximum by 1.",
    unlocks: [
      { at: 1, name: "Fury", text: "Every Stamina you spend gives you 1 Fury, up to your Stamina maximum. Spend Fury on any physical action for 1 step each. Taking hits gives you none." },
      { at: 3, name: "Rage", text: "With 3 or more Fury, hits drain your Fury before your Stamina. In Rage you can’t retreat or hold back. When your Fury hits 0 the Rage ends, and you lose your next action." },
      { at: 5, name: "Fury back each round", text: "You get back 1 Fury each round you’re raging." },
      { at: 7, name: "Rage ends easier", text: "When your Rage ends, your next action’s only at -1 step instead of lost." },
      { at: 9, name: "2 steps a Fury", text: "Every Fury you spend buys 2 steps." },
    ],
    aura: [{ name: "Last stand", did: "I made my last stand, with everything I had left.", text: "Spend your Aura any time to fill your Fury to its maximum. That’s all it does." }],
    menu: [
      { key: "ground-slam", name: "Ground slam", did: "I hit the ground hard enough for all of them to feel it.", cost: "2 Stamina or Fury", pay: { either: 2 }, text: "Hit every foe in close range, the same way as hitting an area." },
      { key: "hurl", name: "Hurl", did: "I threw everything I had at it.", cost: "1 Stamina or Fury", pay: { either: 1 }, text: "Hit with a melee weapon at long range." },
      { key: "shrug-it-off", name: "Shrug it off", cost: "Stamina or Fury equal to the damage", per: "damage", payIn: "either", text: "When you fail a physical roll that would damage you, pay as much as the damage and shrug it off." },
      { key: "execute", name: "Execute", did: "I went for the finish.", cost: "3 Stamina or Fury", pay: { either: 3 }, text: "When your hit damages a creature, double that hit’s damage." },
      { key: "war-cry", name: "War cry", did: "I roared, and everyone near me got up again.", cost: "3 Stamina or Fury", pay: { either: 3 }, text: "You and every ally in close range each get 1 back in Stamina, Focus or Resolve, whichever they choose." },
      { key: "charge", name: "Charge", did: "I charged.", cost: "1 Stamina or Fury", pay: { either: 1 }, text: "Move again. Moving takes you one band, from melee to close, long or very long, so a second move’s a big deal." },
      { key: "iron-hide", name: "Iron hide", cost: "always on", on: true, text: "Your Stamina maximum goes up by 2." },
      { key: "blood-for-blood", name: "Blood for blood", did: "It hurt me, so I hurt it back.", cost: "1 Stamina or Fury", pay: { either: 1 }, text: "When a hit drains your Stamina, deal 1 damage back." },
      { key: "bodyguard", name: "Bodyguard", did: "I stepped in front of a hit meant for someone else.", cost: "1 Stamina or Fury", pay: { either: 1 }, text: "Take a hit meant for an ally in close range." },
      { key: "tear-apart", name: "Tear apart", did: "I tore it apart with my hands.", cost: "Stamina or Fury equal to its challenge", per: "challenge", payIn: "either", text: "Smash a foe’s shield or weapon, or a wall or a door." },
    ],
  },
  {
    key: "shifter", name: "Shifter", slug: "shifter", pool: null,
    line: "You grow what you need, on your body, your mind or your soul, and drop it to soak a hit.",
    perPick: "Each shifter pick gives you 1 trait point.",
    unlocks: [
      { at: 1, name: "Shifting", text: "Grow body, mind and elemental traits. Each one costs 2 from its pool and takes your action, or 4 and it doesn’t." },
      { at: 3, name: "Mobility traits", text: "Your traits can move you, like flying, burrowing or swimming." },
      { at: 5, name: "2 traits in one shift", text: "Grow 2 traits at once. Each one costs the same as always." },
      { at: 7, name: "Shift without your action", text: "Grow a trait without using your action by paying 1 more trait point instead of double from the pool, so it takes 2 trait points and 2 from its pool." },
      { at: 9, name: "3 traits in one shift", text: "Grow 3 traits at once, at the same costs." },
    ],
    aura: [{ name: "A copy of you", did: "I split in two, and we both fought on.", text: "Make a copy of yourself that lasts the scene. It gets half of each of your current pools, rounded up, without taking them from you. It takes its own action with your skills and Power, has no traits until it grows them from its own pools, and it’s gone when the scene ends or all its pools hit 0." }],
    menu: [
      { key: "enlarge-and-shrink", name: "Enlarge and shrink", cost: "1 Stamina for each size", payIn: "stamina", per: "size", text: "A body trait, so it takes a trait point like any other. Go up or down as many as 3 sizes. Going up, they’re roughly 3, 6 and 12 metres tall, and going down they’re roughly 90, 45 and 20 cm. Being bigger or smaller adds no damage or steps. It sets what you can and can’t do at that size." },
      { key: "mimic", name: "Mimic", cost: "1 Focus", pay: { focus: 1 }, text: "Copy a trait you’ve seen on any creature this scene, paying its normal cost." },
      { key: "reabsorb", name: "Reabsorb", cost: "once a scene", once: true, text: "Drop a trait you hold and get back everything it cost: the points from your pool, the trait point and the action." },
      { key: "thick-hide", name: "Thick hide", cost: "always on", on: true, text: "Losing a body trait ignores 4 damage instead of 3." },
      { key: "lasting-trait", name: "Lasting trait", cost: "always on", on: true, text: "One trait stays with you between scenes." },
      { key: "graft", name: "Graft", cost: "a trait’s normal cost", text: "Grow a trait on an ally you touch, using your trait points and your pool." },
      { key: "planted-eye", name: "Planted eye", cost: "a mind trait", text: "Leave a mind trait on a foe, object or place you touch. While it lasts, you can see and hear through it from anywhere." },
      { key: "liquid-body", name: "Liquid body", did: "I went fluid and slipped away.", cost: "free, for a round", text: "You go fluid. You slip through any gap, and nothing can grab, hold or pin you." },
      { key: "adapt", name: "Adapt", cost: "once a scene", once: true, text: "When an element or a power hits you, grow a trait that resists it, free and with no action." },
      { key: "many-faces", name: "Many faces", cost: "a mind trait", text: "Take on any person’s look and voice." },
    ],
  },
];
export const powerOf = (key) => POWERS.find((p) => p.key === key) ?? null;

// Everyone's short menu. On trial, at 1 step each.
export const UNIVERSAL = [
  { key: "harder", name: "Harder", cost: "1 step", steps: 1, text: "If it lands, it takes 1 more off." },
  { key: "shift", name: "Shift", cost: "1 step", steps: 1, text: "Move them or yourself as part of the action." },
  { key: "open-up", name: "Open up", cost: "1 step", steps: 1, text: "Leave them wide open, and the next friend to act on them gets +3." },
];

export const AURA_USES = [
  { key: "fact", name: "Introduce a fact", text: "Say something true about the world or your past, and it is. Flashbacks go here too." },
  { key: "surge", name: "Surge", did: "I didn’t stop to breathe, and went again.", text: "Take an extra action this round." },
  { key: "limit", name: "Break the limit", did: "I pushed it further than it’s ever gone.", text: "One use of a power works a whole tier higher, not just a step." },
];
