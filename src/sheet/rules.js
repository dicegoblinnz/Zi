// The core's rules as Mo left them on 25 Dec 2026, as far as a character needs them. Pure:
// nothing here draws or saves, so the sheet, the GM's view of it and
// tests/check-rules.mjs all read them the same way. The words are in
// content/rules/ and the powers' in powers.js. notes/to-confirm.md lists every
// place a rule was still open and what the sheet does till Mo says.
//
// A character's new sheet is kept as `z` on the saved character, beside the
// old rules' build and state, which nothing here ever touches (move.js).
import { gearOf } from "./gear.js";
import { normalOwn, ownBack, ownPool } from "./own.js";
import { POWERS, powerOf } from "./powers.js";

export { AURA_USES, PICKS_AT, POWERS, UNIVERSAL, powerOf } from "./powers.js";

export const GROUPS = [
  { key: "body", name: "Body", pool: "stamina", skills: ["might", "agility", "endure"] },
  { key: "mind", name: "Mind", pool: "focus", skills: ["reason", "perceive", "insight"] },
  { key: "soul", name: "Soul", pool: "resolve", skills: ["channel", "attune", "presence"] },
];
export const SKILLS = {
  might: { name: "Might", for: "Force and power. Break a door, land a blow, carry a wounded friend." },
  agility: { name: "Agility", for: "Speed and precision. Sneak, dodge, pick a pocket, win a chase." },
  endure: { name: "Endure", for: "Keep going. Take a hit, march all night, shrug off poison or cold." },
  reason: { name: "Reason", for: "Logic and knowledge. Solve the murder, recall the history, work out the trap." },
  perceive: { name: "Perceive", for: "Notice what’s there. Spot the footprint, hear the whisper, see the blow coming." },
  insight: { name: "Insight", for: "Read people and situations. Catch the lie, know when to walk away." },
  channel: { name: "Channel", for: "Cast and shape power. Throw lightning, heal, bend the elements." },
  attune: { name: "Attune", for: "Sense and connect with the unseen. Feel magic, speak to spirits, read a cursed place." },
  presence: { name: "Presence", for: "Will and personality. Persuade the duke, command a crowd, stand firm against fear." },
};
export const SKILL_KEYS = Object.keys(SKILLS);
export const POOLS = {
  stamina: { name: "Stamina", group: "body", hits: "a blade, a fall, cold or a long chase", zero: "Your physical skills are 1 lower, and you can’t push them." },
  focus: { name: "Focus", group: "mind", hits: "a lie, an illusion or a puzzle under pressure", zero: "Your mental skills are 1 lower, and you act before you’ve seen what’s coming." },
  resolve: { name: "Resolve", group: "soul", hits: "fear, a curse, a threat or being humiliated", zero: "Channel and anything you do with your power is 1 lower, and you can’t use Aura." },
};
export const POOL_KEYS = Object.keys(POOLS);
export const groupOf = (skill) => GROUPS.find((g) => g.skills.includes(skill));
export const poolFor = (skill) => groupOf(skill)?.pool ?? "stamina";

export const STEP = 3;
export const POOL_BASE = 3;
export const MAX_CHALLENGE = 10;
// A skill's level is how much is written under it, from 0 to here.
export const MAX_LEVEL = 10;
export const START_PERMS = 6;
// How high a skill can go for now, which the whole crew shares. It goes up
// each time they bring a mountain down: 5 to start with, then 7, 9 and 10.
export const CEILINGS = [5, 7, 9, 10];
export const ceilingOf = (z) => CEILINGS[Math.min(z.falls, CEILINGS.length - 1)];
export const half = (n) => Math.ceil(n / 2);

// Each of these gives back half a pool, once a scene, and a new scene brings
// all three back.
export const RECOVER = {
  breath: { name: "Catch your breath", pool: "stamina", cost: "your action", text: "Spend an action and get back half your Stamina." },
  vice: { name: "Give in to your vice", pool: "focus", cost: "", text: "Lose something for the sake of your vice and get back half your Focus." },
  chase: { name: "Go after your aspiration", pool: "resolve", cost: "", text: "Do something towards it and get back half your Resolve." },
};
export const QUESTIONS = {
  stamina: ["What does your body need right now, and who gives it to you?", "What mark did today leave on you?", "What do you do with your hands while the others talk?"],
  focus: ["What did you notice today that nobody else did?", "What doesn’t add up yet?", "What do you write down or say out loud so you remember it?"],
  resolve: ["Who or what are you really doing this for?", "What did today cost you?", "What would make you walk away, and why haven’t you?"],
};

