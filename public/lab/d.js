// Direction D, the moment you're in. No tabs. The top of the screen is the
// person: their name is the three pools, and it empties as they get hurt. Under
// it is one moment at a time: your turn, something coming at you, how the roll
// landed, a quiet scene, a rest. The bottom edge only ever has the ways out.
import * as R from "./lib/rules.js";
import { CREW } from "./lib/crew.js";

const q = new URLSearchParams(location.search);
if (q.get("theme")) document.documentElement.dataset.theme = q.get("theme");
const who = CREW.find((c) => c.id === q.get("c")) ?? CREW.find((c) => c.id === "isolde");
let z = who.z();
if (R.picksIn(z, "oracle")) z.play.start = { ...z.play.pools };

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const steps = (n) => `${n} step${n === 1 ? "" : "s"}`;
const sign = (n) => (n < 0 ? `−${-n}` : `+${n}`);
const poolName = (k) => R.POOLS[k].name;
const groupKey = (skill) => R.groupOf(skill).key;
const btn = (a, v, html, cls = "", o = {}) => `<button type="button" class="${cls}" data-a="${a}" data-v="${esc(v)}"${o.on == null ? "" : ` aria-pressed="${Boolean(o.on)}"`}${o.off ? " disabled" : ""}>${html}</button>`;

// ---------------------------------------------------------------- the state

const blank = (o = {}) => ({ mode: "act", skill: "", line: "", push: 0, add: {}, how: "", bond: "", chase: "", hint: "", threat: "stamina", guard: false, open: "", wait: 0, x: null, ...o });
let m = "turn"; // turn, ready, coming, landed, quiet, rest
let r = blank();
let said = ""; // the last thing that happened, till they do something else
let back = null; // what Undo goes back to
let story = []; // what they've done, newest first
let ownDice = false;
let sheet = ""; // the dialog that's open: all, aura, power
let ans = {}; // rest's questions
const keep = () => { back = structuredClone({ z, story, m, r }); };
const go = (to, o) => { m = to; r = blank(o); said = ""; back = null; };

// How each skill stops something that's coming at you.
const STOP = { might: "Block it", agility: "Dodge it", endure: "Hold up", reason: "Work it out", perceive: "See it coming", insight: "See through it", channel: "Turn it aside", attune: "Feel it coming", presence: "Stare it down" };
const THREAT = { stamina: "a blade, a fall", focus: "a lie, a puzzle", resolve: "fear, a curse" };
const BEST = { stamina: ["endure", "agility", "might"], focus: ["insight", "perceive", "reason"], resolve: ["presence", "attune", "channel"] };
const bestFor = (pool) => BEST[pool].reduce((a, b) => (R.bonusOf(z, b) > R.bonusOf(z, a) ? b : a));

// ------------------------------------------------- where a power plugs in
// Any power can have these three, and nothing else on the page knows its name:
//   held(z)       its own tracker: a word and a count under the name, and the
//                 whole of it in the card that opens (a pile of dice, a song)
//   after(z, x)   what it can still do once the die's down
//   coming(z)     what it can do when something's on its way
const OWN = {
  oracle: {
    after: (z, x) => {
      if (!R.unlocked(z, "oracle", 1)) return [];
      const deeper = x.seen === 1 && R.hasPick(z, "oracle", "deeper-sight");
      if (x.seen && !deeper) return [];
      return [{ k: "foresight", name: deeper ? "Deeper sight" : "Foresight", cost: "1 Focus", n: deeper ? 1 : 2, off: !R.canPay(z, "focus", 1), run: () => { R.pay(z, "focus", 1); x.seen += 1; } }];
    },
  },
  berserker: {
    held: (z) => ({ word: "Fury", n: z.play.fury, max: R.poolMax(z, "stamina"), say: z.play.rage ? "You’re in a Rage. Hits drain Fury before Stamina, and you can’t retreat or hold back." : "Every Stamina you spend comes back as 1 Fury." }),
    after: (z, x) => (R.poolFor(x.skill) !== "stamina" ? [] : [
      ...(z.play.fury ? [{ k: "fury", name: "Fury", cost: `1 of your ${z.play.fury}`, n: R.furyStep(z), run: () => R.spendFury(z, 1) }] : []),
      { k: "push", name: "Push", cost: "1 Stamina, and 1 Fury back", n: 1, off: !R.canPush(z, x.skill) || !R.canPay(z, "stamina", 1), run: () => R.pay(z, "stamina", 1) },
    ]),
    coming: (z) => (R.hasPick(z, "berserker", "bodyguard") ? [{ k: "guard", name: "For a friend", off: !z.play.fury && !z.play.pools.stamina, say: `Bodyguard, for 1 ${z.play.fury ? "Fury" : "Stamina"}. You’re taking a hit meant for an ally in close range.` }] : []),
  },
};
const hooks = (name, ...a) => z.powers.flatMap((p) => OWN[p.key]?.[name]?.(z, ...a) ?? []);
const abilities = () => z.powers.flatMap((p) => R.powerOf(p.key).menu.filter((a) => p.picks.includes(a.key)).map((a) => ({ ...a, power: p.key, called: z.names[a.key] || a.name })));
// What an ability costs out of a pool right now, and whether you've got it.
function priceOf(a) {
  if (!a.pay) return null;
  const [k, n] = Object.entries(a.pay)[0];
  const from = k === "either" ? (z.play.fury >= n ? "fury" : "stamina") : k;
  return { from, n, word: `${n} ${from === "fury" ? "Fury" : poolName(from)}`, ok: from === "fury" || R.canPay(z, from, n) };
}
const take = (p) => (p.from === "fury" ? R.spendFury(z, p.n) : R.pay(z, p.from, p.n));

