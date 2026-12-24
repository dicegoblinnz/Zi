// What everything that isn't a weapon does (25 Dec 2026). A thing does one job
// with no roll, and most of them have something your steps can buy as well, the
// way a weapon's list works (weapons.js). All of it's on trial till Mo's been
// through it, and this file's the only place any of it's written: the Gear
// chapter pulls it in ({{gear climbing}}) and the sheet reads the same lines.
//
//   does    what it does, with no roll
//   buys    [name, steps, words], each once a roll
//   armour  how much it takes off one blow a scene
//   once    it's gone when it's been used
//   hard    nobody sells it, so you've got to go and find one
//   big     you couldn't have had it on you all along, so it can't fill a blank
//   as      the weapon it is as well (weapons.js)
//   found   how it's spotted among what they carry, till they say otherwise
import { kindIn, kindOf, weaponOf } from "./weapons.js";

export const GEAR_GROUPS = [
  { key: "climbing", name: "Climbing and getting in" },
  { key: "light", name: "Light and signals" },
  { key: "clues", name: "Finding things out" },
  { key: "people", name: "Getting past people" },
  { key: "care", name: "Looking after each other" },
  { key: "armour", name: "Armour and clothes" },
  { key: "traps", name: "Traps and tools" },
  { key: "travel", name: "Getting there" },
  { key: "abnu", name: "Only in Abnu" },
];
export const GEAR = [
  // ---------------------------------------------------------------- climbing
  { key: "rope", in: "climbing", name: "Rope", found: /\bropes?\b/i,
    does: "Once one of you’s up, down or across, so’s everyone else. Nobody else rolls. In a round, going up it is their move.",
    buys: [["Tie them up", 2, "whoever you just beat is stuck."], ["Pull it up after you", 1, "nobody’s following you this way."]] },
  { key: "grapple", in: "climbing", name: "Grappling line", found: /grappl/i,
    does: "Your move gets you up to any ledge, beam or railing in close range, with nothing to hold on to on the way.",
    buys: [["Fish for it", 1, "something you could lift with one hand comes to you, like a lamp or a ring of keys."], ["Bring it down", 2, "whatever it’s hooked on comes down, like a chandelier or a gate. Anyone under it’s stuck, if you beat them."]] },
  { key: "irons", in: "climbing", name: "Climbing irons", found: /climbing (irons|spikes|gear|kit)|crampons|pitons/i,
    does: "You can have a go at ice, a ship’s hull or a wall with nothing to hold. Once you’re up there, you can stay all day with both hands free.",
    buys: [["Leave them in", 1, "anyone can use the way you went up, for the rest of the scene."]] },
  { key: "crowbar", in: "climbing", name: "Crowbar", as: "hammer", found: /crow ?bar|pry ?bar/i,
    does: "Anything nailed down, boarded up or rusted shut comes open, and everyone nearby hears it. A locked door still needs a roll. It’s a hammer in a fight.",
    buys: [["Wedge it", 1, "that door stays shut for the rest of the scene."]] },
  { key: "picks", in: "climbing", name: "Lockpicks", found: /lock ?picks?\b|set of picks|picklocks?|skeleton keys?|thieves.? tools/i,
    does: "You can have a go at any lock without breaking it.",
    buys: [["Never touched", 1, "nobody can tell it’s been opened."], ["Same maker", 1, "you can open every other lock like it in the building without rolling."]] },
  // ------------------------------------------------------------------- light
  { key: "lantern", in: "light", name: "Lantern", found: /lantern|\blamp\b/i,
    does: "You can see everything in close range in the dark, and shut the light off in a blink. Till you do, anyone out there can see you too.",
    buys: [["In their eyes", 1, "if it’s dark, their next blow can’t be at you."], ["What was that", 1, "the GM tells you one thing out there that thought it was hidden."]] },
  { key: "torch", in: "light", name: "Torch", found: /\btorch(es)?\b/i,
    does: "It’s light, and it’s a fire you can carry. While it’s lit, no animal comes into melee with you if its challenge is 2 or more below your best skill, unless someone’s making it.",
    buys: [["Set it going", 1, "something dry beside them is on fire now. It does no damage by itself, but nobody can stay in melee with it."]] },
  { key: "smoke", in: "light", name: "Smoke pot", once: true, found: /smoke (pot|bomb|pellet)s?/i,
    does: "Break it, and close range is full of smoke till the end of the next round. Nobody outside can aim at anyone in it, and nobody inside can aim out.",
    buys: [["Gone", 1, "you’re one band away, and nobody saw which way you went."]] },
  { key: "signal", in: "light", name: "Whistle and flares", found: /whistle|\bflares?\b|signal (horn|kit)/i,
    does: "Anyone who knows your signal knows you need them, from as far off as they can hear it or see it.",
    buys: [["Over there", 1, "whoever’s after you goes to look at it instead."]] },
  // ------------------------------------------------------------------- clues
  { key: "spyglass", in: "clues", name: "Spyglass", found: /spy ?glass|telescope/i,
    does: "Anything you could walk to in an hour, you can see as if it’s across the street.",
    buys: [["Count them", 1, "the GM tells you how many there are, and the challenge of the worst one."], ["Read their lips", 1, "you get one thing they’re saying."]] },
  { key: "lens", in: "clues", name: "Reading lens", found: /(reading|magnifying|jeweller.?s) (lens|glass)|\bloupe\b/i,
    does: "Worn carving, tiny writing or a name somebody’s scraped out: you can make out what was there.",
    buys: [["Same hand", 1, "you know if the same person wrote or made two things."], ["It’s a fake", 1, "you know if it’s real, and what gives it away if it isn’t."]] },
  { key: "map", in: "clues", name: "A good map", found: /\bmaps?\b/i,
    does: "When you get it, say where it’s a map of. Before you set off, the GM tells you two ways to get there and what’s wrong with each.",
    buys: [["Shortcut", 1, "you get there ahead of anyone who left when you did."]] },
  { key: "casebook", in: "clues", name: "Casebook", found: /case ?book|note ?book|journal/i,
    does: "Write down what you find. Once a session, the crew can pick two things in it and ask if they’ve got anything to do with each other. The GM says yes or no.",
    buys: [["That’s not what you said", 1, "something they’ve just told you doesn’t match what’s written down, and you know which bit. If it all matches, you know that."]] },
  { key: "chalk", in: "clues", name: "Chalk", found: /\bchalk\b/i,
    does: "Mark your way and you can’t get lost or go round in circles. The crew can read your marks and nobody else can.",
    buys: [["The wrong way", 1, "whoever’s following you goes where you’d like them to."]] },
  // ------------------------------------------------------------------ people
  { key: "clothes", in: "people", name: "The right clothes", big: true, found: /(court|fine|servant.?s|temple|priest.?s) (clothes|robes|dress)|uniform|livery/i,
    does: "When you get them, say where they’re from: a court, a shipyard, a kitchen. In there, nobody asks what you’re doing till you give them a reason to.",
    buys: [["Don’t I know you", 1, "you say where they know you from, and they go along with it till somebody checks."]] },
  { key: "disguise", in: "people", name: "Disguise kit", found: /disguise|\bwigs?\b|make.?up kit/i,
    does: "From across a room, you’re somebody else about your size.",
    buys: [["Up close", 1, "it works on someone who’s met them."], ["Quick change", 1, "you go round a corner, and somebody else comes out."]] },
  { key: "forger", in: "people", name: "Forger’s kit", found: /forger|forgery/i,
    does: "With an hour and something to copy, you’ve got a paper that gets past a quick look.",
    buys: [["The seal and everything", 1, "it gets past someone who’d know."], ["Not my writing", 1, "if it’s ever found out, it points to someone else, and you say who."]] },
  { key: "letter", in: "people", name: "Letter of introduction", once: true, found: /letters? of (introduction|passage|recommendation)/i,
    does: "When you get it, say who it’s made out to. It gets you a few minutes alone with them, and nobody on the way there can say no.", buys: [] },
  { key: "purse", in: "people", name: "Heavy purse", once: true, found: /\bpurse\b|bag of (coins?|gold)/i,
    does: "It buys one thing that’s for sale, like a rowing boat, a name, or an hour with the guard looking the other way. If they’d be ashamed to take it, you still have to roll.",
    buys: [["And you never saw me", 1, "they keep it to themselves."]] },
  { key: "cards", in: "people", name: "Cards and dice", found: /marked cards|playing cards|cards and dice|loaded dice|(pack|deck) of cards/i,
    does: "Sit down anywhere and somebody’ll play you, and people talk while they play.",
    buys: [["Let them win", 1, "they like you, and they’ll do you one small favour tonight."], ["Clean them out", 1, "you’ve got something of theirs, and they want it back."]] },
  { key: "music", in: "people", name: "Something to play", found: /fiddle|\blute\b|\bflute\b|\bdrums?\b|\bharp\b|guitar|concertina|mandolin|musical instrument/i,
    does: "Anywhere people get together, you’ve got a meal, a bed and a corner of the room.",
    buys: [["Everyone’s looking at me", 1, "the next thing a friend does, nobody notices, as long as nobody’s fighting."]] },
  // -------------------------------------------------------------------- care
  { key: "bandages", in: "care", name: "Bandages", found: /bandage|(medic|healer|surgeon|medicine|medical|first aid).{0,4} ?(kit|bag|chest)/i,
    does: "Use your action on a friend beside you, and they catch their breath without using theirs. It’s still their one for the scene, and it won’t bring back somebody who’s out.", buys: [] },
  { key: "pot", in: "care", name: "Cooking pot", found: /cooking (pot|kit)|cook ?pot|cauldron|\bstew ?pot\b/i,
    does: "When you all eat together at a rest, one of you can answer a second question for a friend, about that friend. If they say that’s right, their pool for that question’s full as well. It works once a rest.", buys: [] },
  { key: "tent", in: "care", name: "Tent and blankets", big: true, found: /\btents?\b|bed ?roll|\bblankets\b/i,
    does: "You can get a proper rest anywhere, even in the snow or on a ledge halfway up a cliff, and nobody spots your camp from the road.", buys: [] },
  { key: "drink", in: "care", name: "Something strong", once: true, found: /something strong|\b(rum|whisky|whiskey|brandy|spirits|hip flask|moonshine)\b/i,
    does: "Drink it, and one pool on 0 stops holding you back for the rest of the scene. All three on 0 still puts you out. That pool gets nothing back from your next rest unless you answer its question.", buys: [] },
  { key: "antidotes", in: "care", name: "Box of antidotes", found: /antidote/i,
    does: "Once you know which poison it is, it stops. Nobody rolls.",
    buys: [["Save some", 1, "you’ve kept enough of it to use once. It does to them what it was doing to you."]] },
  { key: "draught", in: "care", name: "Sleeping draught", once: true, found: /sleeping (draught|powder|potion|drug)/i,
    does: "Get it into someone’s food or drink. If their challenge is 2 or more below your Reason, they sleep till morning. Anyone else gets drowsy and knows something’s wrong.", buys: [] },
  // ------------------------------------------------------------------ armour
  { key: "leathers", in: "armour", name: "Leathers", armour: 1, big: true, found: /leathers|leather (armou?r|coat|jerkin)|padded|gambeson/i,
    does: "Takes 1 off one blow a scene. You can climb, swim, run and sleep in it.", buys: [] },
  { key: "mail", in: "armour", name: "Mail", armour: 2, big: true, found: /chain ?(mail|shirt)|\bmail (shirt|coat|armou?r)\b|^(a |my )?mail$|scale armou?r|brigandine/i,
    does: "Takes 2 off one blow a scene. It clinks, so you can’t sneak up on anyone who’s awake, and you can’t swim in it.", buys: [] },
  { key: "plate", in: "armour", name: "Plate armour", armour: 3, big: true, found: /plate (armou?r|mail)|full plate|^(a )?suit of armou?r/i,
    does: "Takes 3 off one blow a scene. You can’t sneak, swim, climb or run in it, or get it on without help.", buys: [] },
  { key: "cloak", in: "armour", name: "Heavy cloak", big: true, found: /\bcloak\b|weather coat|oilskin/i,
    does: "Weather doesn’t cost you anything, however wet or cold it gets. Cold from a power goes straight through. With the hood up, nobody gets a look at your face.",
    buys: [["Under here", 1, "what you’ve just picked up is under it, and nobody saw."]] },
  { key: "shoes", in: "armour", name: "Soft shoes", big: true, found: /soft (shoes|boots)|slippers/i,
    does: "Your feet don’t make a sound, whatever you’re walking on.",
    buys: [["In their footsteps", 1, "you can stay a step behind them for the rest of the scene, till they get a reason to turn round."]] },
  // ------------------------------------------------------------------- traps
  { key: "snares", in: "traps", name: "Snare kit", found: /snare|animal trap|bear trap|trip ?wires?/i,
    does: "If you were here first, say where you’ve set one. The first one through there’s stuck. If they’re looking for it, you roll.",
    buys: [["There’s another one", 1, "you set a second snare, and you say where."]] },
  { key: "caltrops", in: "traps", name: "Bag of caltrops", once: true, found: /caltrop/i,
    does: "Throw it down behind you. The first one after you’s on the floor and the rest go round, so you’re a band further ahead.", buys: [] },
  { key: "net", in: "traps", name: "Net", found: /\b(net|fishing net|throwing net)\b/i,
    does: "Throw it at someone in close range in place of a weapon. It does no damage, and if you beat them they’re stuck.",
    buys: [["Two for one", 1, "so’s whoever’s beside them, if you beat them too."], ["Reel it in", 1, "drag them one band, any way you like."]] },
  { key: "oil", in: "traps", name: "Flask of oil", once: true, found: /(flask|jar|bottle|skin) of (lamp )?oil|fire oil/i,
    does: "Pour it out and set it alight. A spot as big as a cart burns for the rest of the scene, and anyone who ends a round in it takes 1, however many flasks went in. There isn’t enough in a lantern.", buys: [] },
  { key: "powder", in: "traps", name: "Keg of blasting powder", once: true, hard: true, big: true, found: /blasting powder|gun ?powder|\bkeg of powder|\bbomb\b/i,
    does: "It takes your action to set, and it goes off at the end of the next round. The wall, gate or hull it’s against is gone, and everyone in close range takes 3, you included. The whole town hears it.", buys: [] },
  { key: "tools", in: "traps", name: "Tools of a trade", found: /(smith|carpenter|mason|cobbler|tailor|tinker|shipwright|builder).{0,3} (tools|kit)|tool ?(box|kit|belt|bag)|tools of/i,
    does: "Say which trade. At a rest, you can mend one broken thing or make something plain.",
    buys: [["While I was in there", 1, "you left a way back in, or a weak spot only you know about."]] },
  // ------------------------------------------------------------------ travel
  { key: "horse", in: "travel", name: "Horse", big: true, found: /^(?!.*\bpack\b).*\b(horse|pony|mare|stallion|gelding)\b/i,
    does: "You cover two days’ road in one, and nobody on foot can keep up. In a fight out in the open, you can move two bands and not one. Foes can go for the horse, and you roll to save it.",
    buys: [["Ride them down", 1, "they’re on the floor."], ["Up you get", 1, "a friend you’re passing is on behind you."]] },
  { key: "mule", in: "travel", name: "Mule", big: true, found: /\bmule\b|donkey|pack (horse|pony)/i,
    does: "It carries six more things for the crew, none of them blank, and one mule’s all a crew can look after. Getting one off it takes your action, and it won’t go down a ladder.", buys: [] },
  { key: "boat", in: "travel", name: "Small boat", big: true, found: /\b(small |rowing )?boat\b|canoe|dinghy/i,
    does: "The crew can go anywhere there’s water, and nobody on the bank can get to you without a bow or a boat of their own.", buys: [] },
  { key: "dog", in: "travel", name: "Dog", big: true, found: /\b(dog|hound)\b/i,
    does: "It wakes you when anyone comes near your camp. Someone who knows how to get past a dog has to beat you first. It’ll follow a scent from today, and it won’t fight.",
    buys: [["Good dog", 1, "it runs off with something small, and they go after it."]] },
  // -------------------------------------------------------------------- abnu
  { key: "pebble", in: "abnu", name: "Abnu pebble", hard: true, found: /abnu (pebble|stone|shard)/i,
    does: "Abnu’s the rock the moons are made of, and it stops a soul doing anything. While it’s in your hand no power gets into you, a friend’s included. You can’t roll Channel or Attune either, or use a power that isn’t paid for with Stamina. Getting it out takes your action, and dropping it’s free.", buys: [] },
  { key: "cuffs", in: "abnu", name: "Abnu cuffs", hard: true, found: /abnu cuffs/i,
    does: "Whoever’s wearing them can’t use a power. Alysta had them made, so people will ask where you got yours.",
    buys: [["Click", 2, "they’re on somebody who’s stuck, or that you’ve got hold of. It takes them an action to get out of them, unless they’re already beaten."]] },
  { key: "somebody", in: "abnu", name: "Something with somebody in it", hard: true, found: /somebody in it|soul.?forged/i,
    does: "Say what it is, like a kettle or a knife, and who’s in there. They died, they chose this, and somebody in Xurux did the work. They can hear you and talk back. Write one line for what they can do, about as big as a permission, and it doesn’t raise a skill. You can have a bond with them, so they’ll want things too.", buys: [] },
  { key: "leaf", in: "abnu", name: "Orza leaf", once: true, hard: true, found: /orza leaf/i,
    does: "Chew it, and you’ve done a day’s thinking before anyone else has sat down. Ask the GM three things you’d know if you’d had a day to look them up. Your Focus gets nothing back from your next rest unless you answer its question.", buys: [] },
  { key: "canopy", in: "abnu", name: "Ezkin canopy", hard: true, found: /canopy|parachute/i,
    does: "A pack full of silk and cord, made for the day the airship goes wrong. Jump off anything high, and land on your feet anywhere in very long range.", buys: [] },
  { key: "box", in: "abnu", name: "Ezkin listening box", hard: true, found: /listening box/i,
    does: "Wind it up and it keeps the next minute of whatever’s said near it. You can play it back to anyone.",
    buys: [["Play it again", 1, "they can’t take back anything that’s on it."]] },
  { key: "bowl", in: "abnu", name: "Thelis bowls", hard: true, found: /thelis bowls?|diving (bell|helmet)/i,
    does: "Big glass bowls that go over your heads, one for each of the crew, with an hour of air in them. They’re for visiting the cities under the sea.", buys: [] },
  { key: "debt", in: "abnu", name: "A debt from Inkhal", once: true, hard: true, found: /debt from inkhal/i,
    does: "Anything can be bought there, so somebody’s sold you what a stranger owes them. When you get it, say who the stranger is. Show it to them and they do one thing they’d rather not, as long as it wouldn’t ruin them.", buys: [] },
];
export const gearNamed = (key) => GEAR.find((g) => g.key === key) ?? null;
// What one of the things they carry is: what they've said, or its name. Somebody
// who's said it's a weapon, or nothing special, is taken at their word, and one
// that sounds like a weapon as well (a horse bow) is the weapon.
export const gearOf = (item) => {
  if (item.w) return gearNamed(item.w);
  const g = GEAR.find((x) => x.found.test(item.t)) ?? null;
  return g && !g.as && kindIn(item.t) ? null : g;
};

// You carry six, and up to two of them can be left blank till you need them.
export const CARRY = 6;
// A mule takes six more, for the whole crew.
export const canCarry = (z) => CARRY * (z.items.some((x) => gearOf(x)?.key === "mule") ? 2 : 1);
export const BLANKS = 2;
export const BLANK = "blank";
export const isBlank = (item) => item.w === BLANK;
export const blankItem = () => ({ t: "Blank", note: "", w: BLANK });
// Anything plain that could've been in your bag the whole time.
export const fillsBlank = (g) => !g.big && !g.hard && !g.once;
// What takes up room: every weapon, everything in here and every blank. A ring
// or an old letter doesn't.
export const carried = (z) => z.items.filter((x) => isBlank(x) || gearOf(x) || weaponOf(kindOf(x)));
// The best armour they've got on, which is all that counts.
export const armourOn = (z) => z.items.filter((x) => !x.broken).map(gearOf).filter((g) => g?.armour).sort((a, b) => b.armour - a.armour)[0] ?? null;
