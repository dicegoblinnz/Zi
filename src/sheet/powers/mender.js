// The Mender, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "mender",
  name: "Mender",
  slug: "mender",
  trial: true,
  pool: "resolve",
  runs: "Resolve",
  tracks: "The circle: who’s in it, and who was in the middle last round",
  line: "You link the crew, share out what hurts, and choose who gets everyone’s strength.",
  abnu: "Links between people pass strength, and they pass harm too. The Queen used hers to take people’s strength for herself. You ask first. A wound can’t be moved once it’s there, but a circle can share a blow as it lands. You’d find it among the Etweil, where some spit in the cauldron every day so everyone’s got a bit of everyone.",
  coreName: "The circle",
  core: `
You and whoever you link are the circle, for the scene.

- **Link a friend, 1 Resolve each:** anyone willing that you can see.
- **Link a foe, 1 Resolve:** when you hit it.
- **Share the hurt:** whoever’s hit splits the damage around the circle and says who takes what, but everyone takes 1 before anyone takes 2. A linked foe takes 1 of it, once a round.
- **Lend your strength:** each round, pick a friend or yourself to stand in the middle, never the same person twice running. Before one of their rolls, the rest can give them up to 2 points between them, from any pools. Each adds 1 step to the result and does nothing else.

If you hit Resolve 0, the circle snaps and everyone in it loses 1.

**Good to know:** Shared damage comes off the pool the blow was aimed at. Friends need pools to join, they can only be in one circle, and a share’s never split again. On your own, you can stand in the middle every round and give yourself the points.
`.trim(),
  example: "Dorrie links Bram and Isolde, then hits a champion (challenge 4) and links it too. Next round the champion rolls a 6, and Bram’s in the middle, swinging with Might 3. The champion’s 1 above, so it’s on 9. Isolde and Dorrie give 1 each. Bram rolls a 10, and those 2 steps make it 16. That’s 7 over, so 2 steps, and 3 damage with a sword. The champion hits Isolde for 3. Isolde, Bram and the champion take 1 each.",
  outside: "Whoever’s talking, climbing or holding up the bridge stands in the middle. Win a roll against the duke and you can link them, so their own insults sting them too.",
  limit: "For one roll, everyone else in the circle can give up to 3 points each.",
  perPick: "Write down one more name, starting with your first pick. A willing person you’ve named is free to link.",
  start: "Lend your hands. It’s easy to use. The first time Bram blocks a blow meant for Isolde, everyone gets what a circle’s for.",
  nums: { lend: 2, big: 5 },
  unlocks: [
    { at: 1, name: "The circle", text: "Link the crew, share out what hurts, and lend your strength to whoever’s in the middle." },
    { at: 3, name: "One set of eyes", text: "Your crew in the circle see and hear what each other does, and can talk without speaking. The Queen’s brother ran a whole unit like this." },
    { at: 5, name: "Long link", text: "Friends stay linked until you rest, however far apart they go. The crew in the sewers can give Isolde strength at the ball." },
    { at: 7, name: "Anything with a soul", text: "Once a scene, link one big thing for free, like an oak, a ship or a castle wall. It takes up to 5 of the damage before it cracks. It can stand in the middle too, and your points go to whoever’s rolling to hold it up." },
    { at: 9, name: "All or none", text: "While the circle holds, nobody in it is out, even with every pool on 0." },
  ],
  aura: [
    { name: "Your turn in the middle", did: "I drag it into the middle of us.", text: "Drag any foe you can see into the middle for this round, no roll. Any blow aimed at your circle hits that foe instead, until it’s taken as much damage as its challenge." },
  ],
  menu: [
    { key: "quicken", skill: "endure", name: "Quicken", did: "I give one of us their strength back.", cost: "2 Resolve", pay: { resolve: 2 }, text: "Someone in the circle gets one of their three recoveries right now, with no action, vice or aspiration needed. It still counts as that one for the scene." },
    { key: "lend-your-hands", skill: "agility", name: "Lend your hands", did: "Somebody else’s hands do the blocking.", cost: "1 Resolve", pay: { resolve: 1 }, text: "When one of you is attacked, someone else in the circle makes the defence roll with their own skill." },
    { key: "haul", skill: "might", name: "Haul", did: "I haul us all together.", cost: "1 Resolve", pay: { resolve: 1 }, text: "Pull on the circle. Everyone in it within long range, a linked foe too, gets dragged to whoever’s in the middle, even out of a pit." },
    { key: "let-it-snap", skill: "might", name: "Let it snap", did: "I let the circle snap.", cost: "1 Resolve", pay: { resolve: 1 }, text: "Break your own circle on purpose as you attack. Everyone in it loses 1, and your hit lands on every foe in close range of any of you, with 2 extra damage." },
    { key: "have-some-of-this", skill: "insight", name: "Have some of this", did: "I give them some of what’s wrong with us.", cost: "1 Resolve", pay: { resolve: 1 }, text: "Whatever’s wrong with one of you, like being drunk, poisoned or blind, a linked foe has it too, for as long as you do." },
    { key: "one-stride", skill: "agility", name: "One stride", did: "We move like one person.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "When you’re all sneaking, climbing or crossing a desert together, one of you rolls and it counts for everybody." },
    { key: "not-yet", skill: "endure", name: "Not yet", did: "I’ve got hold of them, and they’re not going yet.", cost: "2 Resolve", pay: { resolve: 2 }, out: true, text: "A dying person doesn’t die while you keep a hand on them. They can talk, and somebody can run for help." },
    { key: "long-night", skill: "reason", name: "Long night", cost: "in downtime", out: true, text: "By morning you’ve mended one thing a body could’ve mended in time, like a fever, a poison or a broken leg. One of you, healer or patient, gets nothing back from that rest." },
    { key: "let-them-feel-it", skill: "presence", name: "Let them feel it", did: "I let them feel it.", cost: "2 Resolve", pay: { resolve: 2 }, out: true, text: "Someone you’ve linked feels what another person in the circle has been through, like hunger or grief. They can’t bring themselves to harm that person this scene, unless one of you harms them first." },
    { key: "clean-hands", skill: "insight", name: "Clean hands", did: "Nobody in the circle can lie now.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "Nobody in the circle can lie to anyone else in it this scene, you included. They can still keep quiet. People will link hands with you just to close a deal." },
  ],
};
