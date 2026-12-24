// What a character did, in a line of their own (the Story, and the biggest
// words on a roll once it's landed). It only ever says what the player tapped
// or typed. Their own words are put in the past when that's safe, and left
// exactly as they are when it isn't, so it never says something they didn't.
import { SKILLS } from "./rules.js";

export const bare = (s) => String(s ?? "").trim().replace(/[.…\s]+$/, "");
// With a full stop on it, unless it's already got something there.
export const end = (s) => (/([.!?…]["”'’]?|[^\p{L}\p{N})"”'’])$/u.test(s) ? s : `${s}.`);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const low = (s) => (/^(I\b|[A-Z][a-z]+ [A-Z])/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
const steps = (n) => `${n} step${n === 1 ? "" : "s"}`;

const PAST = Object.fromEntries("hold held,take took,make made,fight fought,throw threw,speak spoke,find found,feel felt,go went,hit hit,run ran,swing swung,shoot shot,cut cut,put put,set set,shut shut,get got,give gave,come came,see saw,say said,tell told,stand stood,sit sat,break broke,catch caught,bring brought,buy bought,build built,draw drew,drive drove,eat ate,fall fell,fly flew,hide hid,keep kept,lead led,leave left,let let,light lit,lose lost,meet met,pay paid,ride rode,ring rang,rise rose,send sent,shake shook,sing sang,slide slid,spin spun,steal stole,stick stuck,strike struck,swear swore,sweep swept,swim swam,teach taught,tear tore,wake woke,win won,write wrote,bend bent,bind bound,bite bit,blow blew,creep crept,dig dug,fling flung,hang hung,hurt hurt,kneel knelt,weave wove,wind wound,do did,begin began,choose chose,freeze froze,grow grew,lay laid,sell sold,spend spent,split split,spread spread,beg begged,step stepped,wrap wrapped,read read,leap leapt,signal signalled,lie lied,try tried".split(",").map((x) => x.split(" ")));
// Ones that only need an ending. A word that's on neither list isn't changed.
const PLAIN = new Set("ask answer aim attack bargain bash bark block bluff call carry charge chase check climb close cover crack crawl cross dash dive dodge drag drop duck enter escape examine follow force forge grab hack haul heal help hurl hush hold jump kick knock lash lift listen lock look lower lunge lure move nudge offer open pass pick play point pour pray press pull punch push question race raise ram reach roar roll rush scan scare scout scream search shape shield shout shove slam slash slice slip smash sneak snatch sprint squeeze stab stalk stare start steady stop study summon tackle talk taunt tempt threaten tip toss touch track trap trick trip tug turn unlock use vault visit wait walk warn watch wave whisper whistle work yell yank".split(" "));
function past(v) {
  if (PAST[v]) return PAST[v];
  if (!PLAIN.has(v)) return "";
  if (v === "lie") return "lied";
  if (v.endsWith("e")) return `${v}d`;
  if (/[^aeiou]y$/.test(v)) return `${v.slice(0, -1)}ied`;
  if (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(v)) return `${v}${v.at(-1)}ed`;
  return `${v}ed`;
}
// "I ask the dead librarian" as { did: "I asked the dead librarian", tried: "I
// tried to ask the dead librarian" }, or null when it can't be sure.
export function told(words) {
  const t = bare(words).replace(/^i\b/, "I");
  const m = t.match(/^(?:I (?:can |try to |want to )?)?([a-z]+)\b(.*)$/i);
  if (!m) return null;
  const v = m[1].toLowerCase();
  const rest = m[2];
  const next = rest.trim().split(/\s+/)[0].toLowerCase();
  const did = past(v);
  // A second thing they do ("and pull him back") would need changing too, and
  // so would anything after a full stop.
  if (!did || /[,;:.!?“”"] ?| (and|then|but|so|while|until|because|when|as) /.test(rest)) return null;
  if (next === "not" || (v === "lie" && !["to", "about"].includes(next)) || (v === "see" && ["if", "whether"].includes(next))) return null;
  // Someone called Chase, and a shield bash.
  if (!/^I\b/.test(t) && (/[^s]s$/.test(next) && !["his", "its", "this"].includes(next) && /^[A-Z]/.test(t) || past(next))) return null;
  return { did: `I ${did}${rest}`, tried: v === "try" ? `I tried${rest}` : `I tried to ${v}${rest}` };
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
  return /^[A-Z]/.test(t) && !(past(t.match(/^\w+/)[0].toLowerCase()) && (told(t) || / (and|then) /.test(t))) ? t : `I ${low(t)}`;
};

// How each skill stops something that's coming at you: to do, done.
export const STOP = {
  might: ["block it", "blocked it"], agility: ["dodge it", "dodged it"], endure: ["take it and stay standing", "took it and stayed standing"],
  reason: ["work it out", "worked it out"], perceive: ["see it in time", "saw it in time"], insight: ["see through it", "saw through it"],
  channel: ["turn it aside", "turned it aside"], attune: ["feel it in time", "felt it in time"], presence: ["stare it down", "stared it down"],
};

// The line for a roll. line's the permission they went with, words what they
// typed, who what came at them, v how it landed (rules.resultOf) and lost what
// it took off them, as words.
export function lineFor({ mode = "act", skill, line = "", words = "", who = "", v, lost = "" }) {
  const by = v.steps ? ` ${cap(steps(v.steps))} to spare.` : v.theirs ? ` ${cap(steps(v.theirs))} short.` : v.sure ? "" : v.over === 0 ? " Exactly enough." : v.ok ? "" : " Just short.";
  const cost = lost ? ` It cost me ${lost}.` : "";
  if (mode === "defend") {
    const came = who ? `${cap(bare(who))} came at me. ` : "";
    return `${came}${v.ok ? `I ${STOP[skill][1]}.` : `I tried to ${STOP[skill][0]}.`}${by}${cost}`;
  }
  const typed = said(words);
  const t = typed && !/[!?]$/.test(typed) ? told(words) : null;
  if (t) return `${v.ok ? t.did : t.tried}.${by}${cost}`;
  const what = typed || mine(line, skill);
  const can = !typed && /^I can (?!not\b)/.test(what);
  return can ? `${what.replace(/[!?]+$/, "")}${v.ok ? ", and I did." : ", but not this time."}${by}${cost}` : `${end(what)} ${v.ok ? "It worked." : "It didn’t work."}${by}${cost}`;
}
// A permission that isn't written as a sentence ("Sailor") goes with its skill.
function mine(line, skill) {
  const t = bare(line);
  return !t ? `I used ${SKILLS[skill].name}` : /^I\b/.test(t) ? t : `I used ${SKILLS[skill].name} (${t})`;
}
