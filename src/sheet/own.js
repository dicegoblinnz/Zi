// What each of the powers on trial keeps for itself while you play: a pile of
// dice, a song, who's in the circle. It's all in z.own, a place for each power
// by its key, and nothing here draws or saves. tracks.js draws it, and the
// words and numbers are in powers/, a file for each.
//
// KEEPS says what's in there. Each thing has a kind, and when it goes back to
// how it started (back: "scene" or "session", and with none it stays):
//   n      a number, from 0 to most, starting at start
//   flag   on or off
//   text   something they've written
//   set    some of the things in of
//   dice   d6s, as they came up
//   list   things with fields of their own, up to most of them
import { powerOf } from "./powers.js";

const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(Number(v)) || 0));
const words = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/\s+/g, " ").trim().slice(0, max);
const idFor = (v) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : Array.from(globalThis.crypto.getRandomValues(new Uint8Array(6)), (x) => (x % 36).toString(36)).join(""));
export const nums = (key) => powerOf(key).nums;

const n = (most, start = 0, back = "") => ({ kind: "n", most, start, back });
const flag = (back = "") => ({ kind: "flag", back });
const line = (max = 200, back = "") => ({ kind: "text", max, back });
const set = (of, back = "") => ({ kind: "set", of, back });
// lo 0 is one that's been added and not rolled yet.
const dice = (most, lo = 1) => ({ kind: "dice", most, lo, back: "scene" });
const list = (of, most, back = "") => ({ kind: "list", of, most, back });

export const PLACES = ["eyes", "mouth", "hands", "chest", "back", "legs"];
export const LOCKS = [["legs", "Bolas"], ["hands", "Cuffs"], ["voice", "Whip"], ["eyes", "Net"], ["soul", "Dust"]];
const ELEMENTS = nums("elementalist").elements;
const SKILL = /^(might|agility|endure|reason|perceive|insight|channel|attune|presence)$/;

export const KEEPS = {
  blade: { techs: list({ t: line(60), how: line(200) }, 40), chain: list({ t: line(60) }, 40, "scene"), student: line(120) },
  bulwark: { blows: list({ t: line(120), w: n(20, 1), kept: flag() }, 30) },
  gatherer: { pile: dice(60, 0), burst: flag("scene"), packed: flag() },
  packmate: { name: line(60), temper: line(200), hurt: n(60), linked: flag("scene"), paws: list({ t: line(120) }, 3) },
  scarred: { scars: set(PLACES), open: set(PLACES, "scene"), cover: line(10), from: line(10, "scene"), to: line(10, "scene"), black: flag("scene"), burnt: { kind: "pools" }, raised: { kind: "pools" }, pocket: line(120) },
  shade: { gone: flag("scene"), moments: n(20, 0, "scene"), used: n(20, 0, "session") },
  quickmind: { beats: n(20, 3, "scene"), bought: n(9, 0, "scene"), drills: list({ t: line(120) }, 20) },
  deceiver: { lies: list({ t: line(200), who: line(80), steps: n(40), focus: n(9), stays: flag() }, 20), names: list({ t: line(80) }, 20), fine: flag("scene") },
  seeker: { files: list({ who: line(80), always: line(200), cant: line(200), needs: line(200), hiding: line(200) }, 30), made: line(200) },
  broker: { debts: list({ who: line(80), what: line(200) }, 30) },
  speaker: { awake: list({ t: line(80), spirit: flag(), whole: flag(), grudge: flag() }, 20, "scene"), mate: line(80), tool: line(80, "scene"), fits: { kind: "text", max: 10, back: "scene", like: SKILL } },
  elementalist: { known: set(ELEMENTS), stirred: set(ELEMENTS, "scene"), free: n(20, 0, "scene"), left: line(400, "scene") },
  scribe: { lines: list({ on: line(80), when: line(200), then: line(200), n: n(9, 1), big: flag() }, 30) },
  brewer: { hand: dice(30), rolled: flag("scene"), bottle: line(200), perfect: flag("scene") },
  mender: { circle: list({ who: line(80), foe: flag(), big: flag(), took: n(9) }, 30), middle: line(40, "scene"), last: line(40, "scene"), names: list({ t: line(80) }, 20) },
  singer: { known: list({ t: line(60), does: line(300) }, 30), song: list({ t: line(60) }, 3, "scene"), at: n(2, 0, "scene"), broke: flag("scene"), also: line(60, "scene") },
  stiller: { foes: list({ t: line(80), hits: n(999, 1), on: set(LOCKS.map(([k]) => k)) }, 20, "scene"), off: flag() },
};

