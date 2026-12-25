// The six ready-made characters, on the new rules, each with 6 permissions: pick one
// and they're yours to play and change. The words are the crew's own from the
// book before (src/sheet/old-crew.json, which characters saved off them still
// move across from).
import { BLANKS, CARRY, blankItem, carried } from "./gear.js";
import { POOL_KEYS, fresh, normal, poolMax } from "./rules.js";

const made = (o) => {
  const z = fresh();
  const { perms, bonds, items, power, ...words } = o;
  Object.assign(z, words);
  for (const [s, list] of Object.entries(perms)) z.perms[s] = list;
  z.items = items.map((x) => ({ t: x, note: "" }));
  // Whatever room that leaves is blank, to fill in when they need something.
  for (let i = 0; i < BLANKS && carried(z).length < CARRY; i++) z.items.push(blankItem());
  z.bonds = bonds.map(([who, yours, theirs = []], i) => ({ id: `b${i + 1}`, who, yours, theirs, used: 0 }));
  z.powers = power ? [{ key: power[0], picks: [power[1]] }] : [];
  // Every pool full, once it's known which skill their power's under.
  const all = normal(z);
  for (const k of POOL_KEYS) all.play.pools[k] = poolMax(all, k);
  return normal(all);
};

export const CREW = [
  {
    id: "vesk", name: "Vesk", line: "A thief who never gets seen. Fast, quiet and good with locks.",
    z: () => made({
      concept: "The best cat burglar in the city", about: "Raised by the Guild, and still paying for it.",
      perms: { might: ["I can kick in a door", "I can fight dirty with a knife"], agility: ["I can move unseen", "I can pick any mechanical lock"], perceive: ["I can case a building in one walk past"], insight: ["I can find a buyer for anything"] },
      bonds: [["Dorrie", ["We’ve pulled a dozen jobs, and I trust her with my life"]], ["Bram", ["He carried me out of a fire, and I’ve never said thank you"]], ["Isolde", [], ["I stole the book that started all this"]]],
      aspiration: "Pull off the score of a lifetime", vice: "I can’t walk past a locked door",
      items: ["Worn leathers", "A knife", "A set of picks", "A grappling line", "The first coin I ever stole"],
    }),
  },
  {
    id: "dorrie", name: "Dorrie", line: "The face of the crew. Gets you through doors you can’t pick.",
    z: () => made({
      concept: "The voice that talked a duke out of his own house", about: "A hundred names, and one of them’s wanted for murder.",
      perms: { agility: ["I can forge a letter in any hand"], insight: ["I can read a room in a glance", "I can make a lie sound like old news"], presence: ["I can talk my way past a door", "I can pass as someone I’m not"], reason: ["I know who’s who at every court that matters"] },
      bonds: [["Vesk", ["We came up on the same streets"]], ["Isolde", ["I’m the only one who knows her real name"]], ["Bram", [], ["He thinks I sold him out on the harbour job"]]],
      aspiration: "Get a seat at the table that ruined my family", vice: "I’ll always play one more hand",
      items: ["Court clothes", "A forger’s kit", "A deck of marked cards", "A signet pin", "A letter of introduction"],
    }),
  },
  {
    id: "bram", name: "Bram", line: "The muscle. Stands in front of the crew and doesn’t move.",
    z: () => made({
      concept: "The wall that held the harbour gate", about: "A sergeant who lost his stripes.",
      perms: { might: ["I can lift what two people can’t", "I can fight with a hammer and shield"], endure: ["I can hold a line on my own", "I can take a hit meant for someone else"], insight: ["I can spot who’s in charge"], presence: ["I can bark an order that gets obeyed"] },
      power: ["berserker", "bodyguard"],
      bonds: [["Isolde", ["I swore to her father I’d keep her alive"]], ["Vesk", ["I carried Vesk out of a fire"]], ["Dorrie", [], ["I don’t trust her, and she knows it"]]],
      aspiration: "Earn back the rank they stripped from me", vice: "I can’t leave anyone behind",
      items: ["Plate armour", "A shield", "A war hammer", "My old sergeant’s stripes"],
    }),
  },
  {
    id: "isolde", name: "Isolde", line: "The scholar. Reads the old books, and sees what’s coming.",
    z: () => made({
      concept: "The last student of a dead order", about: "I grew up at court, till my order’s library burned.",
      perms: { reason: ["I can read dead languages"], insight: ["I can tell when someone’s hiding something"], attune: ["I can speak with the recently dead"], presence: ["I grew up at court and know every rule of it", "People tell me things they shouldn’t"], agility: ["I can slip out of a grip"] },
      power: ["oracle", "echo-of-the-past"],
      bonds: [["Bram", ["He’s guarded me since I was twelve"]], ["Dorrie", ["I keep her secrets, and she keeps mine"]], ["Wren", [], ["She knows more about my brother than she’s said"]]],
      aspiration: "Find out who burned my order’s library", vice: "I can’t leave a forbidden book unread",
      items: ["A coat with silver thread", "A deck of the order’s cards", "A reading lens", "Chalk and salt", "An old letter"],
    }),
  },
  {
    id: "wren", name: "Wren", line: "The scout. Sees them first, and hits them from further away than they thought possible.",
    z: () => made({
      concept: "The hunter who’s never lost a trail", about: "An outrider from the border war.",
      perms: { perceive: ["I can follow a trail across bare rock", "I can read the land for an ambush"], reason: ["I know how any beast thinks"], agility: ["I can hit anything I can see with a bow", "I can move through the wild unseen"], endure: ["I can go days without a camp"] },
      bonds: [["Bram", ["We held the same wall in the border war"]], ["Vesk", ["Vesk hid me from the watch one night"]], ["Ash", [], ["We’ve never agreed on anything"]]],
      aspiration: "Find the thing that took my brother, and put it down", vice: "Once I’m on a trail I won’t turn back",
      items: ["A longbow", "A hooded cloak", "A hunting knife", "A snare kit", "A torn map"],
    }),
  },
  {
    id: "ash", name: "Ash", line: "The fire mage. One kind of magic, and very good at it.",
    z: () => made({
      concept: "The last fire-speaker of the Ember Court", about: "The Court’s runaway heir.",
      perms: { channel: ["I can throw fire", "I can shape a flame into anything"], perceive: ["I can feel every flame in a room"], reason: ["I know the old courts’ history"], presence: ["I can make a threat stick", "I can carry myself like royalty"] },
      bonds: [["Dorrie", ["She smuggled me out of the Ember Court"]], ["Isolde", ["She’s the only one who isn’t afraid of me"]], ["Wren", [], ["We’ve never agreed on anything"]]],
      aspiration: "Burn the Ember Court down, or take it back", vice: "Fire answers my temper, and I let it",
      items: ["A scorched coat", "A coal horn", "The Ember Court’s seal", "An ember stone on a chain"],
    }),
  },
];