// ---------------------------------------------------------------- tidying up

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(Number(v)) || 0));
export const text = (v, max = 200) => (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/\s+/g, " ").trim().slice(0, max);
const long = (v, max) => (typeof v === "string" ? v : "").replace(/\r\n?/g, "\n").slice(0, max);
const list = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
export const newId = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(6)), (x) => (x % 36).toString(36)).join("");
const idOf = (v) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : newId());

export const MOST = { perms: 40, line: 200, bonds: 60, lines: 40, items: 60, traits: 30, bound: 30, notes: 20000, log: 12, story: 200, old: 60 };

// A whole new sheet out of whatever was saved: every list a list, every number
// inside what the sheet allows. It never throws, and it never drops a line a
// player wrote.
export function normal(raw = {}) {
  const r = obj(raw);
  const z = {
    v: 1,
    core: 2,
    // Its pools count every skill level (poolShift).
    sum: 2,
    // How many powers the page that saved this knew about (keepPowers).
    knows: POWERS.length,
    concept: text(r.concept),
    about: text(r.about, 300),
    // Growth points they haven't spent.
    growth: clamp(r.growth, 0, 999),
    // Mountains the crew's brought down, which is what lifts the ceiling.
    falls: clamp(r.falls, 0, CEILINGS.length - 1),
    perms: Object.fromEntries(SKILL_KEYS.map((k) => [k, list(obj(r.perms)[k]).map((t) => text(t)).filter(Boolean).slice(0, MOST.perms)])),
    powers: [],
    names: {},
    bonds: list(r.bonds).map((b) => ({
      id: idOf(b?.id), who: text(b?.who, 80),
      yours: list(b?.yours).map((t) => text(t, 300)).filter(Boolean).slice(0, MOST.lines),
      theirs: list(b?.theirs).map((t) => text(t, 300)).filter(Boolean).slice(0, MOST.lines),
      used: clamp(b?.used, 0, 99),
    })).filter((b) => b.who || b.yours.length || b.theirs.length).slice(0, MOST.bonds),
    aspiration: text(r.aspiration, 300),
    vice: text(r.vice, 300),
    items: list(r.items).map((x) => ({ t: text(x?.t ?? x, 120), note: text(x?.note, 600), ...(typeof x?.w === "string" && /^[a-z]{0,12}$/.test(x.w) ? { w: x.w } : {}), ...(x?.broken ? { broken: true } : {}) })).filter((x) => x.t).slice(0, MOST.items),
    notes: long(r.notes, MOST.notes),
    // What they've done, oldest first, in lines of their own (words.js). k marks
    // where a scene or a session started, and own is one they've put right by
    // hand, so nothing rewrites it.
    story: list(r.story).map((x) => ({ id: idOf(x?.id), t: text(x?.t, 400), ...(text(x?.n, 240) ? { n: text(x.n, 240) } : {}), ...(["scene", "session"].includes(x?.k) ? { k: x.k } : {}), ...(x?.own ? { own: true } : {}) })).filter((x) => x.t || x.k).slice(-MOST.story),
    old: list(r.old).map((s) => ({ head: text(s?.head, 60), lines: list(s?.lines).map((t) => text(t, 1000)).filter(Boolean) })).filter((s) => s.head && s.lines.length).slice(0, MOST.old),
  };
  for (const p of list(r.powers)) {
    const rule = powerOf(p?.key);
    if (!rule || z.powers.some((x) => x.key === rule.key)) continue;
    const picks = list(p.picks).filter((k, i, a) => a.indexOf(k) === i && rule.menu.some((m) => m.key === k));
    // The skill each one sits under, which it raises by 1.
    const under = Object.fromEntries(picks.map((k) => [k, SKILLS[obj(p.under)[k]] ? p.under[k] : rule.menu.find((m) => m.key === k).skill]));
    z.powers.push({ key: rule.key, picks, under, ...(rule.key === "oracle" ? { number: clamp(p.number, 0, 19) } : {}), ...(rule.key === "summoner" ? { trueName: text(p.trueName, 80), signature: text(p.signature, 300) } : {}) });
  }
  for (const [k, v] of Object.entries(obj(r.names))) if (/^[a-z-]{1,40}$/.test(k) && text(v, 60)) z.names[k] = text(v, 60);
  if (r.moved && typeof r.moved === "object") z.moved = { sig: text(r.moved.sig, 20), from: text(r.moved.from, 20), ...(r.moved.placed === 2 ? { placed: 2 } : {}), todo: list(r.moved.todo).map((t) => ({ k: text(t?.k, 20), ...(t?.say ? { say: text(t.say, 400) } : {}) })).filter((t) => t.k) };
  z.own = normalOwn(z.powers, r.own);
  z.play = normalPlay(z, r.play, r.v && r.sum !== 2);
  if (r.v && r.core !== 2) newCore(z, r);
  return z;
}
// What an old Power's worth: 1 growth point for each level past the first. The
// player adds them. A note saved on 25 Dec before that was settled still says
// to ask the GM, so it's put right as it's read and what's saved is left alone.
const powerWas = (was) => {
  const points = was - 1;
  return `You were at Power ${was}. There’s no Power number any more. Each level past the first is worth 1 growth point, so that’s ${points === 1 ? "1 point. Add it" : `${points} points. Add them`} yourself under Skills.`;
};
export const oldLine = (line) => {
  const was = Number(/^You were at Power (\d+)\. .*ask your GM/.exec(line)?.[1]);
  return was > 1 ? powerWas(was) : line;
};

