// Where a permission from the old rules goes on the new sheet (24 Dec 2026).
//
// The old rules put each one under a Root (Body, Mind or Soul). The new ones
// put it under one of nine skills, and it's what the words say that decides:
// "I can throw fire" is Channel whichever Root it was on. Everything the old
// book and the crew had is placed by hand in old-permissions.json. What people
// wrote themselves goes by its words, and the Root's only asked when the words
// don't settle it. The player's told to check them either way.
import { SKILL_KEYS, text } from "./rules.js";
import BY_SKILL from "./old-permissions.json" with { type: "json" };

export const ROOT_SKILLS = { Body: ["might", "agility", "endure"], Mind: ["reason", "perceive", "insight"], Soul: ["channel", "attune", "presence"] };
const plain = (t) => t.toLowerCase().replace(/'/g, "’").replace(/[.]$/, "");
const emptiest = (open, counts) => open.reduce((a, b) => ((counts[b] ?? 0) < (counts[a] ?? 0) ? b : a));
const HAND = new Map(Object.entries(BY_SKILL).flatMap(([s, ts]) => ts.map((t) => [plain(t), s])));

// Words that settle it whatever the Root was, checked in this order.
const CLEAR = [
  ["insight", /\b(l(ie|ies|iar|iars|ying)|bluff\w*)\b|^(know|tell|see|sense|read|work out) (what|when|how|if|who|why) .*\b(wants?|thinks?|feels?|trust\w*|afraid)\b|^read (a |an |any |some|the |every)?(one|body|room|person|people|face|faces|crowd|mood|audience)/],
  ["attune", /^(feel|sense|hear|see|smell|know|tell|talk to|speak to|speak with|call|commune|listen to|find)\b.*\b(ghosts?|spirits?|the dead|haunt\w*|curse\w*|wards?|magic|souls?|omens?|gods?)\b|\bsee (the|someone’s|an? \w+’s) (future|past)\b|\b(speak|talk|calm|tame|befriend|call on|bond)\b.*\b(animals?|beasts?|birds?|horses?|dogs?|wolves|trees|plants)\b/],
  ["channel", /\b(heal|cure|bless|curse|hex|enchant|conjure|summon|cast|sigils?|spells?|wards?|teleport|illusions?|invisible|fly|control .*minds?)\b|\b(throw|call|breathe|shape|bend|make|control|light|smother|burn)\b.*\b(fire|flames?|lightning|storms?|ice|wind|water|shadows?)\b|\bwith (my mind|a word|a touch)\b|\bwithout touching\b|\b(ease|take away) .*pain\b/],
  ["perceive", /^(spot|notice|see|hear|smell|listen|watch|track|follow .*(trail|tracks))\b|\b(hidden|tracks)\b/],
  ["presence", /\b(persuade|charm|seduce|flirt|stand up to|convince|haggle|rally|inspire|intimidate|threaten|command|perform|sing|orders?|favours?|audience|sanctuary|(talk|bargain) (my|our|a) way)\b|^(get|find) (a |an |us |me )?(bed|room|seat|berth|lodgings?|invitation)\b/],
  ["reason", /^(know|recall|remember|read|study|solve|fix|repair|build|brew|mix|plan|decipher|translate|identify|name|hack|speak (?!with|to|for)\w+)\b/],
  ["agility", /\b(sneak|climb|dodge|leap|jump|swim|ride|unseen|tumble|juggle|lockpick\w*|pick (a |any |the )?(\w+ )?(locks?|pockets?)|shoot|aim)\b/],
  ["endure", /\b(march|survive|go without|shrug off|withstand|resist|hold my (breath|drink|ground)|stay awake|take a (hit|blow|beating)|keep going|sleep (in|on|out)|outlast|shield)\b/],
  ["might", /\b(lift|bash|smash|wrestle|break down|swords?|axes?|hammers?|spears?|brawl|punch|knock .*out|overpower|throw (a |any )?(man|men|person|people|boulders?|barrels?))\b/],
];

// counts is how many are under each skill already.
export function place(t, root, counts = {}) {
  const words = plain(text(t)).replace(/^(i can|i’m able to|can) /, "");
  const hand = HAND.get(words);
  if (hand) return hand;
  const open = ROOT_SKILLS[root] ?? SKILL_KEYS;
  const hit = CLEAR.find(([, re]) => re.test(words)) ?? WORDS.find(([s, re]) => open.includes(s) && re.test(words)) ?? WORDS.find(([, re]) => re.test(words));
  return hit ? hit[0] : emptiest(open, counts);
}

// ---------------------------------------------------------------- the first go
//
// How they were placed for the first few hours, kept as it was so move.js can
// tell a sheet nobody's touched since from one somebody's sorted out.

// Words that point a permission at one skill, checked in this order inside its
// Root. The first that fits wins, and one that fits nothing goes under the
// emptiest, for the player to check.
const WORDS = [
  ["attune", /\b(spirits?|ghosts?|dead|haunt|ward|curse|bad luck|omen|unseen|sense|feel|speak with|call on the|beasts?|birds?|animals?|dream|past|spoil|souls?)\b/],
  ["channel", /\b(throw|fire|flame|lightning|storm|ice|heal|mend|cast|magic|spell|conjure|burn|light a|smother|shape|element|fear in|moment of|with a word|with my mind)/],
  ["presence", /\b(persuad|charm|talk|convinc|calm|orders?|lead|command|rally|threat|people|room|royalty|house|crew|party|audience|laugh|like me|sing|speak for|old gang|comrade|dinner|crowd|obey|bargain|vanish)/],
  ["insight", /\b(lie|lying|liar|read a room|wants?|people|person|face|motive|pass as|story|question|secrets?|in charge|thinks?|habits|criminal|assassin|spy|agent|bluff|trust|rumou?r|street|buyer|mark)\b/],
  ["perceive", /\b(spot|see|notice|hear|listen|watch|track|trail|follow|find|feel|sense|scent|smell|look|scout|hidden|ambush|weather|water|search)/],
  ["reason", /\b(know|read|recall|histor|lore|law|librar|languag|study|plan|build|fix|craft|make|map|stars|script|signs|battlefield|work out|repair|brew|cook|medic|price)/],
  ["agility", /\b(run|climb|jump|leap|swim|ride|sneak|unseen|slip|dodge|quick|fast|pick|lock|hide|move|scout|sail|rigging|roof|catch|balanc|forge|steal|shoot|bow|tight|scent)/],
  ["might", /\b(lift|carry|break|bash|smash|shove|force|strik|punch|wrestl|fight|sword|axe|hammer|blade|knife|weapon|wall|throw|finish)/],
  ["endure", /\b(hold|stay on|stand|surviv|live off|march|pain|poison|cold|heat|hunger|guard|endur|tough|resist|let a blow|labour)/],
];
// The crew's own, and a few of the old builder's, placed by hand.
const PLACED = {
  "fight in a shield wall": "endure", "hold the line": "endure", "guard one person": "endure", "lift what two men can’t": "might", "fight dirty with a knife": "might",
  "fight in tight spaces": "agility", "forge a letter in any hand": "agility", "scout ahead of an army": "agility", "follow any trail": ["perceive", "agility"], "finish a fight fast": "might", "plan an ambush": "reason", "track by scent": "agility",
  "live off the land anywhere": "endure", "vanish in a crowd": "presence", "walk through a crowd unseen": "agility", "speak with the recently dead": "attune", "draw a ward the dead can’t cross": "channel",
  "find what I need in any library": "reason", "find a buyer for anything": "insight", "find a village’s dirty secrets": "insight", "keep my story straight under questions": "insight", "make a lie sound like old news": "insight",
  "know a beast’s habits": "reason", "know the watch’s habits": "reason", "know the black market’s prices": "reason", "know the history of anything old": "reason", "know the old courts’ history": "reason", "know tomorrow’s weather": "perceive",
  "know when the sea’s about to turn": "perceive", "see an object’s past": "perceive", "feel a hidden room": "perceive", "make a threat stick": "presence", "read the land for an ambush": "perceive", "read a battlefield": "reason",
  "make people laugh": "presence", "make someone like me": "presence", "calm an animal": "attune", "speak with birds": "attune", "call on the grove’s beasts": "attune", "call on an old comrade": "presence", "call on my old gang": "presence",
  "spoil food and drink": "channel", "put bad luck on someone": "channel", "put a moment of fear in someone": "channel", "know a fire-speaker’s work": "reason", "hear what the street’s saying": "insight",
};
const BY_HAND = new Map(Object.entries(PLACED).map(([t, s]) => [plain(t), s]));

export function firstPlace(t, root, counts = {}) {
  const words = plain(text(t));
  const open = ROOT_SKILLS[root] ?? SKILL_KEYS;
  const hand = [BY_HAND.get(words)].flat().find((s) => open.includes(s));
  return hand ?? WORDS.find(([s, re]) => open.includes(s) && re.test(words))?.[0] ?? emptiest(open, counts);
}
