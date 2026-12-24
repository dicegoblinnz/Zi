// The Scribe, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "scribe",
  name: "Scribe",
  slug: "scribe",
  trial: true,
  pool: "resolve",
  runs: "Resolve",
  tracks: "Your lines, and the Resolve in each",
  line: "You write what’s going to happen, then wait for somebody to set it off.",
  abnu: "A change fades when you let go, unless you leave some of your soul in the thing. You leave yours as writing, in clay or ink or stitching. You’d find Scribes in the Empire, where your word is your bond.",
  coreName: "When and then",
  core: `
Write a line on something you touch, or on someone willing. A line has two halves: when this happens, then that happens. Writing one takes your action, or 1 step of a hit that touches the thing.

- **The when** is anything you’d see or hear if you stood there.
- **The then** happens once, straight away, and the thing you wrote on does it. If that stops a blow, the foe loses that action.

Pay 1 to 3 Resolve. Your Resolve maximum also drops by that much, until the line goes off or you rub it out (from anywhere).

**What you pay is how strong the then is:**
- **1, one hand:** grab a wrist, snuff a lamp, or do a normal hit.
- **2, one strong body:** throw someone a band, hold a door shut, or do a normal hit plus 2 damage.
- **3, ten people:** drop a ceiling, stop a ram, or do a normal hit plus 2 damage to everyone in close range.

If someone would fight it, roll Channel against them as it goes off. Up to 3 steps do 1 damage each. A thing holds one line at a time, and only one line a round can go off on each foe.
`.trim(),
  example: "Ash has Channel 3 and Resolve 7. A brute (challenge 3) winds up at Bram, so Ash writes on Bram’s shield: “When the brute hits this, the brute goes flying.” That’s 2 Resolve, so Ash’s Resolve and maximum are both 5. The swing comes with the brute on a 3, and Ash rolls a 10. That’s 7 over, so 2 steps. The brute flies back a band and takes 2. Bram’s fine, and Ash’s maximum goes back to 7 (the points don’t).",
  outside: "A letter burns when the wrong person opens it. You feel a line go off, wherever you are.",
  limit: "The then goes up a size for free, and a 3 does what a landslide could.",
  perPick: "Your Resolve maximum goes up by 1.",
  start: "Blank line. There’s no guessing what’s coming, because whoever holds it picks the moment.",
  nums: { most: 3 },
  buys: [
    { key: "write", stop: false, name: "Write a line on it", steps: 1, text: "On what you’ve just hit. The line still costs its Resolve, so write it with your power." },
  ],
  unlocks: [
    { at: 1, name: "When and then", text: "Write a line with a when and a then. When the one happens, the thing you wrote on does the other." },
    { at: 3, name: "Rolled seal", text: "When a line goes off, pay its Resolve again and it stays." },
    { at: 5, name: "Long hand", text: "Press lines on anything you can see." },
    { at: 7, name: "Under the skin", text: "Press a line on someone unwilling, with a Channel roll. Their body does the then: a hand opens, or they shout the truth." },
    { at: 9, name: "The law", text: "Once a scene, spend your action and 3 Resolve to press a line on a whole market square. The then is one hand big and hits everyone who sets it off, once a round each, you included, until the scene ends. Roll Channel once and keep that roll. Anyone who beats it can ignore it for that round." },
  ],
  aura: [
    { name: "Every last line", did: "Every line I’ve written goes off.", text: "As many of your lines as you like go off this instant, wherever they are. One Channel roll covers the lot, and up to 3 can catch the same foe (steps count once)." },
  ],
  menuIntro: "Anything that costs 1 more goes on top of the line’s cost. Get up, Read me and Write it all down lower your maximum like any line.",
  menu: [
    { key: "one-word", skill: "channel", name: "One word", did: "I press one word on it.", cost: "1 Resolve", pay: { resolve: 1 }, text: "Skip the when. Press one word on a thing and it’s that until the round ends. Heavy on a raised axe, Loud on a guard’s boots." },
    { key: "blank-line", skill: "presence", name: "Blank line", cost: "1 more Resolve", hint: "Pick it when you write the line.", text: "Leave the when empty. Whoever’s holding the thing says when." },
    { key: "cross-it-out", skill: "reason", name: "Cross it out", did: "I cross half of it out.", cost: "1 Resolve", pay: { resolve: 1 }, text: "Once a round, change either half of a line from anywhere, no action." },
    { key: "split-line", skill: "attune", name: "Split line", cost: "1 more Resolve", hint: "Pick it when you write the line.", text: "The when goes on one thing and the then on another, any distance apart. The vault opens and your cup cracks." },
    { key: "write-it-big", skill: "presence", name: "Write it big", cost: "1 more Resolve", hint: "Pick it when you write the line.", text: "Put the line where everyone can read it. Nobody weaker than you dares set it off, but in a fight that only holds them for a round. When somebody does set it off, the then goes up a size, to 3 at most." },
    { key: "get-up", skill: "endure", name: "Get up", did: "I press it on a friend, for when they drop.", cost: "3 Resolve", pay: { resolve: 3 }, holds: ["They’d be out of the scene", "They stand up with 2 in one pool"], text: "Press this on a friend. When they’d be out of the scene, they stand up with 2 in one pool. Once a scene each." },
    { key: "read-me", skill: "insight", name: "Read me", did: "I write it for whoever reads it.", cost: "2 Resolve", pay: { resolve: 2 }, holds: ["Somebody reads it", "It happens inside the reader"], out: true, text: "Reading this line lets you in, so the then happens inside the reader: for a few minutes they weep, or forget why they came. It stays until you rub it out." },
    { key: "rewrite-theirs", skill: "channel", name: "Rewrite theirs", did: "I change one word of theirs.", cost: "2 Resolve", pay: { resolve: 2 }, out: true, text: "Roll Channel against whoever left magic in a thing, and change one word of it. The ward that burns thieves burns guards." },
    { key: "take-an-impression", skill: "agility", name: "Take an impression", did: "I press the clay and lift out a copy.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "Press clay over something hand-sized and lift out a copy. The key turns, or the signet passes, for the scene." },
    { key: "write-it-all-down", skill: "perceive", name: "Write it all down", did: "I leave a blank page to listen.", cost: "1 Resolve", pay: { resolve: 1 }, holds: ["Somebody talks in the room", "The page writes it down"], out: true, text: "A blank page takes down everything said in a room and who said it, until you pick it up." },
  ],
};