// A sheet saved on the rules of 24 Dec, before levels. Everything on it stays,
// and its player's told what's different.
function newCore(z, r) {
  z.moved ??= { sig: "", from: "24-dec", todo: [] };
  const add = (k) => z.moved.todo.some((x) => x.k === k) || z.moved.todo.push({ k });
  add("levels");
  if (z.powers.some((p) => p.picks.length)) add("under");
  const was = clamp(r.power ?? 1, 1, 20);
  if (was > 1 && !z.old.some((x) => x.head === "Power")) {
    z.old.push({ head: "Power", lines: [powerWas(was)] });
    add("points");
  }
}

// A page from before 25 Dec that's still open on a phone saves only what it
// knew about, so it'd drop the rest of a sheet that's moved on. mine is that
// sheet and late is what the old page sent. What its player changed there is
// kept, and so is everything it couldn't see (src/worker/index.js).
const UNSEEN = ["old-life", "a-week-by-morning", "carry-them-all", "free-hit"];
export function keepCore(mine, late) {
  const was = (key) => list(mine.powers).find((p) => p?.key === key);
  const lost = list(mine.powers).filter((p) => p.picks.some((k) => UNSEEN.includes(k)) && !list(late.powers).some((x) => x?.key === p.key)).map((p) => ({ ...p, picks: [] }));
  // A phone that hadn't heard about something they'd bought gives its point back.
  // One of the powers on trial isn't lost, so it isn't paid back (keepPowers).
  const bought = (z) => SKILL_KEYS.reduce((n, k) => n + list(obj(z.perms)[k]).length, 0) + list(z.powers).filter((p) => !powerOf(p?.key)?.trial).reduce((n, p) => n + list(p?.picks).filter((k) => !UNSEEN.includes(k)).length, 0);
  return {
    ...late, core: 2, growth: clamp(mine.growth + Math.max(0, bought(mine) - bought(late)), 0, 999), falls: mine.falls, story: mine.story,
    powers: [...list(late.powers), ...lost].map((p) => ({ ...p, under: obj(was(p?.key)?.under), picks: [...new Set([...list(p?.picks), ...list(was(p?.key)?.picks).filter((k) => UNSEEN.includes(k))])] })),
    items: list(late.items).map((x) => ({ ...x, ...(list(mine.items).find((y) => y?.t === x?.t && (y.w || y.broken)) ?? {}), note: x?.note })),
  };
}

// The same, for a page from before the powers on trial. It doesn't know them,
// so what it sends has lost any power it hadn't heard of, and everything they
// keep for themselves.
export function keepPowers(mine, late) {
  const lost = list(mine.powers).filter((p) => powerOf(p?.key)?.trial && !list(late.powers).some((x) => x?.key === p.key));
  return { ...late, knows: mine.knows, own: obj(mine.own), powers: [...list(late.powers), ...lost] };
}

// The same, for a page that still counts the pools from permissions alone. It
// can't see the top of one that's bigger now, so what its player spent or got
// back there comes off what they really had.
export function keepPools(mine, late) {
  const had = normal(mine);
  const sent = obj(obj(late.play).pools);
  const pools = Object.fromEntries(POOL_KEYS.map((k) => {
    const seen = Math.min(had.play.pools[k], poolMax(had, k) - poolShift(had, k));
    return [k, had.play.pools[k] + (sent[k] == null ? 0 : clamp(sent[k], 0, 999) - seen)];
  }));
  return { ...late, sum: 2, play: { ...obj(late.play), pools } };
}

