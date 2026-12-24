// The Singer, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "singer",
  name: "Singer",
  slug: "singer",
  trial: true,
  pool: "resolve",
  runs: "Resolve",
  tracks: "Your song: 3 verses in order, and which one you’re on",
  line: "Your song changes what everyone can do each round, and the crew plans around what’s coming.",
  abnu: "A voice reaches everyone who can hear it, and listening is letting it in. You find the note a room shares and lean on it, and bodies follow before anyone’s thought. You’d find it where people already move together, like rowers in Montia or a marching column in the Empire.",
  coreName: "The song",
  core: `
**Start singing, 2 Resolve:** put 3 verses you know in order. The first one starts now. While a verse plays, everyone who can hear it lives by it, friend or foe. You still act as normal.

- **It turns:** each round, once the telegraphs are out, the next verse takes over. After the last one it goes back to the first.
- **Change it, 1 Resolve:** as it turns, hold the verse you’re on, skip one or swap one in.
- **Clean run:** get to your last verse without changing anything, and another verse you know plays along with it.
- **Shake it off:** a friend can ignore a verse for the round by losing 1 from any pool. A foe stronger than you can do it by losing 1 hit.

**The verses.** You start with any 4.
- **March:** everyone can move twice, and nothing can hold them.
- **Still:** nobody can leave the spot they’re in.
- **Lull:** anyone who attacks takes 1 damage first.
- **Eyes on me:** every foe goes for you, and nobody watches your friends.
- **Bare:** nobody can hide or lie, and disguises slip.
- **Drums:** every blow that lands throws whoever it hits back one band.
- **Loud:** nobody hears anything but you. No orders, no alarm.
- **As one:** anyone can hand up to 3 of the steps they earn to the next friend who hits.
`.trim(),
  example: "Ash sings March, Still, Drums. Round 1 is March, so Bram crosses the yard. Round 2 is Still, so the archers can’t back away. Round 3 is Drums, and Ash hasn’t changed a thing, so As one plays too. Isolde earns 2 steps and hands them on. Bram’s Might is 3, the same as the captain’s challenge, so it’s die against die. The captain rolled a 3 and Bram rolls a 7. That’s 1 step, and Isolde’s 2 make it 3. Bram buys both cuts on the sword for 3 damage and has 1 step left, and the captain’s thrown a band.",
  outside: "The song turns each time someone rolls. Lull calms a riot, and Loud covers a break-in.",
  limit: "This verse reaches everyone for a mile, and nobody can shake it off.",
  perPick: "Learn 1 more verse after your first pick. Once you know all 8, write your own with the GM.",
  start: "Their mouth, your words. It’s one sentence, and you get to pick what the captain says.",
  nums: { start: 4, song: 3, price: 2, change: 1 },
  unlocks: [
    { at: 1, name: "The song", text: "Pay 2 Resolve and put 3 verses in order. Everyone who can hear lives by the one that’s playing." },
    { at: 3, name: "Not for you", text: "Each turn, pick one person the song doesn’t touch." },
    { at: 5, name: "Everyone joins in", text: "After a clean run, pick anyone who heard the whole song, and roll Presence against them. If they’re weaker than you and you beat them, they drop what they’re doing and sing. Anyone stronger only loses their next action. They keep at it, round after round, until the song stops or someone hurts them." },
    { at: 7, name: "Stuck in their heads", text: "The song keeps turning for the scene, even if you leave or drop." },
    { at: 9, name: "All together", text: "Once a scene, on a clean run, every friend who can hear takes an extra action." },
  ],
  aura: [
    { name: "Every verse at once", did: "I sing every verse I know at once.", text: "Every verse you know plays at once for this round, even if you weren’t singing. You choose which ones touch your friends, and which wins if two clash." },
  ],
  menu: [
    { key: "your-solo", skill: "presence", name: "Your solo", did: "I give them my turn.", cost: "1 Resolve", pay: { resolve: 1 }, text: "Give your action to a friend who can hear. They act twice. Once a scene for each friend." },
    { key: "late", skill: "perceive", name: "Late", did: "I hold it back a round.", cost: "2 Resolve", pay: { resolve: 2 }, text: "One foe’s telegraph lands a round late, together with its next one." },
    { key: "cut-it-dead", skill: "channel", name: "Cut it dead", did: "I cut the song dead.", cost: "3 Resolve", pay: { resolve: 3 }, once: "scene", text: "Stop the song mid-line. Every foe who can hear loses this round’s telegraph. You can’t sing again this scene." },
    { key: "their-own-note", skill: "insight", name: "Their own note", did: "I find the one note that hurts them.", cost: "1 Resolve", pay: { resolve: 1 }, text: "When you hit someone, you find the one note that hurts them. This scene, they lose 2 each time you pay to change the song. One person at a time." },
    { key: "keep-it-ringing", skill: "attune", name: "Keep it ringing", did: "I catch it and sing it back.", cost: "2 Resolve", pay: { resolve: 2 }, text: "Catch something a foe’s just done, like a breath of frost, and swap it in as this round’s verse. Each friend who hears can aim it once, as their action." },
    { key: "back-to-the-top", skill: "agility", name: "Back to the top", did: "I take it back to the top.", cost: "2 Resolve", pay: { resolve: 2 }, text: "As a verse ends, everyone who heard it steps back to where they stood when it began. What’s done stays done. It can be shaken off like a verse." },
    { key: "their-mouth-your-words", skill: "presence", name: "Their mouth, your words", did: "My words come out of their mouth.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "The next sentence you sing comes out of somebody else, in their own voice. Roll Presence if they’re stronger than you." },
    { key: "out-of-tune", skill: "perceive", name: "Out of tune", did: "I listen for who’s out of tune.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "Get a room singing and you’ll hear who’s wrong in it. The GM points out anyone with a false face, a stilled soul like Alysta’s agents, or two souls in one body." },
    { key: "work-song", skill: "endure", name: "Work song", did: "I get the whole crowd singing.", cost: "2 Resolve", pay: { resolve: 2 }, out: true, text: "A crowd that sings along does a day’s work in an hour, like raising a wall. It wears them out." },
    { key: "everybodys-singing-it", skill: "reason", name: "Everybody’s singing it", cost: "in downtime", out: true, text: "Write one line about someone, true or not. By morning the whole town’s singing it, and nobody knows who started it." },
  ],
};
