// The Seeker, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "seeker",
  name: "Seeker",
  slug: "seeker",
  trial: true,
  pool: "focus",
  runs: "Focus",
  tracks: "Your files, with up to 3 sentences on each",
  line: "You work out what makes a thing tick, say it out loud, and from then on it’s true.",
  abnu: "You can only bend what you truly understand. Name exactly how a thing works, and your soul has hold of it there. Souls can pass each other strength or pain, but never what they know, so you’ve got to say it out loud. You’d find Seekers in Ezkin schools, on the edge of an Alystarian court, or at home with the curtains shut.",
  coreName: "The file",
  core: `
Use your action to study something. Say what gave it away and roll a Mind skill against it. If it works, finish one of these sentences about it, plus 1 more for every 2 steps. You make up the ending, and it’s true from then on. No sentence can stop it acting altogether.

- **It always...** The GM plays it that way.
- **It can’t...** Attack in a way that uses this, and a miss gives the GM no steps.
- **It needs...** Once a round, someone going for that gets 2 more steps.

Got all three? Once a scene, pay 2 Focus and write its next action. Say what it does, and it does it. If that hurts it, it takes 3.
`.trim(),
  example: "“Burnt sleeves,” says Dorrie about a raider, and beats it by 6. That’s 2 steps, so two sentences: it always goes for whoever’s holding the fire, and it needs its one good knee. Bram swings at the knee and beats it by 5: 1 step, plus 2, so 3 to spend. Next round Dorrie studies it again: it can’t stop once it’s running. Then Dorrie pays 2 Focus, and it charges at Bram’s torch, straight off the quarry edge, and takes 3.",
  outside: "File a lock, a duke, or a killer you’ve never met from the room they left. Each sentence needs somewhere new to look or someone new to ask. If the GM knows the real answer, they swap in something true that’s just as useful.",
  limit: "The next action you write is its whole round, even for a boss that acts three times.",
  perPick: "You start with room for 2 files, and they last until you replace them. Each pick after the 1st gives room for 1 more, and it comes with two true sentences about anyone or anything you’ve heard of.",
  start: "Hit it there. In round 1 you hurt it just by being right.",
  nums: { files: 2, needs: 2, write: 2, hurt: 3 },
  buys: [
    { key: "sentence", at: 3, any: true, most: 4, name: "Finish a sentence", steps: 2, text: "About what you’re up against, whatever you’re rolling." },
  ],
  unlocks: [
    { at: 1, name: "The file", text: "Study something and finish a sentence about it, and it’s true from then on." },
    { at: 3, name: "Learn as you go", text: "Spend 2 steps from any of your rolls against it to finish a sentence, attacking or defending." },
    { at: 5, name: "It’s hiding", text: "A 4th sentence, **It’s hiding...** The GM finishes this one. The first time it uses that against any of you, it doesn’t work." },
    { at: 7, name: "Write their day", text: "Writing what it does next costs no Focus. Out of a fight, you can write how their whole day goes tomorrow." },
    { at: 9, name: "At first sight", text: "The first time you see anyone or anything, finish one sentence about it for free." },
  ],
  aura: [
    { name: "That’s all of it", did: "I say all of it, and I’m right.", text: "Finish all three sentences about anything in front of you. No roll, no action." },
  ],
  menu: [
    { key: "hit-it-there", skill: "perceive", name: "Hit it there", did: "I say where, and it lands.", cost: "1 Focus", pay: { focus: 1 }, text: "When your study works, it also does 1 damage, plus 1 for every step you don’t spend on a sentence, up to 3 more. You land it, or a friend in reach does, without using their action." },
    { key: "long-shot", skill: "reason", name: "Long shot", did: "I say it before I know it.", cost: "once a scene", once: "scene", text: "Say two sentences before you roll to study. If it works, both are true. If it doesn’t, the GM finishes one about you, and that’s true for the scene." },
    { key: "same-breed", skill: "reason", name: "Same breed", did: "They’re all the same breed.", cost: "2 Focus", pay: { focus: 2 }, text: "For the scene, a file covers everyone of that kind here. You still only write one foe’s action." },
    { key: "prove-me-wrong", skill: "presence", name: "Prove me wrong", did: "I tell it what it is, and it has to prove me wrong.", cost: "2 Focus", pay: { focus: 2 }, text: "Say one of its sentences to its face. It has to spend its next action showing you’re wrong. Once a scene on each target." },
    { key: "talk-them-through-it", skill: "presence", name: "Talk them through it", did: "I talk them through it.", cost: "1 Focus", pay: { focus: 1 }, text: "A friend who can hear you uses one of your Mind skills for one roll against something you’ve got a sentence about." },
    { key: "you-always", skill: "insight", name: "You always", did: "I tell them what they always do.", cost: "2 Focus", pay: { focus: 2 }, text: "Finish “You always...” about a friend, from something you’ve seen. Once this scene, when they do it and miss, it works anyway." },
    { key: "tell-everyone", skill: "presence", name: "Tell everyone", did: "I tell everyone.", cost: "2 Focus", pay: { focus: 2 }, out: true, text: "Say one of its sentences to a crowd. They can tell it’s true, and they act on it." },
    { key: "loophole", skill: "reason", name: "Loophole", did: "I find the gap in it.", cost: "2 Focus", pay: { focus: 2 }, out: true, text: "Read any law, contract, order or custom, and say where the gap is for what you’re trying to do. It works once." },
    { key: "what-ties-them", skill: "insight", name: "What ties them", did: "I see what ties them together.", cost: "2 Focus, once a scene", pay: { focus: 2 }, once: "scene", out: true, text: "Once a scene, name two people, places or things and say how they’re connected. You’re right, or the GM tells you the real answer." },
    { key: "made-for-it", skill: "agility", name: "Made for it", cost: "in downtime", out: true, text: "Build one thing around one sentence, like a key or a net. Its first use on that target works with 3 steps, no roll. One ready at a time." },
  ],
};