// Moves that only work once a scene or once a session. A few come with an
// unlock and aren't on a menu.
export const onceKey = (x) => (["scene", "session"].includes(x.once) ? x.key : x.once);
export const ONCE = {
  scene: ["burn", "ride-it", "beast-up", "still-there", "whole-crew", "the-law", "big-thing", "all-together", "lock-anything", "whole-marsh", "write-it"],
  session: ["burn-again", "here-all-along"],
};
for (const p of POWERS) for (const x of p.menu) if (ONCE[x.once]) ONCE[x.once].push(x.key);

export function normalPlay(z, raw, late = false) {
  const p = obj(raw);
  const pools = {};
  // The traits go first, since a trait's in the pools too.
  z.play = { traits: list(p.traits).map((t) => ({ id: idOf(t?.id), t: text(t?.t, 120), skill: SKILLS[t?.skill] ? t.skill : "might", kind: ["body", "mind", "soul"].includes(t?.kind) ? t.kind : "body", pts: clamp(t?.pts ?? 1, 0, 9), cost: clamp(t?.cost, 0, 9), ...(t?.lasting ? { lasting: true } : {}), ...(t?.away ? { away: true } : {}), ...(t?.size ? { size: true } : {}) })).filter((t) => t.t).slice(0, MOST.traits) };
  // late is a sheet whose pools were last counted the way they were before
  // every skill level went in, so what's in them moves up with the most.
  const fit = (k, n) => clamp(late ? clamp(n, 0, poolMax(z, k) - poolShift(z, k)) + poolShift(z, k) : n, 0, poolMax(z, k));
  for (const k of POOL_KEYS) pools[k] = obj(p.pools)[k] == null ? poolMax(z, k) : fit(k, p.pools[k]);
  const once = {};
  for (const k of ["breath", "vice", "chase", "reabsorb", "adapt", "warcry", "truth", "armour", "armour-focus", "armour-resolve", "shield", "gear", ...ONCE.scene, ...ONCE.session]) if (obj(p.once)[k]) once[k] = true;
  // Taking stock was how you got Focus back before.
  if (obj(p.once).stock) once.vice = true;
  const asked = {};
  for (const k of POOL_KEYS) if ([0, 1, 2].includes(obj(p.asked)[k])) asked[k] = p.asked[k];
  const copy = p.copy && typeof p.copy === "object" ? Object.fromEntries(POOL_KEYS.map((k) => [k, clamp(p.copy[k], 0, 99)])) : null;
  return {
    pools,
    aura: clamp(p.aura ?? 1, 0, 1),
    once, asked,
    summons: clamp(p.summons, 0, 9999),
    bound: list(p.bound).map((b) => ({ id: idOf(b?.id), name: text(b?.name, 80), ch: clamp(b?.ch, 1, MAX_CHALLENGE), max: clamp(b?.max ?? 1, 1, 999), hits: clamp(b?.hits ?? b?.max ?? 1, 0, clamp(b?.max ?? 1, 1, 999)), out: Boolean(b?.out), stored: Boolean(b?.stored), note: text(b?.note, 300) })).filter((b) => b.name).slice(0, MOST.bound),
    fury: clamp(p.fury, 0, poolMax(z, "stamina")),
    rage: Boolean(p.rage),
    after: p.after === "lose" || p.after === "step" ? p.after : "",
    traits: z.play.traits,
    linked: list(p.linked).slice(0, 3).map((t) => text(t, 60)),
    copy,
    ...(p.start && typeof p.start === "object" ? { start: Object.fromEntries(POOL_KEYS.map((k) => [k, fit(k, p.start[k])])) }
      // Nothing's been spent, so this is the start of their first scene.
      : picksIn(z, "oracle") && POOL_KEYS.every((k) => pools[k] === poolMax(z, k)) ? { start: { ...pools } } : {}),
    log: list(p.log).map((x) => ({ t: text(x?.t, 200), n: text(x?.n, 80) })).filter((x) => x.t).slice(0, MOST.log),
  };
}
export const fresh = (o = {}) => normal({ core: 2, sum: 2, ...o });

