// The Quickmind, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "quickmind",
  name: "Quickmind",
  slug: "quickmind",
  trial: true,
  pool: "focus",
  runs: "Focus",
  tracks: "Your beats this round",
  line: "You act in the middle of everyone else’s turn, just before the blow lands.",
  abnu: "Nobody in Abnu can touch time. But you’ve trained your mind to run so fast that a falling cup hangs in the air, and your body to keep up. Near Ushumgal, the great sea serpent, it’s so cold that everything almost stops. That’s how the world looks to you. You’d find it in Orza, where they’ve got a plant that sharpens the mind.",
  coreName: "Three beats",
  core: `
Your action each round is 3 **beats**. Spend each whenever you like, even halfway through someone else’s turn, but before the player rolls.

A beat moves you one band, or does one quick thing with your hands. If it helps a roll, yours or anyone’s, add 1 step to the result. Only one beat counts per roll, and a beat never stops a blow by itself.

A blow, anything you’d roll for, or anything that says it takes your action, takes all 3. Defending’s still free, and you still get your normal move.

1 Focus buys another beat, up to 2 a round.
`.trim(),
  example: "An ogre swings at Dorrie, and an archer draws on Bram. You spend a beat hauling Dorrie back and a beat kicking a table up in front of Bram. Dorrie’s dodge is 2 short. Your step puts 3 on it, so the ogre misses. You’ve got 1 beat left, so you slam the door on the next guard.",
  outside: "Whenever something’s about to happen (a cup tips, a hand goes for the bell), you’ve got your 3 beats before it does.",
  limit: "One beat lasts as long as ten minutes would. You can carry everyone out of the fire, but you can’t land a blow.",
  perPick: "Each pick, write down a drill: one thing you’ve practised until it’s instant, like picking a lock or loading a crossbow. Once a round it takes you 1 beat, even with a roll. It can’t be something you do to a foe, or anything a rule or another power says takes your action, like catching your breath or gathering a pile.",
  start: "Run on anything. It’s cheap, it’s as good in a chase as it is in a fight, and you get to run along an arrow.",
  nums: { beats: 3, buy: 2, aura: 5, blow: 3, blowLater: 2 },
  unlocks: [
    { at: 1, name: "Three beats", text: "Your action’s 3 beats, and you spend them whenever you like, even in the middle of someone else’s turn." },
    { at: 3, name: "Share a beat", text: "Give any of your beats to a friend you can see. The world slows for them too." },
    { at: 5, name: "Faster still", text: "Anything that took all 3 beats takes 2. You still only get one of those a round." },
    { at: 7, name: "There and back", text: "One beat takes you to anything you can see in long range, does the quick thing, and puts you back where you stood." },
    { at: 9, name: "The whole crew", text: "Once a scene, the whole crew moves at your speed. Everyone gets 3 beats this round on top of what they’d normally do. They can’t spend them on blows or anything they’d roll for." },
  ],
  aura: [
    { name: "Stand still", did: "Everything stops but me.", text: "Spend your Aura at any point, even once the dice say a blow’s going to land. Everything all but stops except you, and you get 5 beats. You can’t spend them on blows or anything you’d roll for. Move someone out of the way of that blow and it misses them." },
  ],
  menu: [
    { key: "in-two-places", skill: "agility", name: "In two places", did: "I’m in two places at once.", cost: "1 Focus", pay: { focus: 1 }, text: "You flick back and forth so fast that you’re in two spots at once, both in close range. Your next 2 beats this round each count in both, so one beat can hold two doors or help two friends." },
    { key: "rearrange", skill: "might", name: "Rearrange", did: "I put everyone where I want them.", cost: "2 Focus and a beat", pay: { focus: 2 }, take: { k: "beats", n: 1 }, text: "Move everyone in close range one band, each wherever you like. Foes stronger than you don’t budge." },
    { key: "everywhere-at-once", skill: "agility", name: "Everywhere at once", did: "I’m on all of them at once.", cost: "1 Focus", pay: { focus: 1 }, text: "When your blow lands, share its damage with any foes in close range that the same roll would’ve beaten." },
    { key: "out-of-the-air", skill: "perceive", name: "Out of the air", did: "I pick it out of the air.", cost: "1 Focus", pay: { focus: 1 }, text: "When something’s shot or thrown at you or a friend in close range, you roll the defence. Stop it and it’s in your hand. Send it straight back for 1 damage plus 1 for each step, up to 3 more, instead of the usual 1 for defending." },
    { key: "run-on-anything", skill: "agility", name: "Run on anything", did: "I run on whatever’s there.", cost: "1 Focus", pay: { focus: 1 }, text: "Until the round ends you can run on water, a sheer wall, falling rubble or an arrow in flight." },
    { key: "never-caught-out", skill: "perceive", name: "Never caught out", on: true, cost: "always on", text: "You’ve got your beats when you’re ambushed, asleep or stepping on the trap. At Focus 0 you still hear the telegraphs before you act." },
    { key: "a-word-in-the-gap", skill: "presence", name: "A word in the gap", did: "We have a whole talk between one word and the next.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "You and anyone you can see have a whole conversation between one word and the next. Nobody else notices." },
    { key: "a-days-work", skill: "endure", name: "A day’s work", did: "I do a day’s work in a minute.", cost: "2 Focus", pay: { focus: 2 }, out: true, text: "Do a day of careful work in a minute, like searching the house or copying the ledger. If it needs a roll, you still make it." },
    { key: "the-first-face", skill: "insight", name: "The first face", did: "I see the face they made first.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "You see the face someone made before they hid it. The GM tells you what they felt, and which word did it." },
    { key: "go-back-over-it", skill: "reason", name: "Go back over it", did: "I go back over it in my head.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "Run through a scene you were in and look at one thing you missed, like the name on the letter. The GM tells you what was there." },
  ],
};
