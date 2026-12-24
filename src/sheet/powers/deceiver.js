// The Deceiver, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "deceiver",
  name: "Deceiver",
  slug: "deceiver",
  trial: true,
  pool: "focus",
  runs: "Focus",
  tracks: "Your lies, up to 3, and the steps left on each",
  line: "You tell a lie, they act on it, and you talk fast to keep it standing.",
  abnu: "You put a bit of your soul in someone’s mind, and it says something that isn’t true. A mind pushes back harder than anything, so you go in through a crack: fear, grief, exhaustion or trust. You don’t need words. A wolf gets the smell of smoke and a picture of its den burning, and it runs.",
  coreName: "The lie",
  core: `
Use your action to tell someone a lie, and roll, usually Presence. If it works, they act on it, and whatever they’d announced changes to suit.

**What it costs:**
- **1 Focus** if they’d have to go and check: “your captain sold you out”.
- **2 Focus** if their own eyes say no: “that’s not a door”.
- **3 Focus** if it’s about them: “you work for me”.
- **1 more** if they’re calm, unhurt and wary.

**Keeping it going:** The steps you rolled stay on the lie and do no damage. Once a round, if something doesn’t fit, the GM says “hang on”. Explain it away out loud and use up 1 of those steps, or 1 Focus if you’re out.

**When it breaks:**
- No answer, or nothing to pay with, and it breaks. They won’t believe you again this scene.
- If they swing at something that isn’t there, it breaks too, and the next hit on them does 2 more.

**Good to know:** Nobody stronger than you gives up or leaves over a lie, and other players’ characters never fall for one.
`.trim(),
  example: "“Your captain sold you out,” Dorrie tells a bleeding guard, for 1 Focus. The guard’s challenge 2 and rolled a 6. Dorrie’s Presence is 3, so that’s 1 above. Dorrie rolls a 10 and adds 3: 13, so 2 steps. The guard goes for the captain (challenge 3), who only rolled a 2. Even with 3 for being 1 above the guard, that’s 5 against 6, so the blow lands for 1. GM: “Hang on, the captain’s calling for help.” Dorrie: “That’s the signal to kill you.” That uses 1 step, and the lie holds.",
  outside: "The duke remembers a promise they never made. Like any lie, it fades when the scene ends.",
  limit: "This lie takes in everyone who can see or hear you. Roll once and compare with each of them.",
  perPick: "Each pick gives you 1 false name. When a lie breaks, you can blame it on one of your names. You lose the name, and they’ll still believe you. A new name takes downtime.",
  start: "Look behind you. It saves your skin, and you say where the blow goes.",
  nums: { lies: 3, break: 2 },
  list: { name: "A lie", where: "What you roll stays on the lie and does no damage.", base: 0, buys: [] },
  unlocks: [
    { at: 1, name: "The lie", text: "Tell a lie with your action. If it works they act on it, and you talk fast to keep it standing." },
    { at: 3, name: "The truth hurts", text: "When a lie breaks, or you drop it, it does 1 damage for each Focus you put in." },
    { at: 5, name: "House of cards", text: "Another lie to someone who already believes one costs 1 Focus, whatever its size. When one breaks, they all do." },
    { at: 7, name: "It spreads", text: "Each round, one more person nearby believes the lie, if they’re no tougher than the first." },
    { at: 9, name: "That’s how it happened", text: "A lie still standing when the scene ends can stay for good. Your Focus maximum is 1 lower while it does." },
  ],
  aura: [
    { name: "True all along", did: "It was true all along.", text: "Pick a lie you’ve got going. It was true the whole time, and even you didn’t know. It can’t break now. You can’t pick one that everyone here can see is wrong." },
  ],
  menu: [
    { key: "look-behind-you", skill: "agility", name: "Look behind you", cost: "the lie’s cost", hint: "Put a lie on your roll when something’s coming at you.", text: "Tell a lie as your defence roll. If it works, the blow goes wherever the lie sends it." },
    { key: "two-stories", skill: "insight", name: "Two stories", did: "I tell them each a different story.", cost: "1 more Focus", pay: { focus: 1 }, text: "Tell two people different lies with one roll, for the bigger one’s cost plus 1." },
    { key: "pin-it-on-them", skill: "reason", name: "Pin it on them", did: "I pin it on somebody else.", cost: "2 Focus", pay: { focus: 2 }, text: "Right after you or a friend does something, everyone watching is sure it was whoever you say. Roll once, as Hitting an area." },
    { key: "youre-on-fire", skill: "channel", name: "You’re on fire", did: "I tell them they’re on fire.", cost: "3 Focus", pay: { focus: 3 }, text: "There’s no fire, but it hurts like one. They take 2 damage at the end of each round they believe it. One person at a time." },
    { key: "play-dead", skill: "endure", name: "Play dead", did: "I go down and I stay down.", cost: "1 Focus", pay: { focus: 1 }, text: "When you’re hit, everyone thinks it finished you, no roll or action needed. Nobody goes for you until you act, and your first blow does 2 more damage." },
    { key: "im-fine", skill: "endure", name: "I’m fine", did: "I tell myself I’m fine.", cost: "1 Focus", pay: { focus: 1 }, text: "Lie to yourself, or a friend who lets you in. This scene, a pool on 0 doesn’t hold you back. All three on 0 still drops you." },
    { key: "takes-one-to-know-one", skill: "insight", name: "Takes one to know one", on: true, cost: "always on", out: true, text: "The GM tells you when someone lies to you. Pay 1 Focus and you know what they’re covering up." },
    { key: "it-says-so-here", skill: "reason", name: "It says so here", did: "It says whatever I tell them it says.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "A scrap of paper reads as whatever you say to whoever picks it up: a pass, a death warrant, a letter from home. It lasts until you next rest." },
    { key: "your-idea", skill: "presence", name: "Your idea", did: "I let them think it was their idea.", cost: "2 Focus", pay: { focus: 2 }, out: true, text: "Leave someone with a plan they’re sure is their own, and they act on it within a day. Roll as for a lie." },
    { key: "still-there", skill: "attune", name: "Still there", did: "They’re all sure it never left.", cost: "2 Focus", pay: { focus: 2 }, out: true, text: "Take someone or something away, and until sunrise everyone in the building is sure it never left. Guards keep checking the empty cell. Roll as for a lie, against the toughest one there." },
  ],
};