const KIND = {
  n: (v, k) => clampN(v ?? k.start, 0, k.most),
  flag: (v) => Boolean(v),
  text: (v, k) => { const t = words(v, k.max); return k.like && !k.like.test(t) ? "" : t; },
  set: (v, k) => (Array.isArray(v) ? k.of.filter((x) => v.includes(x)) : []),
  dice: (v, k) => (Array.isArray(v) ? v.map((x) => clampN(x, k.lo, 6)).slice(0, k.most) : []),
  pools: (v) => Object.fromEntries(["stamina", "focus", "resolve"].map((p) => [p, clampN(v?.[p], 0, 20)])),
  list: (v, k) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").map((x) => ({ id: idFor(x.id), ...tidy(k.of, x) })).filter((x) => Object.keys(k.of).some((f) => k.of[f].kind === "text" && x[f])).slice(0, k.most) : []),
};
const tidy = (shape, raw) => Object.fromEntries(Object.entries(shape).map(([f, k]) => [f, KIND[k.kind](raw?.[f], k)]));

// A place for every power they've got a pick in, whatever was saved. What a
// player wrote for one stays while the power's on the sheet, picks or not.
export function normalOwn(powers, raw) {
  const out = {};
  for (const { key } of powers) if (KEEPS[key]) out[key] = tidy(KEEPS[key], raw?.[key]);
  return out;
}
// Back to how it started, for whatever only lasts a scene, or a session.
export function ownBack(z, when) {
  for (const [key, o] of Object.entries(z.own ?? {})) {
    for (const [f, k] of Object.entries(KEEPS[key])) if (k.back === when) o[f] = KIND[k.kind](undefined, k);
  }
  const o = z.own ?? {};
  const picks = (key) => z.powers.find((p) => p.key === key)?.picks ?? [];
  if (when === "scene") {
    if (o.bulwark) o.bulwark.blows = picks("bulwark").includes("save-it-for-later") ? o.bulwark.blows.filter((b) => b.kept).slice(0, 1) : [];
    if (o.deceiver) o.deceiver.lies = o.deceiver.lies.filter((l) => l.stays);
    // From the 5th pick, friends stay linked till they rest.
    if (o.mender) o.mender.circle = picks("mender").length >= 5 ? o.mender.circle.filter((m) => !m.foe && !m.big) : [];
  }
  if (when === "rest") {
    if (o.mender) o.mender.circle = [];
    if (o.packmate) o.packmate.hurt = 0;
  }
}

// ---------------------------------------------------------------- the numbers

const has = (z, key) => z.powers.find((p) => p.key === key)?.picks.length ?? 0;
// What a power does to a pool's most: a scar's burn takes 1 off for good, a
// line takes what it cost till it goes off, and so on.
export function ownPool(z, pool) {
  const o = z.own ?? {};
  const out = [];
  const add = (say, by) => { if (by) out.push([say, by]); };
  if (pool === "resolve" && has(z, "scribe")) {
    add("Scribe picks", has(z, "scribe"));
    add("Lines you’ve written", -(o.scribe?.lines ?? []).reduce((a, l) => a + l.n, 0));
  }
  if (pool === "stamina") add("Stiller picks", has(z, "stiller"));
  if (pool === "focus") add("Lies that stayed", -(o.deceiver?.lies ?? []).filter((l) => l.stays).length);
  if (o.scarred && has(z, "scarred")) {
    add("Scarred picks", o.scarred.raised[pool]);
    add("Burnt", -o.scarred.burnt[pool]);
  }
  return out;
}