// A line in their story. Two breaks in a row are one, and so is a scene right
// after a session.
export function tell(z, t, { n = "", k = "" } = {}) {
  const last = z.story.at(-1);
  if (k && last?.k && !last.own) {
    if (k === "session") Object.assign(last, { k, t: text(t, 400) });
    return last;
  }
  const x = { id: newId(), t: text(t, 400), ...(n ? { n: text(n, 240) } : {}), ...(k ? { k } : {}) };
  z.story.push(x);
  if (z.story.length > MOST.story) z.story.splice(0, z.story.length - MOST.story);
  // The numbers behind a roll only matter for a while, and the words are what
  // they keep, so an old line's numbers go and the character stays small.
  for (const old of z.story.slice(0, -40)) delete old.n;
  return x;
}
// The lines since the last break, for the top of the sheet.
export const thisScene = (z) => z.story.slice(z.story.findLastIndex((x) => x.k) + 1);

// ---------------------------------------------------------------- the numbers

export const powerIn = (z, key) => z.powers.find((p) => p.key === key) ?? null;
export const picksIn = (z, key) => powerIn(z, key)?.picks.length ?? 0;
export const hasPick = (z, key, ability) => Boolean(powerIn(z, key)?.picks.includes(ability));
export const unlocked = (z, key, at) => picksIn(z, key) >= at;
export const unlocksIn = (z, key) => (powerOf(key)?.unlocks ?? []).filter((u) => unlocked(z, key, u.at));
export const nextUnlock = (z, key) => (powerOf(key)?.unlocks ?? []).find((u) => !unlocked(z, key, u.at)) ?? null;

export const permsIn = (z, group) => GROUPS.find((g) => g.key === group).skills.reduce((n, s) => n + z.perms[s].length, 0);
export const permCount = (z) => SKILL_KEYS.reduce((n, s) => n + z.perms[s].length, 0);
// Traits under a skill work as permissions, and the first raises it by 1, and
// its pool with it. One grafted on a friend (away) is theirs to count.
export const traitsOn = (z, skill) => (z.play?.traits ?? []).filter((t) => t.skill === skill && !t.away);
// Their abilities under a skill, each with the power it's from.
export const abilitiesOn = (z, skill) => z.powers.flatMap((p) => p.picks.filter((k) => p.under[k] === skill).map((k) => ({ p: p.key, x: powerOf(p.key).menu.find((m) => m.key === k) })));
// Everything they've bought under it, which is its level till it's full.
export const boughtOn = (z, skill) => z.perms[skill].length + abilitiesOn(z, skill).length;
// Nothing more goes under one that's at the ceiling. Someone who was already
// past it keeps what they've got.
export const isFull = (z, skill) => boughtOn(z, skill) >= ceilingOf(z);
// One trait can take it 1 higher, past what's full, and a second doesn't.
// Being bigger or smaller (size) only says what they can do. The speaker's
// woken tool works like a trait.
export const liftOn = (z, skill) => (traitsOn(z, skill).some((t) => !t.size) || (z.own?.speaker?.tool && z.own.speaker.fits === skill) ? 1 : 0);
export const levelIn = (z, skill) => Math.min(MAX_LEVEL, boughtOn(z, skill)) + liftOn(z, skill);
export const bestLevel = (z) => Math.max(...SKILL_KEYS.map((s) => levelIn(z, s)));

// The three skills in a group added up, with permissions and abilities both.
export const levelsIn = (z, group) => GROUPS.find((g) => g.key === group).skills.reduce((n, s) => n + Math.min(MAX_LEVEL, boughtOn(z, s)), 0);
// And what's on them for now, 1 for each skill with a trait or a woken tool.
export const liftsIn = (z, group) => GROUPS.find((g) => g.key === group).skills.reduce((n, s) => n + liftOn(z, s), 0);
// Till the afternoon of 25 Dec the pools only counted permissions. This is how
// far one's most has moved since, for a sheet that was saved before then.
const poolShift = (z, pool) => levelsIn(z, POOLS[pool].group) + liftsIn(z, POOLS[pool].group) - permsIn(z, POOLS[pool].group);

