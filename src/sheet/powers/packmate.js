// The Packmate, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "packmate",
  name: "Packmate",
  slug: "packmate",
  trial: true,
  pool: "resolve",
  runs: "Resolve for the link, Stamina for the hard running",
  tracks: "Your beast: its name, its temper in one line (“never lets a thing run”), and its hits (5, plus 1 for every pick)",
  line: "You and one animal act as a pair, and you choose who gets the good die.",
  abnu: "In Cobria you come of age by bonding with an animal, and from then on you talk soul to soul. You’d find it anywhere someone’s shared food and a bed with a creature for long enough.",
  coreName: "Two bodies",
  core: `
Pay 1 Resolve to link with your beast for the scene. While it’s in close range, each action you take is two jobs: one for you, one for it. Say both. Only one of them can do damage or use another power, so it’s the same job for both. When it’s the beast, spend its steps on the Teeth and claws list.

Roll 2 d20s with the same skill, look at them, then choose which die is yours and which is the beast’s. Each job works or fails on its own, and enemy steps hit whoever got that die. If a job that isn’t damage works on a foe, each step takes 1 damage off that foe’s next blow.

**Good to know:** If one job needs no roll, roll 1 die for the other. Use two colours and pick one for good. A natural 20 on that one gives Aura, whoever gets the die. A 20 on the other doesn’t.

**When it’s hurt:** Foes can go for the beast, and you roll its defence. At 0 hits it’s down. Once a scene, your action and 2 Stamina gets it up on 2 hits. A rest heals it.

**If it dies:** That’s your call. It can take a hit that would’ve put someone out of the scene, and that’s its last. You keep your picks. In downtime you find another, and the GM writes that one’s temper.
`.trim(),
  example: "A brute (challenge 3) rolled a 6 and is about to flatten Bram. Wren shoots with Perceive 3, so they’re level, and Moss the wolf goes for its leg. The dice are 14 and 4. Give Wren the 14: a hit, and 2 steps to spend on her bow, but Moss misses. Give it to Moss: the leg’s held and the brute’s next blow does 2 less, but Wren misses.",
  outside: "You keep the guard talking while the beast takes the keys. Only one of you can wear down a case or a duke.",
  limit: "Roll 3 dice and choose which 2 to use.",
  perPick: "Your beast gets 1 more hit.",
  start: "Clever paws. It costs nothing, and the 3 things you write will get you into trouble all campaign.",
  nums: { hits: 5, up: 2 },
  unlocks: [
    { at: 1, name: "Two bodies", text: "You and your beast do a job each. Roll 2 dice and choose who gets which." },
    { at: 3, name: "Off the lead", text: "The beast can do its job anywhere in the scene, even out of sight." },
    { at: 5, name: "Back to back", text: "You can roll 2 dice to defend, one each, and you each take what your own die lets through." },
    { at: 7, name: "Two throats", text: "You can both do damage, as long as it’s to different foes." },
    { at: 9, name: "In step", text: "When your two dice land within 2 of each other, both jobs work, whatever you needed, and both can do damage, even to the same foe." },
  ],
  aura: [
    { name: "The call", did: "I call, and every animal in earshot comes.", text: "Every animal in earshot comes: gulls, rats, the captain’s own horse. They do one thing for you, straight away. They could carry the crew out, block the road, or do one foe damage equal to your beast’s full hits." },
  ],
  menu: [
    { key: "wont-let-go", skill: "might", name: "Won’t let go", cost: "2 steps from the beast’s die", hint: "Spend it from the steps on the beast’s die.", text: "That foe can’t leave the spot, and its next telegraph has to be aimed at the beast." },
    { key: "round-them-up", skill: "agility", name: "Round them up", did: "We round them up.", cost: "2 Stamina", pay: { stamina: 2 }, text: "The beast’s job hits every foe in close range. Each one it beats is driven one band, any way you like." },
    { key: "on-its-back", skill: "agility", name: "On its back", did: "We get up on its back.", cost: "2 Stamina", pay: { stamina: 2 }, text: "For the scene it carries you and a friend, however small it looks, two bands at a time." },
    { key: "it-had-other-ideas", skill: "insight", name: "It had other ideas", did: "It had other ideas, and they worked.", cost: "1 Resolve", pay: { resolve: 1 }, text: "When the beast’s die misses, it did what its temper wanted, and that worked instead. You say how it helped. The GM says what mess it made." },
    { key: "as-big-as-it-thinks", skill: "presence", name: "As big as it thinks", did: "It’s as big as it thinks it is.", cost: "2 Stamina", pay: { stamina: 2 }, text: "For the scene, your beast’s the size it believes it is. A cat can block a gate. It does no extra damage, but it can do whatever something that big could do." },
    { key: "fetch", skill: "perceive", name: "Fetch", did: "I send it to fetch.", cost: "1 Stamina", pay: { stamina: 1 }, text: "For one job, the beast can reach very long range and drag back what it bites: a key, a rope, a person. Anyone stronger than you only loses what they’re holding." },
    { key: "clever-paws", skill: "reason", name: "Clever paws", on: true, cost: "always on", text: "Write 3 things no animal should be able to do, like untie a knot or count. Yours can." },
    { key: "bad-smell", skill: "perceive", name: "Bad smell", did: "I let it sniff out the trouble.", cost: "1 Stamina", pay: { stamina: 1 }, out: true, text: "Walk it through a crowd or a house. It stops at whatever means you the most harm. It can’t tell you why." },
    { key: "head-in-their-lap", skill: "insight", name: "Head in their lap", did: "It puts its head in their lap.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "The beast leans on someone who’s tired, sad or scared. While it stays they say what’s really on their mind." },
    { key: "stay", skill: "attune", name: "Stay", did: "I tell it to stay.", cost: "1 Resolve", pay: { resolve: 1 }, out: true, text: "Leave it guarding a door or a person. From anywhere, you know when something tries to get past, and you roll for it. You’re on 1 die until it’s back." },
  ],
};