export const carryMost = (z) => nums("bulwark").carry + has(z, "bulwark") - 1;
export const weightNow = (z) => z.own.bulwark.blows.reduce((a, b) => a + b.w, 0);
export const weighs = (ch) => Math.ceil(ch / 2);
export const steady = (z) => Math.min(has(z, "gatherer"), z.own.gatherer.pile.length);
export const techMost = (z) => nums("blade").techniques + has(z, "blade") - 1;
export const beastMost = (z) => nums("packmate").hits + has(z, "packmate");
export const beastHits = (z) => Math.max(0, beastMost(z) - z.own.packmate.hurt);
export const debtMost = (z) => nums("broker").debts + has(z, "broker") - 1;
export const fileMost = (z) => nums("seeker").files + has(z, "seeker") - 1;
export const awakeMost = (z) => nums("speaker").awake + has(z, "speaker") - 1;
// A whole place counts for 3, and the one that travels with you counts too.
export const awakeNow = (z) => z.own.speaker.awake.reduce((a, l) => a + (l.whole ? nums("speaker").whole : 1), 0) + (mateOf(z) ? 1 : 0);
export const mateOf = (z) => (z.powers.find((p) => p.key === "speaker")?.picks.includes("its-coming-with-me") ? z.own.speaker.mate || "The one that travels with you" : "");
export const handMost = (z) => nums("brewer").hand + has(z, "brewer") - 1;
export const verseMost = (z) => nums("singer").start + has(z, "singer") - 1;
export const spares = (z) => Math.max(0, has(z, "shade") - z.own.shade.used);
export const elementMost = (z) => Math.min(ELEMENTS.length, nums("elementalist").known + has(z, "elementalist") - 1);
// Every pick once all five are known is a free stir a scene.
export const freeStirs = (z) => Math.max(0, has(z, "elementalist") - 1 - (ELEMENTS.length - nums("elementalist").known) - z.own.elementalist.free);
export const lockWorth = (z) => (has(z, "stiller") >= 7 ? nums("stiller").strong : 1);
export const isCaught = (z, foe) => foe.on.length > 0 && foe.on.length * lockWorth(z) >= foe.hits;

// The Scarred's gifts that are open right now, with one slid somewhere else for
// the scene, and one covered that never counts as open.
export function scarsNow(z) {
  const s = z.own.scarred;
  if (s.black) return [...PLACES];
  const moved = s.from && s.to && s.scars.includes(s.from) && !s.scars.includes(s.to);
  return s.scars.map((p) => (moved && p === s.from ? s.to : p));
}
export const coverNow = (z) => (has(z, "scarred") >= 7 && z.own.scarred.scars.includes(z.own.scarred.cover) ? z.own.scarred.cover : "");
export const openNow = (z) => (z.own.scarred.black ? [...PLACES] : scarsNow(z).filter((p) => z.own.scarred.open.includes(p) && p !== coverNow(z)));
// How much more every hit on them does, and how much more theirs do.
export function hurtMore(z) {
  if (!z.own?.scarred || !has(z, "scarred")) return 0;
  return z.own.scarred.black ? nums("scarred").aura : openNow(z).length;
}
export const cutsBoth = (z) => (z.own?.scarred && has(z, "scarred") >= 3 ? Math.min(nums("scarred").cuts, openNow(z).length) : 0);

// The ways they've got of burning a piece of their soul right now: a new scar,
// an old one again (from the 9th pick, once a session), or a bond.
export const burnFrom = (z, max) => ["stamina", "focus", "resolve"].filter((k) => max(z, k) > nums("scarred").floor);
export function burns(z) {
  const s = z.own.scarred;
  const once = z.play.once;
  if (once.burn) return [];
  return [
    s.scars.length < PLACES.length && "new",
    has(z, "scarred") >= 9 && !once["burn-again"] && "old",
    z.powers.find((p) => p.key === "scarred").picks.includes("burn-a-bond") && !once["burn-a-bond"] && z.bonds.some((b) => b.yours.length) && "bond",
  ].filter(Boolean);
}

// A hit on them, and what it does to what they're holding. Says what went.
export function knocked(z, lost) {
  const o = z.own ?? {};
  const say = [];
  if (!lost) return say;
  if (o.gatherer?.pile.length) {
    const went = Math.min(lost, o.gatherer.pile.length);
    o.gatherer.pile.splice(-went, went);
    if (!o.gatherer.pile.length) o.gatherer.burst = false;
    say.push(`${went === 1 ? "1 die" : `${went} dice`} knocked out of your pile.`);
  }
  if (o.shade?.gone) {
    Object.assign(o.shade, { gone: false, moments: 0 });
    say.push("You’re back in sight, with no moments.");
  }
  if (o.blade?.chain.length && lost >= nums("blade").breaks) {
    if (has(z, "blade") >= 5) { o.blade.chain.pop(); say.push("That cost you your last link."); }
    else { o.blade.chain = []; say.push("That breaks your chain."); }
  }
  return say;
}

// Off what they're keeping, for an ability that costs it. False when there
// isn't enough. Dice come off the end, so the steady ones go last.
export const holding = (z, key, k) => { const v = z.own?.[key]?.[k]; return Array.isArray(v) ? v.length : v ?? 0; };
export function takeOwn(z, key, k, count) {
  if (holding(z, key, k) < count) return false;
  if (Array.isArray(z.own[key][k])) z.own[key][k].splice(-count, count);
  else z.own[key][k] -= count;
  return true;
}

// ---------------------------------------------------------------- dice