// ---------------------------------------------------------------- the roll

const addsOn = () => R.UNIVERSAL.filter((a) => r.add[a.key]);
function costs() {
  const pool = R.poolFor(r.skill);
  const off = r.how === "off" ? addsOn().length : 0;
  const n = r.push + addsOn().length - off;
  const from = R.POOLS[r.how] ? r.how : pool;
  const spend = { stamina: 0, focus: 0, resolve: 0 };
  spend[from] = from === pool ? n : n * 2;
  const guard = r.guard ? priceOf({ pay: { either: 1 } }) : null;
  if (guard && guard.from !== "fury") spend[guard.from] += 1;
  return { pool, n, off, from, spend, guard, ok: R.POOL_KEYS.every((k) => spend[k] <= z.play.pools[k]) };
}
const full = (k) => z.play.pools[k] >= R.poolMax(z, k);
// A once a scene move: what it gives back, or why there’s no point yet.
const gives = (k, pre = "", post = "") => { const p = R.RECOVER[k].pool; return z.play.once[k] ? "Done this scene" : full(p) ? `Your ${poolName(p)}’s full` : `${pre}${R.half(R.poolMax(z, p))} ${poolName(p)} back${post}`; };
const spentUp = (k) => z.play.once[k] || full(R.RECOVER[k].pool);
const numbers = (ch) => R.rollOf(z, { skill: r.skill, ch, push: r.push, off: costs().off, more: r.bond ? 1 : 0, defend: r.mode === "defend" });
const now = (x = r.x, more = 0) => R.resultOf({ die: x.sure ? null : x.die, bonus: x.bonus + (x.after + more) * R.STEP, target: x.target });

function land(ch, die) {
  const c = costs();
  const n = numbers(ch);
  if (!c.ok) return;
  if (r.mode === "act") z.play.after = "";
  if (c.guard?.from === "fury") R.spendFury(z, 1);
  for (const k of R.POOL_KEYS) if (c.spend[k]) R.pay(z, k, c.spend[k]);
  const bond = z.bonds.find((b) => b.id === r.bond);
  if (bond) bond.used += 1;
  const rolled = n.sure ? null : die ?? 1 + Math.floor(Math.random() * 20);
  const x = { ch, die: rolled, sure: n.sure, bonus: n.bonus, target: n.target, after: 0, seen: 0, skill: r.skill, harder: Boolean(r.add.harder), bond: bond?.who ?? "", spent: 0, bought: [], taken: "", back: r.chase && !full("resolve") ? R.recover(z, "chase") : 0, fresh: true };
  aura(x);
  r.x = x;
  r.wait = 0;
  m = "landed";
  said = "";
  back = null;
}
function aura(x) {
  const got = x.die && !x.sure ? R.auraDie(z, x.die) : "";
  x.aura = got ? (z.play.aura ? "held" : "got") : "";
  if (got) z.play.aura = 1;
}
// The GM's number was heard wrong: the same die, against the right one.
function fixChallenge(ch) {
  const x = r.x;
  Object.assign(x, { ch, target: R.targetOf(ch), sure: x.bonus >= R.targetOf(ch), fix: false });
  if (!x.sure && x.die == null) { x.die = 1 + Math.floor(Math.random() * 20); x.fresh = true; aura(x); }
}
// Their own line, saying how it went.
function verdict(v) {
  if (r.mode === "defend") {
    const w = STOP[r.skill].toLowerCase();
    return v.ok ? `I ${w}.` : `I don’t ${w}.`;
  }
  const l = r.line || `I use ${R.SKILLS[r.skill].name}`;
  return v.ok ? (/^I can /.test(l) ? `${l}, and I do.` : `${l}. It works.`) : `${l}. Not this time.`;
}
function settle() {
  if (!r.x) return;
  const v = now();
  const how = v.ok ? (v.steps ? steps(v.steps) : "made it") : v.theirs ? `the GM got ${steps(v.theirs)}` : "just missed";
  story.unshift({ ok: v.ok, t: verdict(v), n: `${r.x.bond ? `Called on ${r.x.bond}. ` : ""}Challenge ${r.x.ch}, ${how}.${r.x.taken ? ` ${r.x.taken}` : ""}` });
  story.length = Math.min(story.length, 30);
}
// Damage, and the line that says what it took.
function lose(pool, n) {
  const t = R.hurt(z, pool, n);
  const bits = [t.fury ? `${t.fury} Fury` : "", ...R.POOL_KEYS.map((k) => (t[k] ? `${t[k]} ${poolName(k)}` : ""))].filter(Boolean);
  return bits.length ? `It cost you ${bits.join(" and ")}.` : "You’d nothing left to lose.";
}

