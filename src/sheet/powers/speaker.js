// The Speaker, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "speaker",
  name: "Speaker",
  slug: "speaker",
  trial: true,
  pool: "focus",
  runs: "Focus to wake things, Resolve for spirits and the dead",
  tracks: "Who’s awake, by name",
  line: "You wake the floor, the walls and the trees, and when you point, all of it goes for them at once.",
  abnu: "Soul is in everything, doors and teapots included. Most people walk past it. You say hello. In Xurux the walls are forged from souls, so there’s a lot to talk to.",
  coreName: "Wake",
  core: `
Before you act, pay 1 Focus for each thing you wake: the floor, a wall, a tree, an animal, a chair. It’s 1 Resolve for a spirit or whatever’s left here of someone who died. You need to see or touch it. It’s your listener for the scene. You can have 3 awake at once. It talks (you do the voice), it’s honest about what it saw, and it can move, but it never does anything till you ask.

**When you attack, ask instead of swinging.** Roll Attune or Presence, out to long range. Your listeners are your weapon, so this is your list (you can still buy Make room and Open up):

- **A hit** sets off one of them, for 1 damage.
- **Each step** sets off one more, for 1 damage.
- Each goes off once a roll, and you choose who it goes for: anyone here you beat. If they go for more than one foe, count your steps off the one you beat by least.

They don’t get turns of their own. You ask once, and everything you’ve set off goes at the same time.

**When a foe goes for one:** Roll to save it, like defending yourself. Fail and it breaks or bolts for the scene. Nobody can hurt the dead.

**What you can’t wake:** people, or anything someone else is holding or wearing.
`.trim(),
  example: "Dorrie pays 3 Focus for 3 listeners: the tavern floor, the back wall and the dog by the fire. Dorrie’s Attune is 3. A captain (challenge 4) rolled a 5 and a guard (challenge 2) rolled a 4. Dorrie asks, and rolls a 14. The captain’s 1 above, so it’s 14 against 8: a hit and 2 steps, enough for all 3. Dorrie’s 1 above the guard, so that’s 17 against 4. The floorboards snap up under the captain, the dog’s got the captain’s sleeve, and the wall drops a shelf on the guard. 2 damage to the captain and 1 to the guard. Out in the woods it’d be the roots and the branches.",
  outside: "Cases and dukes have hits too, so your steps set off any listener who knows something. A door knows how somebody walked, not their name. The dead can’t remember their last hour.",
  limit: "For one roll, everything you can see is awake for free, over your limit.",
  perPick: "1 more listener awake at once with each pick after your 1st, so 11 at your 9th.",
  start: "It’s coming with me. It’s free, and you’ll always have one listener awake.",
  nums: { awake: 3, whole: 3 },
  list: { name: "Your listeners", where: "Anyone you beat, out to long range. A hit sets off 1 of them.", base: 1, buys: [["Another one goes off",1,1,1,"1 damage, to anyone here you beat."]] },
  unlocks: [
    { at: 1, name: "Wake", text: "Pay 1 Focus for each thing you wake. When you attack you ask them, and they all go at the same time." },
    { at: 3, name: "Not in my house", text: "Once a round, when you beat an attack, each step sets off a listener on whoever threw it. And any listener can trip a foe or shove it a band instead of hurting it." },
    { at: 5, name: "The place itself", text: "Pay 3 Focus to wake a whole house, wood or ship. It counts as 3 listeners (the floor, the walls and the roof, say), can’t be broken, and knows where everyone in it is." },
    { at: 7, name: "The one beside it", text: "Every point you pay to wake listeners wakes 2 instead of 1. A whole place still costs 3." },
    { at: 9, name: "Straight through", text: "Each step can set off 2 different listeners." },
  ],
  aura: [
    { name: "It was there", did: "Something here saw the worst thing they ever did.", text: "Something here saw the worst thing your target ever did, and it wakes for free. You make up what it saw, and the GM can bend it to fit. In a fight they lose their next action. Out of one, they’ll do you a favour to keep it quiet." },
  ],
  menu: [
    { key: "it-knows-the-job", skill: "agility", name: "It knows the job", did: "I wake it, and it knows the job.", cost: "2 Focus", pay: { focus: 2 }, text: "Wake a tool or weapon someone was brilliant with. For the scene it does one thing they could do with it, in your hands. The skill it fits goes up by 1 while you hold it, and its pool goes up by 1 for the scene. One tool at a time." },
    { key: "what-it-was-before", skill: "attune", name: "What it was before", did: "I remind it what it was before.", cost: "2 Focus", pay: { focus: 2 }, text: "For the scene, a thing’s what it was before someone made it. A table’s a tree, a chain’s a lump of ore. Nothing bigger than a cart, or in someone’s hands." },
    { key: "an-old-grudge", skill: "insight", name: "An old grudge", did: "I wake whatever’s been waiting for this.", cost: "2 Focus", pay: { focus: 2 }, text: "Wake whatever’s waited longest to get back at this foe, like a stair they’ve kicked for years. When it goes off on them, it does 2 damage instead of 1." },
    { key: "one-last-go", skill: "might", name: "One last go", cost: "free, once a roll", hint: "It’s waiting for you once you’ve hit something.", text: "Once a roll, a listener you set off does 2 damage instead of 1, then it’s broken or gone. A whole place can’t do this." },
    { key: "pass-me-along", skill: "agility", name: "Pass me along", did: "They hand me from one to the next.", cost: "1 Focus", pay: { focus: 1 }, text: "On your turn, for no action, your listeners hand you from any one to any other. The chandelier catches you, the stool’s already under you. Bring a friend." },
    { key: "its-coming-with-me", skill: "presence", name: "It’s coming with me", cost: "always on", on: true, text: "One listener, like a kettle with opinions, stays awake for free and travels with you. It counts towards your limit, and you can have a bond with it. Break it and it’s back after a rest, complaining." },
    { key: "on-good-terms", skill: "insight", name: "On good terms", did: "I have a word, and we’re on good terms.", cost: "2 Focus", pay: { focus: 2 }, out: true, text: "Have a word with one kind of thing, like guard dogs, doors or brambles. For the scene none of them will hurt you or stand in your way, unless a foe’s using it." },
    { key: "it-wants-to-go-home", skill: "perceive", name: "It wants to go home", did: "I ask it who it misses.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "Ask a thing who it misses: its maker, its owner or whoever lost it. It pulls you to them, however far." },
    { key: "when-nobodys-looking", skill: "insight", name: "When nobody’s looking", did: "I ask their boots.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "Ask someone’s boots, once they’re off, what their owner’s like alone. Write it as a bond line in Yours, even if you’ve never met. Hold 1 like this at a time. You can’t use it for a Last ask, or rub it out to pay for anything." },
    { key: "one-more-minute", skill: "channel", name: "One more minute", did: "I catch them before they go up.", cost: "2 Resolve", pay: { resolve: 2 }, out: true, text: "You catch someone who died today before they go up. They sit up for a minute, knowing they’re dead. Anyone can hold their hand and talk." },
  ],
};
