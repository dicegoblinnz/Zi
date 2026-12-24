// The Gatherer, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "gatherer",
  name: "Gatherer",
  slug: "gatherer",
  trial: true,
  pool: "stamina",
  runs: "Stamina, then Resolve",
  tracks: "Your pile, a handful of d6s in front of you",
  line: "Build a shaking pile of dice while your friends keep you standing, then let it all go.",
  abnu: "One of the few ways to do something huge is to build the strength up in yourself first, then spend it in one blow. A body isn’t made to hold that much, so it leaks and sometimes goes off early. You’d find it among the Soths, where strength makes you right.",
  coreName: "The pile",
  core: `
**Gather.** Your action: add 3d6 to your pile (1 Stamina adds 2 more, once), then roll the whole pile.

- Each 6 does 1 damage to a foe in close range.
- Each 1 leaks out.
- Three 1s and it bursts. The pile’s gone and everyone in close range takes 2, friends and you included.

If you hold the pile and don’t gather, roll it at the end of your turn anyway. Each damage you take knocks a die out.

**Let go.** On any action, after your d20, spend the whole pile. Each die adds 1 step to that roll, and if it’s a blow and it lands, each die also does 1 damage.
`.trim(),
  example: "Bram has Might 3, and so does a brute’s challenge. Bram gathers, pays 1 Stamina and rolls 1, 3, 4, 6, 6. The 6s do 2 to the brute, the 1 leaks (it isn’t Bram’s steady die) and 4 dice stay. Next round the brute rolls a 6. Bram swings and rolls a 4, a miss, but 4 dice add 12. On 16 it lands: 1 for the hit and 4 for the dice, and Bram’s still got 3 steps to spend on the hammer.",
  outside: "Gather once a minute, then let go on a leap, a shout or a gate nobody could lift. Everyone nearby can feel a pile, and it fades when the scene ends.",
  limit: "When you let go, it hits everything in front of you, as far as you can see. If that’s a mountain, it splits.",
  perPick: "You can have 1 steady die in your pile for each pick, starting with 1 at your 1st. A steady die’s 1s don’t count. Use a different colour for them.",
  start: "Brace. It keeps you standing while the pile grows, and all it costs is dice.",
  nums: { gather: 3, push: 2, burst: 3, moving: 2, aura: 5, packed: 5 },
  unlocks: [
    { at: 1, name: "The pile", text: "Gather dice with your action and roll the whole pile. 6s hurt someone, 1s leak out, and you can let the lot go on any roll." },
    { at: 3, name: "Many hands", text: "When you gather, each friend in close range can pay 1 from any pool to add a die." },
    { at: 5, name: "Keep moving", text: "On a round you hold the pile and do something else, add 2 dice before you roll it." },
    { at: 7, name: "Share it out", text: "When you let go, split your dice between foes in long range. It’s one d20, and each foe gets the dice you gave it." },
    { at: 9, name: "Ride it", text: "Once a scene, after you roll your pile, you can burst it on purpose or use a burst you didn’t want. Either way you’re the only one who takes the 2, and you get an extra action to let go with every die that isn’t a 1." },
  ],
  aura: [
    { name: "Everyone, now", did: "Everyone who can see me lends me some strength.", text: "Everyone on your side who can see you lends you some strength. Add 5 dice without rolling them, any time, or 10 if there’s a whole crowd behind you." },
  ],
  menu: [
    { key: "clamp-down", skill: "endure", name: "Clamp down", did: "I hold the burst in.", cost: "2 Resolve", pay: { resolve: 2 }, hint: "It’s waiting for you when your pile bursts.", text: "When your pile bursts, hold it in. The 1s still leak, but the rest stays and nobody’s hurt." },
    { key: "brace", skill: "endure", name: "Brace", cost: "any dice you like", hint: "It’s waiting for you once you’ve rolled to defend.", text: "After you roll to defend, pull dice out of your pile. Each one is 1 step on that roll." },
    { key: "launch", skill: "might", name: "Launch", cost: "1 step", steps: 1, text: "Whoever you hit goes flying one band, through whatever’s in the way. If they land on another foe, that one takes 2." },
    { key: "drag", skill: "channel", name: "Drag", did: "The pile drags everything in at me.", cost: "2 Resolve", pay: { resolve: 2 }, text: "When you gather, the pile pulls. Before you roll, everything loose slides at you and every foe in long range comes a band closer. Foes stronger than you hold their ground." },
    { key: "shake-it-loose", skill: "perceive", name: "Shake it loose", did: "I let it hum till something comes loose.", cost: "3 dice", take: { k: "pile", n: 3 }, out: true, text: "Put your hands on a house, a ship or a cliff and let it hum. Whatever’s hidden inside comes loose: the coins in the wall, the spy in the rafters." },
    { key: "pass-it-on", skill: "presence", name: "Pass it on", did: "I push some of it into a friend.", cost: "1 Resolve, and any dice you like", pay: { resolve: 1 }, take: { k: "pile", n: 1 }, per: "dice", ask: "How many dice", text: "Put any of your dice into a friend you touch, no action. On their next roll, it works like letting go." },
    { key: "leap", skill: "agility", name: "Leap", did: "I let some of it go and jump.", cost: "1 die a band", take: { k: "pile", n: 1 }, per: "bands", ask: "How many bands", text: "Pull dice out and jump that far, no action. Straight up counts." },
    { key: "over-you-go", skill: "might", name: "Over you go", did: "I throw them clean over.", cost: "1 die each", take: { k: "pile", n: 1 }, per: "throws", ask: "How many you’re throwing", out: true, text: "Throw friends, barrels or a rowing boat over a wall, a river or a row of houses. Friends land on their feet." },
    { key: "shake-the-room", skill: "presence", name: "Shake the room", cost: "once a scene", once: "scene", hint: "It’s waiting for you once you’ve rolled Presence.", out: true, text: "Put your pile behind a Presence roll. Each die is a step, and you keep the dice." },
    { key: "pack-it-away", skill: "endure", name: "Pack it away", cost: "in downtime", hint: "It’s with your pile.", text: "Build up 5 dice in something you carry. Break it any time to add them to your pile, no action. One packed at a time." },
  ],
};