// ---------------------------------------------------------------- the person

// The name's cut in three, a third for each pool, and each third empties from
// the top as its pool does. It's SVG so the letters fit the width whatever the
// name, and the fill can slide.
const W = 350, BASE = 80, GAP = W / 3;
function nameArt() {
  const first = who.name.split(" ")[0];
  const wide = [...first].reduce((n, c) => n + (/[iljftrI'’]/.test(c) ? 0.42 : /[mwMW]/.test(c) ? 0.94 : /[A-Z]/.test(c) ? 0.7 : 0.6), 0);
  const size = Math.min(106, W / wide);
  const H = size * 0.7;
  const tall = /[gjpqyQ]/.test(first) ? BASE + size * 0.24 : BASE + 4;
  const cuts = R.POOL_KEYS.map((k, i) => { const max = R.poolMax(z, k); return max > 12 ? "" : Array.from({ length: max - 1 }, (_, j) => `M${i * GAP} ${(BASE - (H * (j + 1)) / max).toFixed(1)}h${GAP}`).join(""); }).join("");
  return { H, html: `<svg viewBox="0 0 ${W} ${tall}" aria-hidden="true" focusable="false"><clipPath id="nm"><text x="0" y="${BASE}" font-size="${size.toFixed(1)}" textLength="${W}" lengthAdjust="spacing">${esc(first)}</text></clipPath><g clip-path="url(#nm)"><rect class="lost" width="${W}" height="${BASE + 30}"/>${R.POOL_KEYS.map((k, i) => `<rect class="fill is-${R.POOLS[k].group}" x="${i * GAP}" width="${GAP + 0.5}" height="${BASE + 30}" data-pool="${k}"/>`).join("")}<path class="cuts" d="${cuts}M${GAP} 0v${BASE + 30}M${GAP * 2} 0v${BASE + 30}"/></g></svg>` };
}
const art = nameArt();
const app = document.getElementById("app");
app.innerHTML = `<header class="who"><button type="button" class="name" data-a="open" data-v="all" aria-label="${esc(who.name)}, the whole sheet">${art.html}</button><div class="pools"></div><div class="is-who"></div><div class="held"></div></header><section class="mo"></section><nav class="out" aria-label="What’s happening now"></nav><p class="sr" role="status"></p><dialog></dialog>`;
const $ = (s) => app.querySelector(s);

function person() {
  const p = z.play.pools;
  for (const el of app.querySelectorAll(".fill")) {
    const k = el.dataset.pool;
    const f = p[k] / R.poolMax(z, k);
    el.style.transform = `scaleY(${f >= 1 ? 1 : f <= 0 ? 0 : (30 + f * art.H) / (BASE + 30)})`;
  }
  $(".pools").innerHTML = R.POOL_KEYS.map((k) => `<span class="is-${R.POOLS[k].group}${p[k] ? "" : " is-gone"}"><b>${p[k]}</b>/${R.poolMax(z, k)} ${poolName(k)}</span>`).join("");
  // What's gone wrong takes the place of who they were.
  const gone = R.POOL_KEYS.filter((k) => !p[k]);
  $(".is-who").innerHTML = gone.length && gone.length < 3 ? gone.map((k) => `<p class="wrong is-${R.POOLS[k].group}">${R.POOLS[k].zero}</p>`).join("") : `<h1>${esc(z.concept)}</h1><p>${esc(z.aspiration)}</p>`;
  const held = hooks("held")[0];
  const shut = !p.resolve;
  $(".held").innerHTML = (held ? btn("open", "power", `${held.word} <b>${held.n}</b>`, "h-own") : z.powers.length ? btn("open", "power", R.powerOf(z.powers[0].key).name, "h-own") : "")
    + btn("open", "aura", z.play.aura && !shut ? "Aura, ready" : "No Aura", `h-aura${z.play.aura && !shut ? " is-on" : ""}`) + btn("open", "all", "Whole sheet", "h-all");
}

// ---------------------------------------------------------------- the moments

const told = () => (said ? `<p class="said">${esc(said)}</p>` : "");
const head = (t) => `<div class="head"><h2>${t}</h2>${back ? btn("undo", "", "Undo", "text") : ""}</div>${told()}`;
// Something happened that isn’t the roll: it goes under the roll if there’s one down.
const tell = (t) => { if (m === "landed") { r.x.note = t; back = null; } else said = t; sheet = ""; };
const ch = (say) => {
  const ok = costs().ok;
  if (r.wait) return `<div class="ask"><p>What did your d20 come up?</p><div class="die-grid">${Array.from({ length: 20 }, (_, i) => btn("die", i + 1, i + 1)).join("")}</div></div>`;
  return `<div class="ask"><p>${ok ? say : "You can’t pay for all that. Drop something, or pay another way."}</p><div class="chs">${Array.from({ length: R.MAX_CHALLENGE }, (_, i) => { const n = numbers(i + 1); return btn("ch", i + 1, `<b>${i + 1}</b><small>${n.sure ? "sure" : `${n.need}+`}</small>`, n.sure ? "is-sure" : n.need > 20 ? "is-far" : "", { off: !ok }); }).join("")}</div></div>`;
};
const PAYS = () => {
  const c = costs();
  const n = r.push + addsOn().length;
  if (!n) return "";
  const opts = [[c.pool, `${n} ${poolName(c.pool)}`], ...(addsOn().length ? [["off", r.push ? `${sign(-3 * addsOn().length)}, ${r.push} ${poolName(c.pool)}` : `${sign(-3 * n)} to roll`]] : []), ...R.POOL_KEYS.filter((k) => k !== c.pool).map((k) => [k, `${n * 2} ${poolName(k)}`])];
  return `<div class="pays" role="group" aria-label="What pays for it">${opts.map(([k, t]) => btn("how", k, t, "", { on: (r.how || c.pool) === k, off: k !== "off" && !R.canPay(z, c.pool, n, k) })).join("")}</div>`;
};
const about = () => {
  const back = full("resolve") ? "it’s Resolve back if you’ve spent some." : `you get ${R.half(R.poolMax(z, "resolve"))} Resolve back.`;
  const chip = (k, t, on, off) => btn("why", k, t, "", { on, off });
  return `<div class="why" role="group" aria-label="Who or what it’s about">${z.bonds.map((b) => chip(b.id, `${esc(b.who)}${R.callsLeft(b) ? "" : ", used"}`, r.bond === b.id, !R.callsLeft(b))).join("")}${r.mode === "act" ? chip("aspiration", "Aspiration", r.chase === "aspiration", z.play.once.chase) + chip("vice", "Vice", r.chase === "vice", z.play.once.chase) : ""}</div><p class="hint">${hintFor(back)}</p>`;
};
function hintFor(back) {
  const b = z.bonds.find((x) => x.id === r.hint);
  if (b) return `${esc(b.yours[0] ?? b.theirs[0])}. <b>+3</b>`;
  if (r.hint === "aspiration") return `${esc(z.aspiration)}. Take the bigger risk, and ${back}`;
  if (r.hint === "vice") return `${esc(z.vice)}. The GM adds a complication, and ${back}`;
  if (r.hint === "push") return `${sign(r.push * 3)} for ${r.push} ${poolName(R.poolFor(r.skill))}. Tap again for more. ${btn("nopush", "", "Take it off", "text")}`;
  const a = R.UNIVERSAL.find((x) => x.key === r.hint);
  if (a) return a.text;
  return r.mode === "act" ? "Is it about any of them? A bond’s +3 if it touches that person." : "A bond’s +3 if it touches that person.";
}
const pushBtn = () => btn("push", "", r.push ? `Push ${sign(r.push * 3)}` : "Push", "", { on: r.push > 0, off: !R.canPush(z, r.skill) });

const VIEW = {
  turn() {
    const at = (s) => sign(R.rollOf(z, { skill: s }).bonus);
    const lost = (s) => (z.play.pools[R.poolFor(s)] ? "" : " is-low");
    if (R.isOut(z)) return `${head("You’re out of the scene")}<p>What that looks like depends on where you are: knocked out, captured, or talked into giving up. Work it out with your GM.</p><div class="fold">${btn("go", "rest", "We rest", "big")}</div>`;
    if (r.open === "else") {
      const b = (k, t) => btn("recover", k, `<span>${R.RECOVER[k].name}</span><small>${gives(k, "", t)}</small>`, "line", { off: spentUp(k) });
      return `${head("Something else")}<div class="nine">${R.SKILL_KEYS.map((s) => btn("skill", s, `${R.SKILLS[s].name}<small>${at(s)}</small>`, `is-${groupKey(s)}${lost(s)}`)).join("")}</div><p class="hint">Anyone can try ordinary things. Pick the skill that fits.</p><div class="lines">${b("breath", ", for your action")}${b("stock", ", for your action")}</div>`;
    }
    const lines = R.SKILL_KEYS.flatMap((s) => [...z.perms[s].map((t, i) => btn("line", `${s}:${i}`, `<span>${esc(t)}</span><small>${R.SKILLS[s].name} ${at(s)}</small>`, `line is-${groupKey(s)}${lost(s)}`)), ...R.traitsOn(z, s).map((t) => btn("skill", s, `<span>${esc(t.t)}</span><small>${R.SKILLS[s].name} ${at(s)}</small>`, `line is-${groupKey(s)}`))]);
    const acts = abilities().filter((a) => a.act).map((a) => { const p = priceOf(a); return btn("use", a.key, `<span>${esc(a.called)}</span><small>${p ? p.word : a.cost}</small>`, "line is-own", { off: p && !p.ok }); });
    return `${head("What do you do?")}${z.play.after === "lose" ? '<p class="said">Your Rage ended, so you lose this action. Your next roll clears it.</p>' : ""}<div class="lines">${lines.join("")}${acts.join("")}${btn("else", "", "<span>Something else</span><small>any skill, or a breather</small>", "line is-else")}</div>`;
  },

  ready() {
    const s = R.SKILLS[r.skill];
    const can = R.canPush(z, r.skill);
    return `<div class="head"><h2 class="is-mine">${esc(r.line || s.name)}</h2></div>${told()}${r.line ? "" : `<p class="hint">${s.for}</p>`}${about()}
      <div class="adds" role="group" aria-label="Add to it">${pushBtn()}${R.UNIVERSAL.map((a) => btn("add", a.key, a.name, "", { on: r.add[a.key], off: !can })).join("")}</div>${can ? PAYS() : '<p class="hint">Your Stamina’s on 0, so you can’t push this.</p>'}${ch("The GM’s challenge, and what you need")}`;
  },

  coming() {
    const three = R.GROUPS.find((g) => g.pool === r.threat).skills;
    const own = r.open === "nine" ? R.SKILL_KEYS : three.includes(r.skill) ? three : [...three.slice(0, 2), r.skill];
    const plug = hooks("coming");
    const pays = PAYS();
    const mine = r.guard ? plug[0].say : z.perms[r.skill].map((t) => `${esc(t)}.`).join(" ") || R.SKILLS[r.skill].for;
    const grid = `<div class="nine">${own.map((s) => btn("stop", s, `${STOP[s]}<small>${R.SKILLS[s].name} ${sign(R.rollOf(z, { skill: s, defend: true }).bonus)}</small>`, `is-${groupKey(s)}`, { on: r.skill === s })).join("")}</div>`;
    return `${head("What’s coming at you?")}${r.open === "nine" ? "" : `<div class="threat" role="group" aria-label="What it comes off">${R.POOL_KEYS.map((k) => btn("threat", k, `${THREAT[k]}<small>${poolName(k)}</small>`, `is-${R.POOLS[k].group}`, { on: r.threat === k })).join("")}</div>`}
      ${r.open === "bond" ? about() : grid}${r.open || (pays && !r.guard) ? "" : `<p class="hint">${mine}</p>`}
      <div class="adds">${pushBtn()}${btn("panel", "nine", "Another way", "", { on: r.open === "nine" })}${btn("panel", "bond", r.bond ? esc(z.bonds.find((b) => b.id === r.bond).who) : "A bond", "", { on: r.open === "bond" || Boolean(r.bond) })}${plug.map((o) => btn(o.k, "", o.name, "", { on: r.guard, off: o.off })).join("")}</div>${pays}${ch("Its challenge, and what you need")}`;
  },

  landed() {
    const x = r.x;
    const v = now();
    const def = r.mode === "defend";
    if (x.fix) return `<div class="head"><h2>What’s the challenge?</h2></div><p class="hint">Your die stays as it is.</p><div class="ask"><div class="chs">${Array.from({ length: R.MAX_CHALLENGE }, (_, i) => btn("fixed", i + 1, `<b>${i + 1}</b>`, "", { on: x.ch === i + 1 })).join("")}</div></div>`;
    const left = v.steps - x.spent;
    const cost = R.costOf(v);
    const die = x.sure ? "" : `<div class="die${x.fresh ? " is-new" : ""}${v.ok ? " is-ok" : ""}"><b>${x.die}</b></div>`;
    const marks = v.ok ? left : v.theirs;
    const row = marks ? `<div class="steps${v.ok ? "" : " is-gm"}" aria-hidden="true">${"<i></i>".repeat(Math.min(marks, 10))}</div>` : "";
    const hit = 1 + left + (x.harder ? 1 : 0);
    const say = def ? (v.ok ? `Nothing gets through.${left ? ` You’ve ${steps(left)} on them.` : ""}` : `It’s ${cost} off your ${poolName(r.threat)}.`)
      : v.ok ? `${left ? `${steps(left)[0].toUpperCase()}${steps(left).slice(1)} for you.` : "It works, and that’s all."} If you’re hitting someone it’s <b>${hit} damage</b>${x.harder ? ", Harder and all" : ""}.`
        : v.theirs ? `The GM gets ${steps(v.theirs)} against you.` : "It just doesn’t work. The GM gets nothing.";
    const maths = x.sure ? `Your ${R.SKILLS[x.skill].name}’s already enough, so you don’t roll.` : `${x.die} and ${sign(x.bonus + x.after * 3)} is ${v.total}, against ${x.target}.`;
    const opts = x.sure || x.taken ? [] : hooks("after", x);
    const then = (o) => { const w = now(x, o.n); return w.ok ? (w.steps ? `works, ${steps(w.steps)}` : "it works") : w.theirs ? `GM gets ${w.theirs}` : "just misses"; };
    const buys = v.ok ? abilities().filter((a) => a.steps && a.steps <= left) : [];
    x.fresh = false;
    return `<div class="result${v.ok ? "" : " is-bad"}">${die}<h2>${esc(verdict(v))}</h2></div>${row}<p class="say">${say}</p>
      <p class="maths">${maths} ${x.taken ? "" : btn("fix", "", `Not a ${x.ch}?`, "text")}</p>
      ${x.back ? `<p class="said">You got ${x.back} Resolve back for ${r.chase === "vice" ? "giving in" : "going after it"}.${r.chase === "vice" ? " The GM adds a complication." : ""}</p>` : ""}
      ${x.aura ? `<p class="said is-aura">${x.die === 20 ? "A natural 20." : "That’s your number."} ${x.aura === "got" ? "You’ve got an Aura." : "You’re already holding an Aura, so use it now or give it away."}</p>` : ""}
      ${x.taken || x.note ? `<p class="said">${esc([x.taken, x.note].filter(Boolean).join(" "))}</p>` : ""}
      ${opts.length || buys.length ? `<div class="lines after">${opts.map((o) => btn("after", o.k, `<span>${o.name}, ${o.cost}</span><small>${o.off ? "none left" : `then ${then(o)}`}</small>`, "line is-own", { off: o.off })).join("")}${buys.map((a) => btn("buy", a.key, `<span>${esc(a.called)}</span><small>${steps(a.steps)}</small>`, "line is-own")).join("")}</div>` : ""}
      ${!def && v.theirs && !x.taken ? `<div class="ask"><p>If they come off you, which pool?</p><div class="threat">${R.POOL_KEYS.map((k) => btn("gm", k, `${v.theirs} ${poolName(k)}`, `is-${R.POOLS[k].group}`)).join("")}</div></div>` : ""}`;
  },

  quiet() {
    const done = spentUp("chase");
    const other = (k) => btn("recover", k, `${R.RECOVER[k].name}<small>${gives(k)}</small>`, `is-${R.POOLS[R.RECOVER[k].pool].group}`, { off: spentUp(k) });
    return `${head("It’s quiet")}<div class="lines drive">${btn("chase", "aspiration", `<span>${esc(z.aspiration)}</span><small>${gives("chase", "Go after it, ")}</small>`, "line is-soul", { off: done })}${btn("chase", "vice", `<span>${esc(z.vice)}</span><small>${gives("chase", "Give in to it, ")}</small>`, "line is-soul", { off: done })}</div>
      <div class="two">${other("breath")}${other("stock")}</div>
      ${said ? "" : `<ul class="folk">${z.bonds.slice(0, 4).map((b) => `<li><b>${esc(b.who)}</b> ${b.yours[0] ? esc(b.yours[0]) : `<i>${esc(b.theirs[0])}</i>`}</li>`).join("")}</ul>`}
      <div class="two is-low">${btn("go", "rest", "We rest")}${btn("scene", "", "New scene")}</div>`;
  },

  rest() {
    return `${head("You’re resting")}<p class="hint">Half of each comes back. Answer its question out loud, as ${esc(who.name)}, and all of it does.</p>${R.POOL_KEYS.map((k) => {
      const a = (ans[k] ??= { i: z.play.asked[k] === 0 ? 1 : 0, yes: false });
      const to = a.yes ? R.poolMax(z, k) : Math.min(R.poolMax(z, k), z.play.pools[k] + R.half(R.poolMax(z, k)));
      return `<div class="q is-${R.POOLS[k].group}"><p>${R.QUESTIONS[k][a.i]}</p><div>${btn("answer", k, a.yes ? "Answered" : "I’ve answered it", "", { on: a.yes })}${btn("another", k, "Another", "text")}<small>${poolName(k)} to ${to}</small></div></div>`;
    }).join("")}`;
  },
};

// The ways out. Left's quiet and right's danger, wherever you are, and the one
// you're already in turns into the way back to your turn.
function exits() {
  const quiet = btn("go", "quiet", "It’s gone quiet", "x-quiet");
  const hit = btn("go", "coming", "It’s coming at me", "x-hit");
  const mine = btn("go", "turn", "My turn", "x-mine");
  if (m === "turn") return (r.open === "else" ? btn("else", "", "My own lines", "x-quiet") : quiet) + hit;
  if (m === "ready") return btn("go", "turn", "Not that", "x-quiet") + hit;
  if (m === "coming") return quiet + mine;
  if (m === "quiet") return mine + hit;
  if (m === "rest") return btn("go", "quiet", "Not yet", "x-quiet") + btn("rested", "", "That’s the rest", "x-mine");
  if (r.x.fix) return btn("fix", "", "It’s right", "x-quiet");
  const v = now();
  if (r.mode === "defend" && !v.ok && !r.x.taken) return btn("take", "", `Take it, ${R.costOf(v)} off ${poolName(r.threat)}`, "x-take");
  return r.mode === "defend" ? btn("go", "coming", "Another one", "x-quiet") + mine : btn("go", "turn", "Done", "x-mine") + hit;
}

// ---------------------------------------------------------------- the cards

const CARD = {
  all: () => `<h2>${esc(who.name)}</h2><p>${esc(z.concept)}. ${esc(z.about)}</p>
    <h3>What I’m after</h3><p>${esc(z.aspiration)}</p><h3>My vice</h3><p>${esc(z.vice)}</p>
    <h3>What I can do</h3><dl>${R.SKILL_KEYS.filter((s) => z.perms[s].length).map((s) => `<div class="is-${groupKey(s)}"><dt>${R.SKILLS[s].name} ${sign(R.bonusOf(z, s))}</dt>${z.perms[s].map((t) => `<dd>${esc(t)}</dd>`).join("")}</div>`).join("")}</dl><p class="hint">Every other skill’s ${sign(z.power * 3)}, from Power ${z.power}.</p>
    <h3>People</h3>${z.bonds.map((b) => `<div class="bond"><b>${esc(b.who)}</b> <small>${R.callsLeft(b)} of ${R.levelOf(b)} calls left</small>${b.yours.map((t) => `<p>Yours: ${esc(t)}</p>`).join("")}${b.theirs.map((t) => `<p>Theirs: ${esc(t)}</p>`).join("")}</div>`).join("")}
    <h3>What I carry</h3><p>${z.items.map((i) => esc(i.t)).join(", ")}</p>
    <h3>What I’ve done</h3>${story.length ? `<ol>${story.map((s) => `<li class="${s.ok ? "" : "is-bad"}">${esc(s.t)}<small>${esc(s.n)}</small></li>`).join("")}</ol>` : "<p>Nothing yet. Every roll gets written here once you’re done with it.</p>"}
    ${btn("dice", "", ownDice ? "I’m rolling my own d20" : "The phone rolls the d20", "big", { on: ownDice })}${btn("session", "", "New session, so Aura and bonds come back", "big")}`,
  aura: () => {
    const on = z.play.aura && z.play.pools.resolve;
    const uses = [...R.AURA_USES, ...z.powers.flatMap((p) => R.powerOf(p.key).aura.map((a) => ({ ...a, key: a.name })))];
    return `<h2>Aura</h2><p>${!z.play.pools.resolve ? "You can’t use Aura while your Resolve’s on 0." : z.play.aura ? "You’re holding one. Spend it on any of these." : "You haven’t got one. You get it at the start of a session, on a natural 20, or from the GM."}</p><div class="lines">${uses.map((a) => btn("aura", a.key, `<span><b>${a.name}</b> ${a.text}</span>`, "line", { off: !on })).join("")}</div>${z.play.aura ? btn("aura", "give", "Give it to a friend", "big") : btn("aura", "get", "The GM gave me one", "big")}`;
  },
  power: () => z.powers.map((p) => {
    const w = R.powerOf(p.key);
    const h = OWN[p.key]?.held?.(z);
    return `<h2>${w.name}</h2><p>${w.line}</p>${h ? `<div class="own"><b>${h.word} ${h.n} of ${h.max}</b><div aria-hidden="true">${Array.from({ length: h.max }, (_, i) => `<i class="${i < h.n ? "is-on" : ""}"></i>`).join("")}</div><p>${h.say}</p></div>` : ""}
      ${R.unlocksIn(z, p.key).map((u) => `<h3>${u.name}</h3><p>${u.text}</p>`).join("")}${abilities().filter((a) => a.power === p.key).map((a) => { const c = priceOf(a); return `<h3>${esc(a.called)}</h3><p>${a.text}</p>${c ? btn("use", a.key, `Use it, ${c.word}`, "big", { off: !c.ok }) : ""}`; }).join("")}`;
  }).join(""),
};

// ---------------------------------------------------------------- doing it

const pick = (skill, line = "") => { m = "ready"; r = blank({ skill, line }); said = ""; back = null; };
const ACT = {
  go(v) {
    if (m === "landed") settle();
    go(v, v === "coming" ? { mode: "defend", skill: bestFor("stamina") } : {});
    if (v === "rest") ans = {};
  },
  else() { r.open = r.open === "else" ? "" : "else"; },
  line(v) { const [s, i] = v.split(":"); pick(s, z.perms[s][i]); },
  skill: (v) => pick(v),
  why(v) {
    if (v === "aspiration" || v === "vice") r.chase = r.chase === v ? "" : v;
    else r.bond = r.bond === v ? "" : v;
    r.hint = r.chase === v || r.bond === v ? v : "";
  },
  // Each tap's one more, and it starts again when you can't pay for the next.
  push() { r.push += 1; if (!costs().ok) r.push = 0; r.hint = r.push ? "push" : ""; },
  nopush() { r.push = 0; r.hint = ""; },
  add(v) { r.add[v] = !r.add[v]; r.hint = r.add[v] ? v : ""; if (!addsOn().length && r.how === "off") r.how = ""; },
  how(v) { r.how = v; },
  threat(v) { r.threat = v; r.skill = bestFor(v); r.push = 0; r.how = ""; r.open = ""; },
  stop(v) { if (R.poolFor(v) !== R.poolFor(r.skill)) { r.push = 0; r.how = ""; } r.skill = v; if (r.open === "nine") r.open = ""; },
  panel(v) { r.open = r.open === v ? "" : v; },
  guard() { r.guard = !r.guard; },
  ch(v) { if (ownDice && !numbers(+v).sure) r.wait = +v; else land(+v); },
  die(v) { land(r.wait, +v); },
  fix() { r.x.fix = !r.x.fix; },
  fixed(v) { fixChallenge(+v); },
  after(v) { const o = hooks("after", r.x).find((a) => a.k === v); if (o && !o.off) { o.run(); r.x.after += o.n; } },
  buy(v) { const a = abilities().find((b) => b.key === v); r.x.spent += a.steps; r.x.note = `${a.called}. ${a.text}`; },
  take() { settle(); const t = lose(r.threat, R.costOf(now())); story[0].n += ` ${t}`; go("turn"); said = t; },
  gm(v) { r.x.taken = lose(v, now().theirs); },
  recover(v) { keep(); const n = R.recover(z, v); story.unshift({ ok: true, t: `${R.RECOVER[v].name}.`, n: `${n} ${poolName(R.RECOVER[v].pool)} back.` }); r = blank(); said = v === "stock" ? `${n} Focus back. Ask the GM one question they have to answer truthfully. You act last next round.` : `${n} Stamina back.`; },
  chase(v) { keep(); const n = R.recover(z, "chase"); story.unshift({ ok: true, t: v === "vice" ? `${z.vice}, and I gave in.` : `${z.aspiration}. I went after it.`, n: `${n} Resolve back.` }); said = `${n} Resolve back. ${v === "vice" ? "Tell the GM what you do, and they add a complication." : "Tell the GM what you do, and take the bigger risk."}`; },
  use(v) { const a = abilities().find((b) => b.key === v); keep(); take(priceOf(a)); story.unshift({ ok: true, t: `${a.called}.`, n: `${a.cost}.` }); tell(a.text); },
  answer(v) { ans[v].yes = !ans[v].yes; },
  another(v) { const a = ans[v]; do a.i = (a.i + 1) % 3; while (z.play.asked[v] === a.i); a.yes = false; },
  rested() {
    const told = Object.fromEntries(R.POOL_KEYS.filter((k) => ans[k]?.yes).map((k) => [k, ans[k].i]));
    keep();
    const got = R.rest(z, told);
    story.unshift({ ok: true, t: "We rested.", n: Object.entries(told).map(([k, i]) => R.QUESTIONS[k][i]).join(" ") });
    m = "quiet"; r = blank();
    const some = R.POOL_KEYS.filter((k) => got[k]).map((k) => `${got[k]} ${poolName(k)}`);
    said = some.length ? `You got back ${some.join(", ")}.` : "You were already full.";
  },
  scene() { keep(); R.newScene(z); said = "It’s a new scene, so your once a scene moves are back."; },
  session() { keep(); R.newSession(z); sheet = ""; said = "It’s a new session. You’ve got an Aura, and every bond’s calls are back."; },
  aura(v) {
    keep();
    z.play.aura = v === "get" ? 1 : 0;
    if (v === "Last stand") z.play.fury = R.poolMax(z, "stamina");
    if (v === "Rewind") { R.rewind(z); m = "turn"; r = blank(); }
    const u = R.AURA_USES.find((a) => a.key === v);
    tell(v === "get" ? "You’ve got an Aura." : v === "give" ? "You gave your Aura away." : u ? `${u.name}. ${u.text}` : `${v}. Your Aura’s spent.`);
  },
  dice() { ownDice = !ownDice; },
  undo() { ({ z, story, m, r } = back); back = null; said = ""; },
  open(v) { sheet = v; },
  shut() { sheet = ""; },
};

function draw() {
  const on = document.activeElement?.dataset;
  const [a, v] = [on?.a, on?.v];
  person();
  const mo = $(".mo");
  mo.className = `mo is-${m}`;
  app.dataset.m = m;
  mo.innerHTML = VIEW[m]();
  $(".out").innerHTML = exits();
  $("[role=status]").textContent = m === "landed" ? `${verdict(now())} ${mo.querySelector(".say")?.textContent ?? ""}` : said;
  const d = $("dialog");
  if (sheet) {
    d.innerHTML = `<div class="card">${CARD[sheet]()}</div>${btn("shut", "", "Close", "big shut")}`;
    if (!d.open) d.showModal();
  } else if (d.open) d.close();
  if (a) [...app.querySelectorAll(`[data-a="${a}"]`)].find((e) => e.dataset.v === v && !e.disabled)?.focus({ preventScroll: true });
}
app.addEventListener("click", (e) => {
  if (e.target === $("dialog")) { sheet = ""; return draw(); }
  const b = e.target.closest("[data-a]");
  if (!b || b.disabled) return;
  ACT[b.dataset.a](b.dataset.v);
  draw();
});
$("dialog").addEventListener("close", () => { if (sheet) { sheet = ""; draw(); } });
draw();
