// The Bulwark, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "bulwark",
  name: "Bulwark",
  slug: "bulwark",
  trial: true,
  pool: "stamina",
  runs: "Stamina (a little Resolve)",
  tracks: "The blows you’re carrying, and what each one weighs",
  line: "You catch blows meant for your friends, carry them around, then hit people with them.",
  abnu: "One way to fuel a huge feat is to turn force against itself: the river, the enemy’s own strike. You let the blow into your own body, and it stays there. You’d find it among Montia’s sailors, who’ve been hit by a lot of sea.",
  coreName: "Catch",
  core: `
When a blow comes at you, you can defend with Endure. Once a round, you can do it for someone beside you. Fail, and it hits you. Stop it, and you can pay 1 Stamina to catch it.

A caught blow weighs half the challenge of what threw it, rounded up. You can carry 4 weight at once. Any more, and your heaviest blow gets loose and lands on you: you take its weight.

When you land a hit, you can let go of a blow. It adds its weight in damage and lands how it came: a shove still shoves. Each extra blow in that hit costs 1 Stamina.

**Nobody swinging at you?** Stand beside whoever they’re after, or jump off a wall. A fall’s a blow too. Whatever you’re still carrying fades when the scene ends.
`.trim(),
  example: "A brute (challenge 3) rolls a 6 and swings at Isolde. Bram steps in with Endure 3, rolls an 8 and stops it. Bram pays 1 Stamina and carries that club blow, weight 2. Next round the brute rolls a 5. Bram swings with Might 2, so the brute’s 1 above and on 8. Bram rolls a 13. That’s 1 for the hit, 1 for a step on the hammer and 2 for the blow: 4 damage, and the brute goes flying.",
  outside: "Catch a runaway cart or a falling beam, then put it into a locked gate. Its weight comes off what’s in the way.",
  limit: "One blow you catch weighs its whole challenge. It doesn’t count towards what you can carry, so it can’t get loose.",
  perPick: "Each pick after the 1st lets you carry 1 more weight.",
  start: "Straight back. It works the moment somebody swings at you.",
  nums: { carry: 4 },
  unlocks: [
    { at: 1, name: "Catch", text: "Stop a blow and you can catch it for 1 Stamina. Let it go when you land a hit, and it adds its weight." },
    { at: 3, name: "Get there first", text: "Step in for anyone in close range. You’re beside them before it lands." },
    { at: 5, name: "Everyone behind you", text: "Stepping in covers everyone behind you with one roll: a wave, a blast, a falling roof. Fail, and it only hits you once. You can catch what was coming at each of them, and you pay for each." },
    { at: 7, name: "One free catch", text: "Once a round, catching a foe’s blow is free." },
    { at: 9, name: "Catch what gets through", text: "You can catch blows that get through, too. They hurt as normal, but you keep them." },
  ],
  aura: [
    { name: "All of you", did: "Everything in the room comes at me.", text: "Until the end of your next action, every blow in the scene comes at you. You roll for each, but catching is free, and nothing gets loose until that action’s done." },
  ],
  menu: [
    { key: "straight-back", skill: "might", name: "Straight back", cost: "1 Stamina", pay: { stamina: 1 }, hint: "It’s there on every blow you’re carrying.", text: "The moment you catch a blow, it goes back into whoever threw it. They take its weight. No roll and no action." },
    { key: "hand-it-on", skill: "presence", name: "Hand it on", cost: "1 Stamina", pay: { stamina: 1 }, hint: "It’s there on every blow you’re carrying.", text: "Put a blow into a friend you touch, with no action. They can let it go with any hit they land this scene." },
    { key: "clap", skill: "might", name: "Clap", did: "I clap a blow out between my hands.", cost: "2 Stamina", pay: { stamina: 2 }, text: "Use your action to let a blow go between your hands. Roll Might once against every foe in close range. Any you hit take its weight, or 2 if that’s more, and fly back a band." },
    { key: "through-the-floor", skill: "perceive", name: "Through the floor", did: "I send a blow through the floor.", cost: "1 Stamina", pay: { stamina: 1 }, text: "Send a blow through what you’re standing on. It comes up anywhere that thing reaches, like the far end of a bridge. Roll to hit as usual." },
    { key: "hold-the-gap", skill: "endure", name: "Hold the gap", did: "Nobody’s getting past me.", cost: "2 Stamina", pay: { stamina: 2 }, text: "Stand in a doorway or on a bridge. This scene, nobody gets past while you’re there." },
    { key: "save-it-for-later", skill: "endure", name: "Save it for later", cost: "free", hint: "Pick which one you’re keeping, with your blows.", text: "When a scene ends, keep one blow you’re carrying for as long as you like. It still counts towards what you can carry." },
    { key: "catch-a-word", skill: "presence", name: "Catch a word", cost: "1 Resolve", pay: { resolve: 1 }, hint: "It’s waiting for you once you’ve stopped something with Presence.", out: true, text: "Catch a threat, an insult or a wave of fear with Presence, and pay this instead of Stamina. Let it go in an argument, and its weight comes off their hits." },
    { key: "put-it-on-me", skill: "presence", name: "Put it on me", did: "I say it was me.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "When a friend’s blamed for something, say it was you. They blame you instead, and any bond line from it goes in your Theirs column." },
    { key: "hold-it-up", skill: "endure", name: "Hold it up", did: "I get under it and hold it up.", cost: "1 Stamina", pay: { stamina: 1 }, out: true, text: "Get under a roof, a gate or a bridge full of people. It stays up, however heavy, with no roll. Pay 1 Stamina again each round. You can’t do anything else." },
    { key: "keep-it-rolling", skill: "reason", name: "Keep it rolling", did: "I put a blow into it, and it runs.", cost: "1 Stamina", pay: { stamina: 1 }, out: true, text: "Let a blow go into a cart, a ship or a mill, and it runs on that all day." },
  ],
};
