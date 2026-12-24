// What a step buys, by what they're using (25 Dec 2026). Every one has its own
// short list, and each thing on it can be bought once a roll. Mo's been through
// them, and this file's the only place any of it's written. Everything else
// they carry is gear.js.
//
//   buys   [name, steps, damage it adds to the one they hit, times a roll, words]
//   most   the most anyone takes off one roll with it
//   found  how one's spotted among what they carry, till they say otherwise
import { gearNamed } from "./gear.js";

export const WEAPONS = [
  {
    key: "dagger", name: "Dagger", where: "Melee, or thrown at close range.", found: /knife|knives|dagger|stiletto|dirk|scalpel|razor/i,
    buys: [
      ["Cut", 1, 1, 1, "1 more damage. That’s all the hurting a dagger does."],
      ["Lift", 1, 0, 1, "you’ve got something small off them, like a key or a purse."],
      ["Get behind them", 1, 0, 1, "you’re at their back. Their next blow can’t be at you."],
      ["Didn’t feel it", 2, 0, 1, "nobody knows they’ve been stabbed till the end of next round, them included."],
    ],
  },
  {
    key: "sword", name: "Sword", where: "Melee.", found: /sword|blade|rapier|sabre|cutlass|scimitar|katana|hatchet|axe\b/i,
    buys: [
      ["Cut", 1, 1, 1, "1 more damage."],
      ["Cut again", 1, 1, 1, "1 more damage."],
      ["Run them through", 2, 1, 1, "1 more damage."],
      ["Guard up", 1, 0, 1, "you get 1 step on your next defence."],
      ["Take their blade", 2, 0, 1, "what they’re holding lands wherever you like, one band away at most."],
    ],
  },
  {
    key: "big", name: "Big axe or greatsword", where: "Melee, both hands.", found: /greatsword|great sword|greataxe|great axe|battleaxe|battle axe|two.handed|halberd|claymore/i,
    buys: [
      ["Bite", 2, 2, 1, "2 more damage."],
      ["All of it", 3, 3, 1, "3 more damage."],
      ["Into the next one", 2, 0, 1, "someone else in melee takes 2, if you beat them too."],
      ["Through the shield", 1, 0, 1, "they can’t ignore any of this damage."],
    ],
  },
  {
    key: "hammer", name: "Hammer or mace", where: "Melee.", found: /crow ?bar|hammer|mace|maul|club|cudgel|pick\b/i,
    buys: [
      ["Crack", 1, 1, 1, "1 more damage."],
      ["Crack again", 2, 1, 1, "1 more damage."],
      ["Break it", 2, 0, 1, "their shield, their helmet or the door behind them is in bits."],
      ["Down you go", 2, 0, 1, "they’re on the floor."],
      ["Ring their bell", 1, 0, 1, "they can’t use a power or a trick on their next action."],
    ],
  },
  {
    key: "spear", name: "Spear", where: "Melee and close range.", found: /spear|lance|pike|trident|boat ?hook|harpoon/i,
    buys: [
      ["Thrust", 1, 1, 1, "1 more damage."],
      ["Lean on it", 2, 1, 1, "1 more damage."],
      ["Stay there", 1, 0, 1, "they can’t come any closer to you until your next turn."],
      ["Pin", 2, 0, 1, "they can’t leave the spot till they spend an action pulling free."],
    ],
  },
  {
    key: "staff", name: "Staff", where: "Melee.", found: /staff|quarterstaff|walking stick|\bpole\b/i,
    buys: [
      ["Crack", 1, 1, 1, "1 more damage."],
      ["Sweep", 1, 0, 1, "they’re on the floor."],
      ["Spin it", 1, 0, 1, "you get 1 step on your next defence."],
      ["Everyone back", 2, 0, 1, "every foe in melee goes back a band, if you beat them."],
    ],
  },
  {
    key: "whip", name: "Whip or chain", where: "Close range.", found: /\bwhip|\bflail|^(an? |the |my )?(length of )?chain\b/i,
    buys: [
      ["Lash", 1, 1, 1, "1 more damage."],
      ["Give me that", 1, 0, 1, "whatever they’re holding is in your hand."],
      ["Come here", 1, 0, 1, "drag them one band, any way you like."],
      ["Swing", 1, 0, 1, "you go one band over whatever’s in the way."],
    ],
  },
  {
    key: "shield", name: "Shield", where: "Melee. You can hit with it, or hold it with a one handed weapon and pick which list you’re using.", found: /shield|buckler/i,
    buys: [
      ["Bash", 1, 1, 1, "1 more damage."],
      ["Cover", 1, 0, 1, "a friend beside you gets 1 step on their next defence."],
      ["Off balance", 1, 0, 1, "their next blow does 1 less."],
      ["Look at me", 2, 0, 1, "the next blow meant for someone beside you comes at you instead."],
    ],
  },
  {
    key: "fists", name: "Fists and feet", where: "Melee.",
    buys: [
      ["Again", 1, 1, 1, "1 more damage."],
      ["Throw", 1, 0, 1, "they go one band, through whatever’s there."],
      ["Got you", 2, 0, 1, "you’re holding them. Neither of you goes anywhere till they spend an action breaking out or you let go."],
      ["Talk", 1, 0, 1, "ask them one question mid-fight. They can lie, but the GM tells you if they do."],
    ],
  },
  {
    key: "claws", name: "Teeth and claws", where: "Melee. For shifters, beasts and anyone else who’s got them.", found: /claws?|teeth|fangs|talons/i,
    buys: [
      ["Tear", 1, 1, 1, "1 more damage."],
      ["Tear again", 1, 1, 1, "1 more damage."],
      ["Hang on", 1, 0, 1, "where they go, you go."],
      ["Scent", 1, 0, 1, "you can follow them anywhere until you next sleep."],
    ],
  },
  {
    key: "bow", name: "Bow", where: "Close to very long range. At very long range, everything costs 1 more.", found: /\w*bow\b/i,
    buys: [
      ["Deep", 1, 1, 1, "1 more damage."],
      ["Another arrow", 2, 1, 1, "1 more damage, to them or anyone else you beat."],
      ["Stuck to the door", 1, 0, 1, "their sleeve, their cloak or their foot’s stuck to something. They lose 1 damage off their next blow, or spend an action getting loose."],
      ["Called it", 3, 0, 1, "say where it goes. A rope parts, a lamp goes out, a hand opens."],
    ],
  },
  {
    key: "crossbow", name: "Crossbow", where: "Close to long range. It takes your normal move to load.", found: /crossbow/i,
    buys: [
      ["Punch through", 2, 2, 1, "2 more damage."],
      ["And out the back", 1, 0, 1, "whoever’s behind them takes 1, if you beat them too."],
      ["Nailed", 2, 0, 1, "they’re stuck to the wall till they spend an action."],
    ],
  },
  {
    key: "thrown", most: 2, name: "Things you throw", where: "Close range: axes, plates, a handful of throwing knives.", found: /throwing|darts?\b|sling|javelin/i,
    buys: [
      ["Another one", 1, 1, 3, "1 damage each, to anyone in close range you beat. Nobody takes more than 2 off one roll, so spread them out."],
      ["Look out", 1, 0, 1, "they have to duck. Pick a friend, and their next blow can’t be at that friend."],
    ],
  },
  {
    key: "element", name: "An element or raw power", where: "Close to long range, with Channel. You need a permission or a power for it.",
    buys: [
      ["Burn", 1, 1, 1, "1 more damage."],
      ["Burn again", 2, 1, 1, "1 more damage."],
      ["It spreads", 2, 0, 1, "someone close to them takes 1, if you beat them too."],
      ["Leave it there", 1, 0, 1, "the element stays and does its job. Fire keeps burning, water puts things out, wind carries things off, stone blocks the way."],
    ],
  },
  {
    key: "reach", name: "Whatever’s in reach", where: "Any chair, bottle or soup pot.",
    buys: [
      ["Again", 1, 1, 1, "1 more damage."],
      ["Break it on them", 2, 2, 1, "2 more damage, and it’s gone."],
    ],
  },
  {
    key: "words", name: "Words", where: "With Presence, Insight or Reason.",
    buys: [
      ["Press", 1, 1, 1, "1 more damage, off their hits."],
      ["Press again", 2, 1, 1, "1 more off."],
      ["In front of everyone", 1, 0, 1, "they can’t take back what they just said."],
      ["What do you want", 1, 0, 1, "the GM tells you one thing they’re after."],
      ["Leave the door open", 1, 0, 1, "they’ll see you again after this, however it goes."],
    ],
  },
  {
    key: "digging", name: "Digging", where: "With Perceive, Reason or Insight.",
    buys: [
      ["Dig", 1, 1, 1, "1 more off the case."],
      ["Dig deeper", 2, 1, 1, "1 more off the case."],
      ["Who else", 1, 0, 1, "the GM gives you a name or a face."],
      ["Where next", 1, 0, 1, "you know the next place to look."],
      ["Put it back", 1, 0, 1, "nobody can tell you were here."],
    ],
  },
];
export const weaponOf = (key) => WEAPONS.find((w) => w.key === key) ?? null;
// The longest names are looked for first, so a crossbow isn't a bow.
const LOOK = ["crossbow", "big", "thrown", "hammer", "spear", "bow", "whip", "shield", "staff", "dagger", "sword", "claws"].map(weaponOf);
// Chain mail isn't a chain, a lockpick isn't a pickaxe and spikes aren't a pike.
const NOT = /chain ?(mail|shirt)|lock ?pick|(throwing|fishing) net|spiked (armou?r|leathers|mail|plate|coat)/i;
export const kindIn = (words) => (NOT.test(words) ? "" : LOOK.find((w) => w.found.test(words))?.key ?? "");
// What one of the things they carry is as a weapon, by what they've said or its
// name. One they've said is gear isn't one, bar a crowbar.
export const kindOf = (item) => { const g = item.w && gearNamed(item.w); return g ? g.as ?? "" : item.w === "blank" ? "" : item.w ?? kindIn(item.t); };

// What they're most likely using for a roll: what they said, then the line
// they went with, then what suits the skill and what's in their hands.
export function usingFor(z, { skill, line = "", words = "" }) {
  const said = kindIn(words) || kindIn(line);
  if (said) return said;
  if (["presence", "insight"].includes(skill)) return "words";
  if (["reason", "perceive"].includes(skill)) return "digging";
  if (["channel", "attune"].includes(skill)) return "element";
  const held = z.items.filter((x) => !x.broken).map(kindOf).filter(weaponOf).sort((a, b) => (a === "shield") - (b === "shield"))[0];
  return held || (z.play.traits.some((t) => kindIn(t.t) === "claws") ? "claws" : "fists");
}
