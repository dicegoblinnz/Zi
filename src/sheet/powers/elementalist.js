// The Elementalist, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "elementalist",
  name: "Elementalist",
  slug: "elementalist",
  trial: true,
  pool: "resolve",
  runs: "Resolve",
  tracks: "Which elements you’ve got stirred",
  line: "Take hold of the fire, water and stone around you, then smash two of them together.",
  abnu: "Nobody can make fire. But every flame has a bit of soul in it, and if you live with a thing long enough it’ll move like your own hand. You’d find it among sailors and smiths.",
  coreName: "Stir and clash",
  core: `
Pick 3 elements you know: fire, water, stone, wind or metal.

**Stir.** Pay 1 Resolve to take hold of one you can see for the scene, no action. Attack and defend with it using Channel, out to long range, or use it as a tool.

**Clash.** Your action: smash two stirred elements together. Pick a spot out to long range, and one Channel roll hits every foe close to it. A plain hit does what the table says in place of its 1 damage, and up to 3 steps do 1 damage each. Both elements go still.

| Clash | Until the end of next round |
| --- | --- |
| Fire + water | **Steam.** They can’t see past melee. |
| Fire + stone | **Lava.** Foes still in it when a round ends take 2. |
| Fire + wind | **Wildfire.** It spreads to every foe in long range, and keeps its 1 damage. |
| Fire + metal | **Red heat.** They drop what they’re holding. |
| Water + stone | **Mud,** waist deep. They’re stuck until they use an action to climb out. |
| Water + wind | **Storm.** Lightning hits one of them for 2 more. |
| Water + metal | **Rust.** The next hit on each does 2 more. |
| Stone + wind | **Rubble.** They’re thrown one band, your choice where. |
| Stone + metal | **Lodestone.** Loose blades and anyone in armour get dragged to one spot. |
| Wind + metal | **Blade wind.** It circles one friend. Foes who attack them in melee take 2. |

Only got one element? Clash it with itself for plain damage.
`.trim(),
  example: "Ash has Channel 3. They pay 2 Resolve to stir the rain and the cobbles, then clash them on a captain (challenge 4) and two guards (challenge 1). The captain rolled a 3 this round and the guards rolled a 5. Ash rolls an 11. The captain’s 1 above Ash, so he’s on 6 and Ash beats him by 5. Ash is 2 above the guards, so it’s 17 against 5. All three are in mud. The captain takes 1 for the 1 step, and each guard takes 3.",
  outside: "Water carries your boat. Clash it with metal and the gate rusts off its hinges.",
  limit: "One clash hits every foe you can see.",
  perPick: "Each pick after the 1st gives you one more element. Once you know all five, each gives you 1 free stir a scene instead.",
  start: "Walk through. It’s cheap, and you can bring a friend.",
  nums: { known: 3, elements: ["fire", "water", "stone", "wind", "metal"] },
  list: { name: "A clash", where: "Everyone close to one spot, out to long range. What it leaves takes the place of a hit’s 1 damage.", base: 0, buys: [["It hurts",1,1,3,"1 damage to them."]] },
  unlocks: [
    { at: 1, name: "Stir and clash", text: "Pay 1 Resolve to take hold of an element for the scene, then use your action to smash two of them together." },
    { at: 3, name: "A trace will do", text: "Breath is enough for water, and a warm hand for fire." },
    { at: 5, name: "Keep one", text: "After a clash, one of its elements stays stirred." },
    { at: 7, name: "It stays", text: "Pay 1 Resolve when you clash and what it leaves lasts the scene. One at a time." },
    { at: 9, name: "Three at once", text: "Clash three elements and you get all three of their pairs." },
  ],
  aura: [
    { name: "As far as you can see", did: "Everything I can see of it moves when I do.", text: "Until the end of next round, move everything you can see of one element you know. The river leaves its bed. You still roll to hurt anyone with it." },
  ],
  menu: [
    { key: "clash-back", skill: "channel", name: "Clash back", did: "I clash them right in its face.", cost: "1 Resolve", pay: { resolve: 1 }, text: "Clash to defend yourself, no action. It only hits whoever attacked you, but up to 3 steps still do damage." },
    { key: "inside-out", skill: "attune", name: "Inside out", did: "I turn it inside out.", cost: "1 Resolve", pay: { resolve: 1 }, text: "For the scene, something you’ve stirred acts all wrong. Stone runs, water stands solid, wind holds your weight, fire freezes, metal folds like cloth." },
    { key: "set-hard", skill: "channel", name: "Set hard", did: "It sets hard around them.", cost: "3 Resolve", pay: { resolve: 3 }, text: "Everyone your clash hits loses their next action breaking out." },
    { key: "round-the-corner", skill: "perceive", name: "Round the corner", cost: "1 step", steps: 1, text: "Send a stirred element down a chimney and hit someone you can’t see." },
    { key: "raise", skill: "might", name: "Raise", did: "I pull it up out of the ground.", cost: "2 Resolve", pay: { resolve: 2 }, text: "Pull a stirred element up into a wall or bridge as big as a house, for the scene. A foe can break it with an action." },
    { key: "drain-the-room", skill: "endure", name: "Drain the room", did: "I pull the heat out of everything near me.", cost: "once a scene", once: "scene", text: "Use your action to pull the heat out of everything close by. Lamps die, plants wither, and you stir two elements for free out of what’s there, even if it’s only dust and damp." },
    { key: "walk-through", skill: "agility", name: "Walk through", did: "I walk right through it.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "For the scene, one element you’ve stirred can’t hurt you and you pass through it like air, even a stone wall. Bring whoever’s holding your hand." },
    { key: "feel-through-it", skill: "perceive", name: "Feel through it", did: "I feel everything that’s touching it.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "Feel everything touching a stirred element for a street around, like who’s on the floor upstairs." },
    { key: "swap-the-weather", skill: "attune", name: "Swap the weather", did: "I trade our sky for the next valley’s.", cost: "2 Resolve", pay: { resolve: 2 }, out: true, text: "Trade skies with the next valley for a day. You get their rain, they get your drought." },
    { key: "move-the-hill", skill: "endure", name: "Move the hill", cost: "in downtime", out: true, text: "Shift as much of one element as a hundred people could in a month, like a road through a cliff. It stays." },
  ],
};