// 3, every skill level in its group, and whatever a power adds.
export function poolMax(z, pool) {
  let n = POOL_BASE + levelsIn(z, POOLS[pool].group) + liftsIn(z, POOLS[pool].group);
  if (pool === "focus") n += picksIn(z, "oracle") + (hasPick(z, "oracle", "still-mind") ? 2 : 0);
  if (pool === "stamina") n += picksIn(z, "berserker") + (hasPick(z, "berserker", "iron-hide") ? 2 : 0);
  return Math.max(0, n + ownPool(z, pool).reduce((a, [, by]) => a + by, 0));
}
// Where a pool's number comes from, for its tip.
export function poolParts(z, pool) {
  const out = [["Everyone starts on", POOL_BASE], [`${GROUPS.find((g) => g.pool === pool).name} skills, added up`, levelsIn(z, POOLS[pool].group)]];
  if (liftsIn(z, POOLS[pool].group)) out.push([picksIn(z, "shifter") ? "Traits you’ve grown" : "The tool you’ve woken", liftsIn(z, POOLS[pool].group)]);
  if (pool === "focus" && picksIn(z, "oracle")) out.push(["Oracle picks", picksIn(z, "oracle")]);
  if (pool === "focus" && hasPick(z, "oracle", "still-mind")) out.push(["Still mind", 2]);
  if (pool === "stamina" && picksIn(z, "berserker")) out.push(["Berserker picks", picksIn(z, "berserker")]);
  if (pool === "stamina" && hasPick(z, "berserker", "iron-hide")) out.push(["Iron hide", 2]);
  return [...out, ...ownPool(z, pool)];
}
export const isOut = (z) => POOL_KEYS.every((k) => z.play.pools[k] === 0);

export const levelOf = (b) => Math.max(b.yours.length, b.theirs.length);
export const callsLeft = (b) => Math.max(0, levelOf(b) - b.used);

// ---------------------------------------------------------------- spending

// Take n from a pool, or from another at double (willpower). It's false, with
// nothing taken, when there isn't enough. Every Stamina a berserker spends
// comes back as Fury.
export function canPay(z, pool, n, from = pool) {
  return n >= 0 && (z.play.pools[from] ?? 0) >= (from === pool ? n : n * 2);
}
export function pay(z, pool, n, from = pool) {
  if (!canPay(z, pool, n, from)) return false;
  const took = from === pool ? n : n * 2;
  z.play.pools[from] -= took;
  if (from === "stamina") gainFury(z, took);
  return true;
}
// Every way to pay n from a pool that this character can afford right now.
export const waysToPay = (z, pool, n) => POOL_KEYS.filter((k) => canPay(z, pool, n, k)).sort((a, b) => (b === pool) - (a === pool));

export function gainFury(z, n) {
  if (!unlocked(z, "berserker", 1)) return;
  z.play.fury = Math.min(poolMax(z, "stamina"), z.play.fury + n);
  // A Rage only ends if the Fury's still gone when the round is.
  if (z.play.after && n > 0) Object.assign(z.play, { rage: true, after: "" });
  if (unlocked(z, "berserker", 3) && z.play.fury >= 3) z.play.rage = true;
}
export function spendFury(z, n = 1) {
  if (z.play.fury < n) return false;
  z.play.fury -= n;
  if (z.play.rage && z.play.fury === 0) endRage(z);
  return true;
}
function endRage(z) {
  z.play.rage = false;
  z.play.after = unlocked(z, "berserker", 7) ? "step" : "lose";
}
export const furyStep = (z) => (unlocked(z, "berserker", 9) ? 2 : 1);

// Damage off a pool. In a Rage, a hit on Stamina drains Fury first. What's
// left over an empty pool takes 2 from another for each, from `then` first if
// it's given. Says what it took, for the line on the sheet.
export function hurt(z, pool, n, { then = null } = {}) {
  const p = z.play;
  const took = { fury: 0, stamina: 0, focus: 0, resolve: 0 };
  let left = Math.max(0, Math.trunc(n));
  if (pool === "stamina" && p.rage && left) {
    took.fury = Math.min(p.fury, left);
    p.fury -= took.fury;
    left -= took.fury;
    if (p.fury === 0) endRage(z);
  }
  took[pool] = Math.min(p.pools[pool], left);
  p.pools[pool] -= took[pool];
  let spill = (left - took[pool]) * 2;
  const others = POOL_KEYS.filter((k) => k !== pool).sort((a, b) => (b === then) - (a === then) || p.pools[b] - p.pools[a]);
  for (const k of others) {
    const t = Math.min(p.pools[k], spill);
    p.pools[k] -= t;
    took[k] += t;
    spill -= t;
  }
  return { ...took, out: isOut(z) };
}
export function heal(z, pool, n) {
  const was = z.play.pools[pool];
  z.play.pools[pool] = Math.min(poolMax(z, pool), was + Math.max(0, n));
  return z.play.pools[pool] - was;
}

// ---------------------------------------------------------------- the roll

