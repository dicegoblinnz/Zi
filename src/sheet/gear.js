// What everything that isn't a weapon does (25 Dec 2026). A thing does one job
// with no roll, and most of them have something your steps can buy as well, the
// way a weapon's list works (weapons.js). All of it's on trial till Mo's been
// through it, and this file's the only place any of it's written: the Gear
// chapter pulls it in ({{gear climbing}}) and the sheet reads the same lines.
//
//   does    what it does, with no roll
//   buys    [name, steps, words], each once a roll
//   stops   [name, steps, damage it adds to the 1 they do back, words]: what
//           your steps buy with it when you've stopped a blow
//   armour  how much it takes off one blow a scene
//   pool    which pool it looks after, when it isn't Stamina
//   whole   it can take all of one blow, and then it's broken
//   many    there's more than one of it, so they take and it takes
//   bare    not a thing you carry, just what's true with no armour on
//   once    it's gone when it's been used
//   hard    nobody sells it, so you've got to go and find one
//   big     you couldn't have had it on you all along, so it can't fill a blank
//   as      the weapon it is as well (weapons.js)
//   found   how it's spotted among what they carry, till they say otherwise
import { kindIn, kindOf, weaponOf } from "./weapons.js";

export const GEAR_GROUPS = [
  { key: "suits", name: "Armour" },
  { key: "shields", name: "Shields" },
  { key: "bits", name: "Helmets and the rest" },
  { key: "finery", name: "When it isn’t a blade" },
  { key: "climbing", name: "Climbing and getting in" },
  { key: "light", name: "Light and signals" },
  { key: "clues", name: "Finding things out" },
  { key: "people", name: "Getting past people" },
  { key: "care", name: "Looking after each other" },
  { key: "traps", name: "Traps and tools" },
  { key: "travel", name: "Getting there" },
  { key: "abnu", name: "Only in Abnu" },
];
export const GEAR = [
  // ------------------------------------------------------------------ armour
  { key: "bare", in: "suits", bare: true, name: "Just your clothes", found: /(?!)/,
    does: "They don’t take anything off a blow, but nothing slows you down and they don’t use up one of your six.",
    buys: [], stops: [["Not there", 1, 0, "you’ve swapped places, so they’re standing where you were."], ["You hit your mate", 2, 0, "someone beside them takes 2 from that blow, if you beat them too."]] },
  { key: "leathers", in: "suits", name: "Leathers", many: true, armour: 1, big: true, found: /^(?!.*spiked).*(leathers|leather (armou?r|coat|jerkin)|padded|gambeson)/i,
    does: "Takes 1 off one blow a scene. You can climb, swim, run and sleep in it.",
    buys: [], stops: [["Roll with it", 1, 0, "you’re one band away, and it can be somewhere you’d have to climb to, like a balcony."], ["Round the back", 2, 0, "you’re behind them, and you get 1 step on your next go at them."]] },
  { key: "hidden", in: "suits", name: "Hidden mail", armour: 1, big: true, found: /hidden mail|mail under|secret armou?r/i,
    does: "Takes 1 off one blow a scene. It’s fine mesh under your ordinary clothes, so nobody knows you’ve got it on till they hit you or hug you.",
    buys: [], stops: [["Play dead", 1, 0, "you drop, and everyone who saw it thinks you’re done for. No blow’s aimed at you till you do something."], ["Who sent you", 1, 0, "the GM tells you who wants you dead, or that it was their own idea."]] },
  { key: "furs", in: "suits", name: "Furs and hide", many: true, armour: 1, big: true, cold: true, found: /^(?!.*(cloak|\bhat\b|lined|boots|gloves|trim)).*\bfurs?\b|bear ?skin|wolf ?skin|hide armou?r/i,
    does: "Takes 1 off one blow a scene, and a freezing night counts as one too. You can sleep out in the snow. Any animal can smell you coming.",
    buys: [], stops: [["Bigger than you look", 1, 0, "one of them backs off a band, if its challenge is lower than your best skill."], ["Bear hug", 2, 0, "you’ve got hold of them. Neither of you goes anywhere till they spend an action breaking out or you let go."]] },
  { key: "spikes", in: "suits", name: "Spiked armour", armour: 1, big: true, found: /spiked (armou?r|leathers|mail|plate|coat)/i,
    does: "Takes 1 off one blow a scene. Anything that grabs you, holds you or swallows you takes 1 each round it keeps at it. You can’t squeeze through a crowd in it, and nobody’s going to carry you.",
    buys: [], stops: [["Lean in", 1, 1, "you do 2 back and not 1."], ["Who’s next", 2, 0, "nobody else comes into melee with you till the end of the next round."]] },
  { key: "mail", in: "suits", name: "Mail", armour: 2, big: true, found: /chain ?(mail|shirt)|\bmail (shirt|coat|armou?r)\b|^(a |my )?mail$|(scale|ring) (mail|armou?r)|brigandine/i,
    does: "Takes 2 off one blow a scene. It clinks, so you can’t sneak up on anyone who’s awake, and you can’t swim in it.",
    buys: [], stops: [["Keep walking", 1, 0, "you walk straight through it. You’re one band closer to whoever threw it, and a friend can come along behind you."], ["Caught in the rings", 2, 0, "their weapon’s snagged in your mail, so they let go of it or they’re stuck."]] },
  { key: "plate", in: "suits", name: "Plate armour", armour: 3, big: true, found: /plate (armou?r|mail)|full plate|breast ?plate|^(a |my )?plate$|^(a )?suit of armou?r/i,
    does: "Takes 3 off one blow a scene. You can’t sneak, swim, climb or run in it, or get it on without help.",
    buys: [], stops: [["Through me", 1, 0, "nobody gets past you till the end of the next round. If they want what’s behind you, they’ve got to go at you."], ["Look at your sword", 2, 0, "what they hit you with is bent or broken, so they do 1 less with every blow till they get another. Fists and teeth count, and those don’t get better this scene."]] },
  // ----------------------------------------------------------------- shields
  { key: "buckler", in: "shields", name: "Buckler", as: "shield", whole: true, big: true, found: /buckler|\btarge\b/i,
    does: "It’s strapped to your arm, so that hand’s still free to climb, load a crossbow or hold a lantern.",
    buys: [], stops: [["Back in their face", 1, 1, "you do 2 back and not 1."], ["Free hand", 1, 0, "you’ve drawn, lit, loaded or picked something up while you were at it, and it doesn’t use your action."]] },
  { key: "tower", in: "shields", name: "Tower shield", as: "shield", whole: true, big: true, found: /tower shield|pavise|great ?shield/i,
    does: "Spend your action planting it, and nothing thrown, shot or breathed from that side gets to you or the two people behind you, till you move or somebody walks round it. You can’t run or sneak with it.",
    buys: [], stops: [["Not one step", 1, 0, "nothing moves you or knocks you down till the end of the next round."], ["All of you, back", 2, 0, "everyone in melee with you goes back a band, if you beat them too."]] },
  { key: "mirror", in: "shields", name: "Mirror shield", as: "shield", whole: true, hard: true, any: true, big: true, found: /(mirror(ed)?|polished|silvered) shield/i,
    does: "You can see what’s behind you, what’s round the corner and what you really shouldn’t look straight at. Its list works when it was your Focus or your Resolve they were after as well.",
    buys: [], stops: [["Dazzled", 1, 0, "if there’s any light, their next blow can’t be at you."], ["Have it back", 2, 1, "if it was a power, it does to them what it was going to do to you, and that’s 2 back and not 1."]] },
  // The plain one's last, so the others get their own names seen first. It's
  // got the weapon's key, so one that somebody's already said is a shield is.
  { key: "shield", in: "shields", name: "Round shield", as: "shield", whole: true, big: true, found: /shield/i,
    does: "When an arrow or a knife comes at someone beside you, you can roll to stop it in their place. It doesn’t use your action.",
    buys: [], stops: [["Move up", 1, 0, "you and everyone beside you go one band together, any way you like."], ["Both of us", 2, 0, "if someone beside you has a blow coming this round, you’ve stopped that one too, if your roll beats it."]] },
  // ----------------------------------------------------------- everything else
  { key: "helmet", in: "bits", name: "Helmet", big: true, found: /^(?!.*diving).*\bhelm(et)?\b/i,
    does: "Nothing knocks you out or leaves your head ringing till all three of your pools are on 0. With the visor down nobody can see who you are, and you can’t hear anyone whisper.",
    buys: [], stops: [["Headbutt", 1, 0, "their next blow does 1 less."]] },
  { key: "gauntlets", in: "bits", name: "Gauntlets", many: true, big: true, found: /gauntlets?|(steel|iron|mail) gloves/i,
    does: "You can grab a blade, a hot pan or a thorn bush and not get hurt. You can’t pick a lock or tie a decent knot in them.",
    buys: [], stops: [["Mine now", 2, 0, "you’ve caught their weapon by the sharp end, and you’ve got it."]] },
  { key: "barding", in: "bits", name: "Barding", big: true, found: /barding|(horse|dog|mule|pony|animal).{0,3} armou?r/i,
    does: "It’s armour for an animal. The first blow each scene that’d get through to yours doesn’t.",
    buys: [] },
  // ----------------------------------------------------- when it isn't a blade
  { key: "robes", in: "finery", name: "Robes of office", many: true, armour: 2, pool: "resolve", big: true, found: /robes? of office|chain of office|badge of office|(judge|magistrate).?s robes?/i,
    does: "Takes 2 off one blow at your Resolve a scene, if it’s from someone who knows what the robes mean. Everyone remembers you were there.",
    buys: [], stops: [["Say that again", 1, 0, "they’ve got to say it again in front of everyone, or take it back."]] },
  { key: "keepsake", in: "finery", name: "Keepsake", armour: 1, pool: "resolve", big: true, found: /^(a |my )?keepsake$/i,
    does: "Someone you’ve got a bond with gave it to you. Takes 1 off one blow at your Resolve a scene, and you say what they’d tell you if they were here. It only uses up one of your six if you want it to do this.",
    buys: [], stops: [["For you", 1, 0, "you get 1 step on the next thing you do for whoever gave it to you."]] },
  { key: "glasses", in: "finery", name: "Smoked glasses", many: true, armour: 2, pool: "focus", big: true, found: /(smoked|dark|tinted) (glasses|spectacles|lenses)/i,
    does: "Takes 2 off one blow at your Focus a scene, if it’s something you’re being shown, like an illusion. A flash won’t blind you, and nobody can tell where you’re looking.",
    buys: [], stops: [["There’s the join", 1, 0, "you can see what gives it away, and so can anyone you point it out to."]] },
  { key: "beads", in: "finery", name: "Worry beads", many: true, armour: 1, pool: "focus", big: true, found: /(worry|prayer|counting) beads/i,
    does: "Takes 1 off one blow at your Focus a scene. While they’re in your hand, nobody can tell you’re scared.",
    buys: [], stops: [["Where was I", 1, 0, "the GM tells you one thing they were hoping you wouldn’t notice."]] },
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
  { key: "cloak", in: "people", name: "Heavy cloak", big: true, found: /\bcloak\b|weather coat|oilskin/i,
    does: "Weather doesn’t cost you anything, however wet or cold it gets. Cold from a power goes straight through. With the hood up, nobody gets a look at your face.",
    buys: [["Under here", 1, "what you’ve just picked up is under it, and nobody saw."]] },
  { key: "shoes", in: "people", name: "Soft shoes", big: true, found: /soft([- ]soled)? (shoes|boots)|slippers/i,
    does: "Your feet don’t make a sound, whatever you’re walking on.",
    buys: [["In their footsteps", 1, "you can stay a step behind them for the rest of the scene, till they get a reason to turn round."]] },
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
// What there is to pick up.
export const TAKEABLE = GEAR.filter((g) => !g.bare);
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
const ready = (z) => z.items.filter((x) => !x.broken).map(gearOf).filter(Boolean);
export const poolOf = (g) => g.pool ?? "stamina";
// What they've got on that could take some of something off a pool. It's one
// blow a scene for each pool, so for Stamina that's the best they've got on,
// and for the others it's whichever suits what was said. Something that can't
// fight back only counts when it's cold and they're in furs.
export function armoursOn(z, pool = "stamina", { cold = false } = {}) {
  const on = [...new Set(ready(z))].filter((g) => g.armour && poolOf(g) === pool && (!cold || g.cold)).sort((a, b) => b.armour - a.armour);
  return pool === "stamina" ? on.slice(0, 1) : on;
}
export const armourOn = (z, pool = "stamina", key = "") => armoursOn(z, pool).find((g) => !key || g.key === key) ?? armoursOn(z, pool, { cold: true }).find((g) => g.key === key) ?? null;
// What says it's had its go this scene.
export const goneFor = (pool) => (pool === "stamina" ? "armour" : `armour-${pool}`);
// Where the shield is that could take a whole blow, or -1.
export const shieldAt = (z) => z.items.findIndex((x) => !x.broken && gearOf(x)?.whole);
// What's got something to buy when a blow at that pool's been stopped. With no
// armour on, it's their clothes.
export const stopsOn = (z, pool = "stamina") => {
  const on = [...new Set(ready(z))].filter((g) => g.stops && (g.any || poolOf(g) === pool));
  return pool === "stamina" && !on.some((g) => g.in === "suits") ? [gearNamed("bare"), ...on] : on;
};