// Rolling the pile. The first dice in it are the steady ones, and their 1s
// don't count. 6s are damage. Three 1s and it bursts, which waits for them to
// say what happens (it could be held in).
export function rollPile(z, faces) {
  const g = z.own.gatherer;
  const safe = steady(z);
  g.pile = faces;
  const ones = faces.filter((x, i) => x === 1 && i >= safe).length;
  const sixes = faces.filter((x) => x === 6).length;
  g.burst = ones >= nums("gatherer").burst;
  if (!g.burst) g.pile = faces.filter((x, i) => x !== 1 || i < safe);
  return { sixes, ones, burst: g.burst };
}
// What a handful of the same dice makes: a pair, a run of three or three of a
// kind, small or big. More dice than that reach further. null when it's
// nothing. From the 5th pick the player says which dose.
export function setOf(faces) {
  const d = [...faces].sort((a, b) => a - b);
  if (d.length < 2) return null;
  const same = d.every((x) => x === d[0]);
  const run = d.every((x, i) => !i || x === d[i - 1] + 1);
  if (same) return { kind: d.length === 2 ? "pair" : "three", dose: d[0] <= 3 ? "small" : "big", face: d[0], more: Math.max(0, d.length - 3) };
  if (run && d.length >= 3) { const mid = d[Math.floor(d.length / 2)]; return { kind: "run", dose: mid <= 3 ? "small" : "big", face: mid, more: d.length - 3 }; }
  return null;
}

// ---------------------------------------------------------------- off the page

// The clashes and the verses are written once, in the core of their power, so
// the sheet reads them from there.
const plainText = (s) => s.replace(/\*\*/g, "").trim();
export const CLASHES = Object.fromEntries([...powerOf("elementalist").core.matchAll(/^\| (\w+) \+ (\w+) \| (.+) \|$/gm)].map(([, a, b, say]) => [[a.toLowerCase(), b.toLowerCase()].sort().join("+"), plainText(say)]));
export const clashOf = (a, b) => (a === b ? "Plain damage." : CLASHES[[a, b].sort().join("+")] ?? "");
export const VERSES = [...powerOf("singer").core.matchAll(/^- \*\*([^*:]+):\*\* (.+)$/gm)].filter(([, t]) => !/turns|Change it|Clean run|Shake it/.test(t)).map(([, t, does]) => ({ t, does }));

// What they've written for a power, for paper and for their GM.
export function written(z, key) {
  const o = z.own?.[key];
  if (!o) return [];
  const some = (label, rows) => (rows.filter(Boolean).length ? [[label, rows.filter(Boolean)]] : []);
  const W = {
    blade: () => [...some("Techniques", o.techs.map((t) => [t.t, t.how].filter(Boolean).join(": "))), ...some("Your student", [o.student])],
    bulwark: () => some("Carrying", o.blows.map((b) => `${b.t}, weight ${b.w}`)),
    packmate: () => [...some("Your beast", [[o.name, o.temper].filter(Boolean).join(". ")]), ...some("Clever paws", o.paws.map((p) => p.t))],
    scarred: () => [...some("Scars", o.scars.map((p) => p[0].toUpperCase() + p.slice(1))), ...some("In your deep pocket", [o.pocket])],
    quickmind: () => some("Drills", o.drills.map((x) => x.t)),
    deceiver: () => [...some("False names", o.names.map((x) => x.t)), ...some("Lies that stayed", o.lies.filter((l) => l.stays).map((l) => l.t))],
    seeker: () => [...some("Files", o.files.map((f) => `${f.who}: ${[f.always && `it always ${f.always}`, f.cant && `it can’t ${f.cant}`, f.needs && `it needs ${f.needs}`, f.hiding && `it’s hiding ${f.hiding}`].filter(Boolean).join(", ") || "nothing yet"}`)), ...some("Made for it", [o.made])],
    broker: () => some("Who owes you", o.debts.map((x) => [x.who, x.what].filter(Boolean).join(": "))),
    speaker: () => some("Travels with you", [o.mate]),
    elementalist: () => some("Elements you know", o.known.map((e) => e[0].toUpperCase() + e.slice(1))),
    scribe: () => some("Lines", o.lines.map((l) => `${l.on ? `${l.on}. ` : ""}When ${l.when || "whoever’s holding it says"}, then ${l.then} (${l.n})`)),
    brewer: () => some("In the bottle", [o.bottle]),
    mender: () => some("Names", o.names.map((x) => x.t)),
    singer: () => some("Verses", o.known.map((v) => v.t)),
  };
  return W[key]?.() ?? [];
}