// How a roll stands before it's thrown: their level in the skill, with what's
// on it, against the challenge. The gap's worth 3 a level to whoever's ahead.
// Something that can fight back rolls a d20 of its own, however weak it is.
// Something that can't is a set number, and if they're good enough for it they
// don't roll. The lowest a skill goes is 0.
//   skill, ch       the skill, and the challenge it's against
//   fights          whether it can fight back
//   push            steps bought from a pool, already paid for
//   off             steps taken off to pay for abilities (pushing yourself)
//   more            steps from anywhere else: a bond, a friend's help or Open up
//   power           it uses one of your powers (Resolve 0 drops it a step)
//   defend          it's a defence, so it isn't your next action after a Rage
export function rollOf(z, { skill, ch = 1, fights = true, push = 0, off = 0, more = 0, power = false, defend = false }) {
  const parts = [[SKILLS[skill].name, levelIn(z, skill)]];
  const pool = poolFor(skill);
  // A deceiver who's told themselves they're fine is.
  const empty = (k) => z.play.pools[k] === 0 && !z.own?.deceiver?.fine;
  if (pool === "stamina" && empty("stamina")) parts.push(["Stamina’s on 0", -1]);
  if (pool === "focus" && empty("focus")) parts.push(["Focus is on 0", -1]);
  if ((skill === "channel" || power) && empty("resolve")) parts.push(["Resolve’s on 0", -1]);
  if (z.play.after === "step" && !defend) parts.push(["Your Rage just ended", -1]);
  // What drags a skill down can't take it under 0, so a push still counts.
  const base = Math.max(0, parts.reduce((n, [, x]) => n + x, 0));
  if (push) parts.push(["Pushed up", push]);
  if (off) parts.push(["Paying with the roll", -off]);
  if (more) parts.push([more > 0 ? "Help" : "Against you", more]);
  const level = Math.max(0, base + push - off + more);
  const gap = level - ch;
  return { parts, base, level, ch, gap, fights, need: -gap * STEP, sure: !fights && gap >= 0, far: fights ? -gap * STEP > 19 : -gap * STEP > 20 };
}
// Their level in a skill right now, with a pool on 0 taken off it.
export const levelNow = (z, skill, o = {}) => rollOf(z, { skill, ...o }).base;
// A physical action can't be pushed at Stamina 0, by a pool or off the roll.
export const canPush = (z, skill) => !(poolFor(skill) === "stamina" && z.play.pools.stamina === 0 && !z.own?.deceiver?.fine);

// Where it landed. foe is its d20, or null when it can't fight back. With no
// die (you didn't need to roll) it's a plain success.
export function resultOf({ die = null, foe = null, gap }) {
  if (die == null) return { over: 0, ok: true, steps: 0, theirs: 0, plain: true, sure: true };
  const total = die + Math.max(0, gap) * STEP;
  const target = (foe ?? 0) + Math.max(0, -gap) * STEP;
  const over = total - target;
  return { total, target, over, ok: over >= 0, steps: over >= 0 ? Math.floor(over / STEP) : 0, theirs: over < 0 ? Math.floor(-over / STEP) : 0, plain: Math.abs(over) < STEP, sure: false };
}
// Failing to defend costs you 1, and 1 more for each step they got.
export const costOf = (r) => (r.ok ? 0 : 1 + r.theirs);

// A die that gives you an Aura: a natural 20, or the oracle's own number.
export const auraDie = (z, die) => (die === 20 ? "20" : unlocked(z, "oracle", 3) && powerIn(z, "oracle").number && powerIn(z, "oracle").number === die ? "number" : "");

// ---------------------------------------------------------------- the scene

