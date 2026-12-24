// What a character did, in a line of their own (the Story, and the biggest
// words on a roll once it's landed). It only ever says what the player tapped
// or typed. It's all told as it happens ("I hold the line"), the way people
// say it at the table, so their own words can go in just as they typed them.
import { SKILLS } from "./rules.js";

export const bare = (s) => String(s ?? "").trim().replace(/[.…\s]+$/, "");
// With a full stop on it, unless it's already got something there.
export const end = (s) => (/([.!?…]["”'’]?|[^\p{L}\p{N})"”'’])$/u.test(s) ? s : `${s}.`);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const low = (s) => (/^(I\b|[A-Z][a-z]+ [A-Z])/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

// Things people do. Only ever used to tell "climb a wall" from "sailor", and
// "I grab the rope" from "I grabbed the rope".
const DO = new Set("hold take make fight throw speak find feel go hit run swing shoot cut put set shut get give come see say tell stand sit break catch bring buy build draw drive eat fall fly hide keep lead leave let light lose meet pay ride ring rise send shake sing slide spin steal stick strike swear sweep swim teach tear wake win write bend bind bite blow creep dig fling hang hurt kneel weave wind do begin choose freeze grow lay sell spend split spread beg step wrap read leap signal lie try hear ask answer aim attack bargain bash bark block bluff call carry charge chase check climb close cover crack crawl cross dash dive dodge drag drop duck enter escape examine follow force forge grab hack haul heal help hurl hush jump kick knock lash lift listen lock look lower lunge lure move nudge offer open pass pick play point pour pray press pull punch push question race raise ram reach roar roll rush scan scare scout scream search shape shield shout shove slam slash slice slip smash sneak snatch spot sprint squeeze stab stalk stare start steady stop study summon tackle talk taunt tempt threaten tip toss touch track trap trick trip tug turn unlock use vault visit wait walk warn watch wave whisper whistle work yell yank sense smell taste cook brew sew sail navigate negotiate charm seduce persuade convince intimidate mend repair fix craft carve paint perform dance disguise decipher translate remember recognise identify command calm comfort inspire curse bless banish conjure cast burn melt know think balance lay palm bet".split(" "));
const first = (t) => t.match(/^\w*/)[0].toLowerCase();
// Someone called Chase, and a shield bash, start with something you can do and
// aren't one.
const isAct = (t) => {
  const [, next = ""] = t.toLowerCase().split(/\s+/);
  return DO.has(first(t)) && !DO.has(next) && !(/^[A-Z]/.test(t) && /[^s]s$/.test(next) && !["his", "its", "this"].includes(next));
};
// "I grab the rope" as "I try to grab the rope", or "" when it can't be sure
// it'd still say what they meant.
export function trying(t) {
  const m = t.match(/^I ([a-z]+)\b(.*)$/);
  if (!m || !DO.has(m[1])) return "";
  const rest = m[2].replace(/ and (an? |my )?(\w+)/g, (all, a, w) => (a || DO.has(w) || / and \w+$/.test(m[2]) ? "" : all));
  if (/[,;:.!?“”"] ?| (and|then|but|so|while|until|because|when|as) /.test(rest)) return "";
  return m[1] === "try" ? t : `I try to ${m[1]}${m[2]}`;
}
// Words that already have someone or something doing it.
const OWN = /^(i['’]|my|our|we|he|she|they|it|it['’]s|the|a|an|his|her|their|this|that|there|you|your|is|are|not|no|yes)\b/i;
// What they typed, as a sentence that starts with I.
export const said = (words) => {
  const t = bare(words).replace(/^i\b/, "I");
  if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(t)) return "";
  if (/^I\b/.test(t)) return t;
  if (OWN.test(t) || !/^[a-z]/i.test(t) || /^\S+( \S+)?[!?]$/.test(t)) return cap(t);
  // A capital on a word that isn't something you do could be a name.
  return /^[A-Z]/.test(t) && !isAct(t) ? t : `I ${low(t)}`;
};

// How each skill stops something that's coming at you.
export const STOP = {
  might: "block it", agility: "dodge it", endure: "take it and stay standing",
  reason: "work it out", perceive: "see it in time", insight: "see through it",
  channel: "turn it aside", attune: "feel it in time", presence: "stare it down",
};

// The line for a roll. line's the permission they went with, words what they
// typed, who what came at them, and v how it landed (rules.resultOf).
// The steps and what it cost go under it in small, since they're not something
// the character would say.
export function lineFor({ mode = "act", skill, line = "", words = "", who = "", v }) {
  const came = mode === "defend" && who ? `${cap(bare(who))} comes at me. ` : "";
  const typed = said(words) || (mode === "defend" ? `I ${STOP[skill]}` : "");
  if (typed) {
    const t = v.ok ? "" : trying(typed);
    return came + (v.ok ? end(typed) : t ? `${t}, but ${mode === "defend" ? "it gets through" : "it doesn’t work"}.` : `${end(typed)} It doesn’t work.`);
  }
  if (!v.ok && ABOUT_ME.test(bare(line))) return `${bare(line).replace(/[!?]+$/, "")}, but not this time.`;
  return v.ok ? `${doing(line, skill)}.` : `${bare(uses(line, skill))}, and it doesn’t work.`;
}
// A line of theirs that's a whole sentence about them, and not just "Sailor".
const ABOUT_ME = /\b(I|I['’]m|I['’]ve|me|my)\b/;
const uses = (line, skill) => `I use ${SKILLS[skill].name}${bare(line) ? ` (${bare(line)})` : ""}`;
// One of their lines, being done: "I can hold the line" is "I hold the line".
// "Any lock" is one they can and not one they did, so that stays as it is.
export function doing(line, skill) {
  const t = bare(line).replace(/[!?]+$/, "");
  if (!ABOUT_ME.test(t)) return `${uses(line, skill)}, and it works`;
  if (!/^I can (?!not\b)/.test(t)) return t;
  return /^I can be\b|\b(any\w*|every\w*|all|most|almost|ever|never|twice|or|better|faster|further|longer|if|without)\b/i.test(t) ? `${t}, and I ${/^I can be\b/.test(t) ? "am" : "do"}` : t.replace(/^I can /, "I ");
}
// A permission as they'd say it: "climb a wall" is "I can climb a wall".
export function asPerm(words) {
  const t = bare(words).replace(/^can /i, "");
  if (!t || /^I\b/i.test(t)) return t.replace(/^i\b/, "I");
  const thing = /^\w+ (an?|the|any|my|people|someone|through|with|into?|on|over|up|out|to|from|off|past|like)\b|[^s]s$/i.test(t);
  if (/^(?!(he|she|they|it|we|you|my|our|the|an?|of|from)\b)[a-z]+ (an?|the|any|my|someone|people|into|through)\b/.test(t)) return `I can ${t}`;
  return DO.has(first(t)) && !/^\w+ \w+ing\b/.test(t) && (/^[a-z]/.test(t) || thing) ? `I can ${low(t)}` : t;
}
