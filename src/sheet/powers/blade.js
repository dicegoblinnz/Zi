// The Blade, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "blade",
  name: "Blade",
  slug: "blade",
  trial: true,
  pool: "stamina",
  runs: "Stamina",
  tracks: "Which techniques are in your chain (tick them off)",
  line: "Use a different move each time, then finish with one blow that does all of them again.",
  abnu: "What you know settles in your soul like a habit, so a move you’ve done ten thousand times needs no thought. About one soul in ten has lived before, and some of them just know a move nobody taught them. You’d find it in Echily, where everyone wants to be remembered as the best at something. It doesn’t need a sword: wrestlers, archers and dancers all do it.",
  coreName: "The chain",
  core: `
Write 4 techniques: a name and how it moves you, them or something they’re holding.

Use one on a physical action or defence. If it works, the move happens too and it’s a link, used up for this chain. Pay 1 Stamina to fit 2 into one roll.

Then call a finisher, an action without a technique. After you roll, each link adds 1 step to it. If it lands, each link does 1 damage and its move happens again, in order.

A finisher ends the chain, hit or miss. So does losing 4 or more to one hit.

**Limits:** A technique moves things one band at most and does no damage itself. The chain ends with the scene, and you can’t build one when nothing’s at stake.
`.trim(),
  example: "Ash has Agility 3 against a challenge 3 foe, who rolled a 3. Ash pays 1 Stamina for *Low Door* (I slide in behind them) and *Quiet Hands* (I take what they’re holding), and rolls a 10. That’s 7 over: 2 steps, so 3 damage with a sword, and 2 links. Then Ash dodges with *Spilled Cup* (I tip them over). 3 links. Next round the foe rolls an 8. The finisher rolls a 6, a miss. The 3 links make it 15: 1 for the hit, 3 for the links and 2 for the 2 steps. That’s 6 damage, and all three moves happen again.",
  outside: "Chases, climbs, dances and break-ins all build a chain. The finisher’s damage comes off the hits of whatever’s in your way.",
  limit: "Add 3 links to one finisher, made up on the spot.",
  perPick: "Each pick after the 1st gives you 1 more technique.",
  start: "Whatever’s here. It’s free, and every room’s got something in it.",
  nums: { techniques: 4, breaks: 4, limit: 3 },
  unlocks: [
    { at: 1, name: "The chain", text: "Every technique that works is a link. Then call a finisher, and all of them happen again." },
    { at: 3, name: "Split your finisher", text: "Each link can go on a different foe in close range, with its move, its step and its damage. It’s one d20, and each foe gets the links you gave it." },
    { at: 5, name: "Harder to break", text: "Losing 4 or more to one hit only costs you your last link. And a friend can land your finisher for you: their action, their roll, your links." },
    { at: 7, name: "Big things", text: "Your techniques can move big things: a cart, a falling mast, anything up to a house." },
    { at: 9, name: "Still there", text: "Once a scene, your chain is still there after a finisher." },
  ],
  aura: [
    { name: "Mine now", did: "I do it straight back to them.", text: "When a foe does something physical in front of you, spend your Aura to do it straight back. It doesn’t use your action, and it’s a new link. Name it, and swap out an old technique if you want to keep it." },
  ],
  menu: [
    { key: "already-cut", skill: "agility", name: "Already cut", did: "It’s cut already, and they don’t know it.", cost: "1 Stamina", pay: { stamina: 1 }, text: "Hold back the damage from a hit. Nobody notices, not even who you hit. It lands when you say, any time this scene. Ropes and hinges too." },
    { key: "through", skill: "might", name: "Through", did: "My blow goes straight through.", cost: "1 Stamina", pay: { stamina: 1 }, text: "Your blow passes through a wall, a shield or a hostage without a mark, and hits what’s behind it." },
    { key: "last-word", skill: "presence", name: "Last word", cost: "2 Stamina", pay: { stamina: 2 }, hint: "It’s waiting for you once you’ve stopped a blow.", text: "Use your finisher on a defence. Beat the attack, and the attacker takes all of it, your weapon’s spends and your links too." },
    { key: "after-you", skill: "agility", name: "After you", did: "I send it past me into somebody else.", cost: "1 Stamina", pay: { stamina: 1 }, text: "When you beat an attack, send it into someone or something beside you. If your roll beats them too, they take 1, plus 1 for each step, up to 3 more. The attacker takes none of it." },
    { key: "whatevers-here", skill: "perceive", name: "Whatever’s here", on: true, cost: "always on", text: "A thing you grab from the scene, like a ladder or a soup pot, is one more technique. Each thing works once a chain." },
    { key: "cut-the-fire", skill: "channel", name: "Cut the fire", did: "I cut something that isn’t solid.", cost: "2 Stamina", pay: { stamina: 2 }, text: "For the scene, your blows land on things that aren’t solid: flame, a wave, a spell on its way to a friend. Beat it (or whoever cast it, if it’s a spell) and it falls in two." },
    { key: "a-hair-short", skill: "insight", name: "A hair short", did: "I stop at the skin.", cost: "2 Stamina", pay: { stamina: 2 }, text: "When your finisher would put someone out, stop at the skin instead. They yield, and nobody weaker than you who saw it will fight you this scene, unless you start it." },
    { key: "talk-with-your-hands", skill: "presence", name: "Talk with your hands", did: "We talk with our hands.", cost: "1 Stamina", pay: { stamina: 1 }, out: true, text: "Get someone to spar, dance or arm-wrestle. You each ask one question, and neither of you can lie. Once a session with each person, and the first time, write a bond line about it." },
    { key: "take-a-student", skill: "reason", name: "Take a student", cost: "in downtime", out: true, text: "In downtime, teach someone one of your techniques. You can walk in wherever they live or work, and they’ll tell you what goes on there. One student at a time." },
    { key: "known-for-it", skill: "presence", name: "Known for it", did: "Somebody here’s heard of me.", cost: "once a session", once: "session", out: true, text: "Once a session, say someone here knows you by one of your techniques. The GM says if they admire you or want to beat you. Either way, they’ll see you." },
  ],
};