export function recover(z, key) {
  const r = RECOVER[key];
  if (!r || z.play.once[key]) return 0;
  z.play.once[key] = true;
  return heal(z, r.pool, half(poolMax(z, r.pool)));
}
// A new scene: the once-a-scene moves are back, the host's gone, the bound go
// back to their pacts, and traits drop, bar one that lasts.
export function newScene(z) {
  const p = z.play;
  p.once = Object.fromEntries(["truth", ...ONCE.session].filter((k) => p.once[k]).map((k) => [k, true]));
  p.summons = 0;
  for (const b of p.bound) b.out = false;
  p.copy = null;
  ownBack(z, "scene");
  const stays = hasPick(z, "shifter", "lasting-trait") ? p.traits.find((t) => t.lasting) : null;
  dropTraits(z, (t) => t !== stays);
  // An oracle can rewind to here.
  if (picksIn(z, "oracle")) p.start = { ...p.pools };
  else delete p.start;
}
// The oracle's Aura: the scene plays again from its start, with every pool
// back where it was. False when the phone never saw it start.
export function rewind(z) {
  const start = z.play.start;
  if (start) z.play.pools = { ...start };
  // A shield that took a blow in it never did.
  const shield = z.play.once.shield && z.items.find((x) => x.broken && gearOf(x)?.whole);
  if (shield) delete shield.broken;
  newScene(z);
  return Boolean(start);
}
// A rest: half of every pool, and all of one whose question you answered.
// answered is { stamina: 0..2 }, and the same question can't fill it twice
// running.
export function rest(z, answered = {}) {
  const got = {};
  for (const k of POOL_KEYS) {
    const q = answered[k];
    const fills = [0, 1, 2].includes(q) && z.play.asked[k] !== q;
    got[k] = heal(z, k, fills ? 9999 : half(poolMax(z, k)));
    if (fills) z.play.asked[k] = q;
    else delete z.play.asked[k];
  }
  ownBack(z, "rest");
  return got;
}
export function newSession(z) {
  z.play.aura = 1;
  for (const b of z.bonds) b.used = 0;
  for (const k of ["truth", ...ONCE.session]) delete z.play.once[k];
  ownBack(z, "session");
}

// ---------------------------------------------------------------- the powers

const DICE = [4, 6, 8, 10, 12, 20];
export const summonDie = (z, greater = false) => {
  const n = picksIn(z, "summoner");
  if (!n) return 0;
  const i = Math.min(4, Math.floor((n - 1) / 2));
  return DICE[greater ? i + 1 : i];
};
export const pactsOf = (z) => picksIn(z, "summoner");
export const boundCost = (ch) => ch * 5;
// A summon takes the die up 1, to 20 and no further.
export const summonRoom = (die) => Math.max(0, 20 - die);

export const traitPool = { body: "stamina", mind: "focus", soul: "resolve" };
export const traitPoints = (z) => picksIn(z, "shifter");
export const pointsUsed = (z) => z.play.traits.reduce((n, t) => n + t.pts, 0);
export const soakOf = (z, t) => (t.kind === "body" && hasPick(z, "shifter", "thick-hide") ? 4 : 3);
// how: "action" (2 from its pool), "double" (4, no action) or "points" (2 trait
// points and 2 from its pool, no action, from the 7th pick).
export function growTrait(z, { t, skill, kind, how = "action", away = false }) {
  const pts = how === "points" ? 2 : 1;
  const cost = how === "double" ? 4 : 2;
  if (!text(t) || pointsUsed(z) + pts > traitPoints(z)) return null;
  if (how === "points" && !unlocked(z, "shifter", 7)) return null;
  if (!pay(z, traitPool[kind], cost)) return null;
  const trait = { id: newId(), t: text(t, 120), skill, kind, pts, cost, ...(away ? { away: true } : {}) };
  return addTrait(z, trait);
}
const mostNow = (z) => Object.fromEntries(POOL_KEYS.map((k) => [k, poolMax(z, k)]));
// A trait going on lifts its skill's pool by 1, and what's in it.
export function addTrait(z, trait) {
  const was = mostNow(z);
  z.play.traits.push(trait);
  for (const k of POOL_KEYS) z.play.pools[k] += poolMax(z, k) - was[k];
  return trait;
}
// And one going takes the 1 off the most, but what's in the pool only drops if
// it's over that. Reabsorbing gives back what the trait cost, so the 1 it put
// in the pool goes back too, or it'd be a free point.
export function dropTraits(z, go, { back = false } = {}) {
  const was = mostNow(z);
  const gone = z.play.traits.filter(go);
  z.play.traits = z.play.traits.filter((t) => !gone.includes(t));
  for (const k of POOL_KEYS) {
    const max = poolMax(z, k);
    const paid = back ? gone.reduce((n, t) => n + (traitPool[t.kind] === k ? t.cost : 0), 0) - (was[k] - max) : 0;
    z.play.pools[k] = clamp(z.play.pools[k] + paid, 0, max);
  }
  z.play.fury = Math.min(z.play.fury, poolMax(z, "stamina"));
}
export const shiftSize = (z) => (unlocked(z, "shifter", 9) ? 3 : unlocked(z, "shifter", 5) ? 2 : 1);
export const makeCopy = (z) => Object.fromEntries(POOL_KEYS.map((k) => [k, half(z.play.pools[k])]));

