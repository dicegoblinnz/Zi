// Direction B, "Say what you do". The page is one first-person paragraph: who
// you are, then what you're doing right now. The slab under it is a keyboard
// whose keys are this character's own things, for whichever blank you're on.
import * as R from "./lib/rules.js";
import { CREW } from "./lib/crew.js";

const query = new URLSearchParams(location.search);
if (query.get("theme")) document.documentElement.dataset.theme = query.get("theme");
const who = CREW.find((c) => c.id === query.get("c")) ?? CREW.find((c) => c.id === "isolde");

const blankS = (mode = "act") => ({ mode, doing: null, ch: 0, threat: null, adds: [], open: "", free: "", answered: {}, res: null, why: false });
let z = who.z();
let s = blankS();
let past = [];
let undo = [];

// ------------------------------------------------------------------- words
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const NAMES = new Set([...CREW.map((c) => c.name), ...z.bonds.map((b) => b.who)]);
const low = (t) => (/^I\b/.test(t) || NAMES.has(t.match(/^[\p{L}]+/u)?.[0]) ? t : t.charAt(0).toLowerCase() + t.slice(1));
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const andList = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const an = (n) => ([8, 11, 18].includes(n) ? "an" : "a");
const sign = (n) => (n < 0 ? `−${-n}` : `+${n}`);
const poolName = (k) => (k === "fury" ? "Fury" : R.POOLS[k].name);
const group = (skill) => R.groupOf(skill).key;
const groupOfPool = (k) => R.POOLS[k].group;
const want = () => (/^I\b/.test(z.aspiration) ? z.aspiration : `I want to ${low(z.aspiration)}`);
const vice = () => low(z.vice);

// "I can speak with the dead" is something you do, so it goes in as "I speak
// with the dead". Any other line goes in front: "I know every rule, so I …".
function doingOf(skill, line = "") {
  const can = line.match(/^I can (.+)/);
  if (can) return { skill, line, say: can[1] };
  return line ? { skill, line, pre: line } : { skill };
}
const DEFENCE = { stamina: ["endure", "agility", "might"], focus: ["insight", "perceive", "reason"], resolve: ["presence", "attune", "channel"] };
const bestAgainst = (pool) => {
  const k = [...DEFENCE[pool]].sort((a, b) => R.ratingOf(z, b) - R.ratingOf(z, a))[0];
  return doingOf(k, z.perms[k][0]);
};

// ------------------------------------------------------- what a power plugs in
// A new power gives any of these and nothing else on the page moves:
//   tracker(z)      what sits on its line under the pools
//   before(z, s)    clauses it can put on a roll (key, name, text, n, ways)
//   after(z, s, v)  what it can do once the die's down (say, cost, steps, pay)
const POWER = {
  oracle: {
    tracker: () => "Foresight, once a roll",
    after: (z, s) => {
      const seen = s.res.seen ?? 0;
      if (seen && !(seen === 1 && R.hasPick(z, "oracle", "deeper-sight"))) return [];
      return [{ key: "seen", say: seen ? "I look closer" : "I’ve already seen this", name: seen ? "Deeper sight" : "Foresight", cost: "1 Focus", steps: seen ? 1 : 2, can: R.canPay(z, "focus", 1), pay: (zz, ss) => { ss.res.seen = seen + 1; return R.pay(zz, "focus", 1); }, told: () => (seen ? "I’d seen all of this" : "I’d already seen this") }];
    },
  },
  berserker: {
    tracker: (z) => ({ word: z.play.rage ? "Fury, and you’re in a Rage" : "Fury", now: z.play.fury, max: R.poolMax(z, "stamina") }),
    before: (z, s) => (R.poolFor(s.doing.skill) !== "stamina" ? [] : R.powerOf("berserker").menu.filter((m) => ["ground-slam", "hurl", "charge", "execute"].includes(m.key) && R.hasPick(z, "berserker", m.key)).map((m) => ({ ...m, n: m.pay.either, ways: ["stamina", "fury"], power: true }))),
    after: (z, s) => {
      if (R.poolFor(s.doing.skill) !== "stamina") return [];
      const f = s.res.fury ?? 0, p = s.res.shove ?? 0;
      return [
        { key: "fury", say: f ? "More of my Fury goes in" : "My Fury goes into it", name: "Fury", cost: "1 Fury", steps: R.furyStep(z), can: z.play.fury > 0, no: "You’ve got no Fury yet. Spend Stamina and it comes back as Fury.", pay: (zz, ss) => { ss.res.fury = f + 1; return R.spendFury(zz, 1); }, told: (r) => `I put ${r.fury} Fury behind it` },
        { key: "shove", say: "I push even harder", name: "Push", cost: "1 Stamina, back as 1 Fury", steps: 1, can: R.canPay(z, "stamina", 1) && R.canPush(z, s.doing.skill), pay: (zz, ss) => { ss.res.shove = p + 1; return R.pay(zz, "stamina", 1); }, told: (r) => `I push with ${r.shove} more Stamina` },
      ];
    },
  },
};

// -------------------------------------------------------- the roll being said
// Say it all on a copy: drives first, then the roll, then what it costs. The
// tray uses the same thing to show what one more clause would do.
function sim(from, t) {
  const c = structuredClone(from);
  const pool = R.poolFor(t.doing.skill);
  const of = (k) => t.adds.filter((a) => a.k === k);
  if (of("drive").length) R.recover(c, "chase");
  const push = of("push").reduce((n, a) => n + a.n, 0);
  const off = of("uni").filter((a) => a.from === "off").reduce((n, a) => n + a.n, 0);
  const more = of("bond").length - of("against").length + of("help").reduce((n, a) => n + a.n, 0);
  const roll = R.rollOf(c, { skill: t.doing.skill, ch: t.ch, push, off, more, power: t.adds.some((a) => a.power), defend: t.mode === "defend" });
  let short = (push || off) && !R.canPush(c, t.doing.skill) ? "Your Stamina’s on 0, so you can’t push this." : "";
  if (t.mode === "act") c.play.after = "";
  const cost = {};
  for (const a of t.adds) {
    if (!a.from || a.from === "off") continue;
    const n = a.from === pool || a.from === "fury" ? a.n : a.n * 2;
    cost[a.from] = (cost[a.from] ?? 0) + n;
    if (!(a.from === "fury" ? R.spendFury(c, a.n) : R.pay(c, pool, a.n, a.from))) short ||= `You haven’t got the ${poolName(a.from)} for that.`;
  }
  for (const a of of("bond")) c.bonds.find((b) => b.id === a.id).used += 1;
  return { z: c, roll, short, cost: Object.entries(cost).map(([k, n]) => `${n} ${poolName(k)}`), pool };
}
const needs = (r) => (r.sure ? "You’re already there, so you don’t roll." : r.need <= 1 ? "Anything you roll does it." : r.need > 20 ? "Even a 20 won’t do it yet." : `You need ${an(r.need)} ${r.need} or more.`);
const then = (r) => (r.sure ? "then you don’t need to roll" : r.need > 20 ? "then even a 20’s not enough" : r.need <= 1 ? "then anything does it" : `then ${an(r.need)} ${r.need} does it`);
const now = () => R.resultOf({ die: s.res.die, bonus: s.res.bonus + s.res.after * R.STEP, target: s.res.target });
const ready = () => s.doing && s.ch && (s.mode === "act" || s.threat);
const lossOf = (v) => {
  const t = R.hurt(structuredClone(z), s.threat.pool, R.costOf(v));
  return andList(["fury", ...R.POOL_KEYS].filter((k) => t[k]).map((k) => `${t[k]} ${poolName(k)}`)) || "nothing I’ve got left";
};

// ------------------------------------------------------------ the sentence
const slot = (key, html, cls = "") => s.res ? `<span class="said ${cls}">${html}</span>` : `<span class="slot ${cls}${s.open === key ? " on" : ""}" role="button" tabindex="0" data-do="open" data-k="${key}">${html}</span>`;
const SHORT = { harder: "takes 1 more off if it lands", shift: "moves them or you", "open-up": "the next friend gets +3" };
const UNI = { harder: (n) => `going ${n}`, shift: (n) => `with ${n}`, "open-up": (n) => `with ${n}` };
function clause(a, pool) {
  const paid = () => (a.from === "off" ? "off the roll" : `for ${a.from === pool || a.from === "fury" ? a.n : a.n * 2} ${poolName(a.from)}`);
  if (a.k === "push") return `pushing it ${paid().replace("for", "with")}`;
  if (a.k === "uni") return `${(UNI[a.key] ?? UNI.shift)(z.names[a.key] || a.name)} ${paid()}`;
  if (a.k === "help") return a.n === 1 ? "with a friend’s help" : `with ${a.n} steps of help from a friend`;
  if (a.k === "against") return `even though it’s ${a.who}: ${low(a.line)}`;
  if (a.k === "bond") return `because of ${a.who}: ${low(a.line)}`;
  return `because ${a.which === "want" ? want() : vice()}`;
}
const ORDER = ["help", "push", "uni", "against", "bond", "drive"];
// told: how it goes in the story afterwards, with the numbers left out.
function sentence(told = false) {
  const put = told ? (_, html) => html : slot;
  if (s.mode === "free") return s.free ? `I ${esc(freeOf(s.free).say)}.` : "";
  let out = "";
  if (s.mode === "defend") {
    if (!s.threat) return "I’m up against <i class=\"gap\"></i>";
    out = `I’m up against ${put("threat", esc(low(s.threat.t)), `g-${groupOfPool(s.threat.pool)}`)}`;
    if (!told) out += ` at challenge ${s.ch ? put("ch", s.ch, "num") : '<i class="gap is-short"></i>'}`;
    out += ". ";
  }
  const d = s.doing;
  if (!d) return `Right now I <i class="gap"></i>`;
  const g = `g-${group(d.skill)}`;
  const skill = put("skill", R.SKILLS[d.skill].name, g);
  if (d.pre) out += `${put("doing", esc(d.pre), g)}, so I use my ${skill}`;
  else if (d.say) out += `I ${put("doing", esc(d.say), g)} with my ${skill}`;
  else out += `I ${put("doing", `use my ${R.SKILLS[d.skill].name}`, g)}`;
  if (s.mode === "act" && !told) out += ` against challenge ${s.ch ? put("ch", s.ch, "num") : '<i class="gap is-short"></i>'}`;
  const pool = R.poolFor(d.skill);
  let because = false;
  for (const a of [...s.adds].sort((x, y) => ORDER.indexOf(x.k) - ORDER.indexOf(y.k))) {
    const t = clause(a, pool);
    if (told && (a.k === "push" || a.k === "uni")) { out += `, ${esc(t.replace(/ (off the roll|(for|with) \d+ \w+)$/, ""))}`; continue; }
    out += `, ${because && t.startsWith("because") ? "and " : ""}${put(`add:${s.adds.indexOf(a)}`, esc(t))}`;
    because ||= t.startsWith("because");
  }
  if (!s.res) return ready() ? `${out}.` : out;
  return `${out}. ${ending(told)}`;
}
const verdict = (v) => (s.mode === "defend" ? (v.ok ? `I stop it${v.steps ? `, with ${plural(v.steps, "step")}` : ""}` : `it gets me for ${lossOf(v)}`)
  : v.ok ? `it works${v.steps ? `, with ${plural(v.steps, "step")}` : ""}` : `it doesn’t work${v.theirs ? `, and the GM gets ${plural(v.theirs, "step")}` : ""}`);
function ending(told) {
  const x = s.res;
  if (x.die == null) return "<b>I just do it.</b>";
  if (x.spin) return `I roll <span class="die is-rolling" id="die">${x.die}</span>`;
  const v = now();
  const roll = told ? "" : `I roll ${an(x.die)} <span class="die">${x.die}</span>, ${s.mode === "defend" || v.ok || x.told.length ? "and" : "but"} `;
  const end = (t) => `<b class="${v.ok ? "good" : "bad"}">${told || x.told.length ? cap(t) : t}.</b>`;
  if (!x.told.length) return roll + end(verdict(v));
  return `${told ? "" : `${roll}<s>${x.first}</s>. `}${end(`${andList(x.told)}, ${v.ok ? "so" : "but"} ${verdict(v)}`)}`;
}

// ---------------------------------------------------- things that take no roll
function freeList() {
  const p = z.play;
  const back = (k) => Math.min(R.poolMax(z, k) - p.pools[k], R.half(R.poolMax(z, k)));
  const once = (k) => (p.once[k] ? "You’ve done this already this scene." : "");
  const chase = once("chase") || (back("resolve") ? "" : "Your Resolve’s full.");
  const out = [
    { id: "breath", head: "Once a scene", say: "catch my breath", sub: `Takes your action. ${back("stamina")} Stamina back.`, no: once("breath"), run: (c) => R.recover(c, "breath") },
    { id: "stock", say: "take stock, and ask the GM one question", sub: `Takes your action. They have to answer truthfully, and you get ${back("focus")} Focus back. You act last next round.`, no: once("stock"), run: (c) => R.recover(c, "stock") },
    { id: "want", say: `go after it, because ${want()}`, sub: `You take the bigger risk, and get ${back("resolve")} Resolve back.`, no: chase, run: (c) => R.recover(c, "chase") },
    { id: "vice", say: `give in, because ${vice()}`, sub: `The GM adds a complication, and you get ${back("resolve")} Resolve back.`, no: chase, run: (c) => R.recover(c, "chase") },
  ];
  let head = "My power";
  const aura = [];
  for (const x of z.powers) {
    const rule = R.powerOf(x.key);
    aura.push(...rule.aura, ...rule.menu.filter((m) => m.aura && x.picks.includes(m.key)));
    for (const m of rule.menu.filter((q) => x.picks.includes(q.key) && q.pay && !["linked-fates", "ground-slam", "hurl", "charge", "execute"].includes(q.key))) {
      const n = m.pay.either;
      const fury = n && p.fury >= n;
      const bill = n ? { [fury ? "fury" : "stamina"]: n } : m.pay;
      const can = Object.entries(bill).every(([k, v]) => (k === "fury" ? p.fury >= v : R.canPay(z, k, v)));
      out.push({ id: m.key, head, say: `use ${z.names[m.key] || m.name}`, sub: `Costs ${andList([m.act ? "your action" : "", ...Object.entries(bill).map(([k, v]) => `${v} ${poolName(k)}`)].filter(Boolean))}. ${m.text}`, no: can ? "" : `Costs ${m.cost}, and you haven’t got it.`, run: (c) => Object.entries(bill).forEach(([k, v]) => (k === "fury" ? R.spendFury(c, v) : R.pay(c, k, v))) });
      head = "";
    }
  }
  const noAura = !p.pools.resolve ? "Your Resolve’s on 0, so no Aura." : p.aura ? "" : "You’re not holding an Aura.";
  [...R.AURA_USES, ...aura].forEach((a, i) => out.push({ id: `aura-${i}`, head: i ? "" : "My Aura", say: `spend my Aura on ${z.names[a.key] || a.name}`, sub: a.text, no: noAura, run: (c) => { c.play.aura = 0; if (a.name === "Rewind") R.rewind(c); } }));
  out.push({ id: "rest", head: "Time passes", say: "rest", sub: "Half of every pool back. Answer a pool’s question out loud and you get all of it.", run: (c) => R.rest(c, s.answered) });
  out.push({ id: "scene", say: "start a new scene", sub: "Your once a scene moves are ready again.", run: (c) => R.newScene(c) });
  return out;
}
const freeOf = (id) => freeList().find((f) => f.id === id);

// ---------------------------------------------------------------- the tray
const row = (act, say, sub, { cls = "", no = false } = {}) => `<button type="button" class="row ${cls}" ${act}${no ? " disabled" : ""}><span>${say}</span>${sub ? `<small>${sub}</small>` : ""}</button>`;
const head = (t, back = "") => `<div class="ask"><h2>${t}</h2>${back}</div>`;
const over = '<button type="button" class="link" data-do="over">Start over</button>';
const close = '<button type="button" class="link" data-do="open" data-k="">Back</button>';
const skills = () => `<div class="keys is-skills">${R.SKILL_KEYS.map((k) => `<button type="button" class="key g-${group(k)}" data-do="skill" data-k="${k}"${s.doing?.skill === k ? ' aria-pressed="true"' : ""}>${R.SKILLS[k].name} <small>${sign(R.bonusOf(z, k))}</small></button>`).join("")}</div>`;
const lines = () => R.SKILL_KEYS.flatMap((k) => z.perms[k].map((t, i) => row(`data-do="doing" data-k="${k}" data-i="${i}"`, esc(doingOf(k, t).say ?? t), `${R.SKILLS[k].name} ${sign(R.bonusOf(z, k))}`, { cls: `is-line g-${group(k)}` }))).join("");
const own = () => `<form data-form="own" class="own"><label for="own">Or say it your way (you can skip this)</label><div><input id="own" name="t" maxlength="120" autocomplete="off" placeholder="hold the door shut" value="${esc(s.doing?.own ? s.doing.say : "")}"><button type="submit" class="key">Use it</button></div></form>`;

const TRAY = {
  doing: () => (s.doing ? head("What do you do?", close) + own() : tabs()) + `<div>${lines()}</div><h3>Or just use a skill</h3>${skills()}`,
  skill: () => head("Which skill?", close) + skills(),
  threat: () => (s.threat ? head("What’s coming at you?", close) : tabs()) + R.POOL_KEYS.map((k) => `<h3>Comes off your ${poolName(k)}</h3><div class="wrap">${R.POOLS[k].hits.split(/, | or /).map((t) => `<button type="button" class="key g-${groupOfPool(k)}" data-do="threat" data-k="${k}" data-t="${esc(t)}">${esc(cap(t))}</button>`).join("")}</div>`).join(""),
  ch: () => head("How hard is it? Your GM says.", s.ch ? close : over) + `<div class="keys is-ch">${Array.from({ length: R.MAX_CHALLENGE }, (_, i) => {
    const r = sim(z, { ...s, ch: i + 1 }).roll;
    return `<button type="button" class="key" data-do="ch" data-n="${i + 1}" aria-label="Challenge ${i + 1}"${s.ch === i + 1 ? ' aria-pressed="true"' : ""}><b>${i + 1}</b><small>${r.sure ? "no roll" : r.need > 20 ? "over 20" : `roll ${Math.max(1, r.need)}+`}</small></button>`;
  }).join("")}</div>`,
  add() {
    const pool = R.poolFor(s.doing.skill);
    const has = (k, key) => s.adds.some((a) => a.k === k && (!key || a.key === key));
    const tryIt = (a) => sim(z, { ...s, adds: [...s.adds.filter((b) => !(b.k === a.k && ["bond", "drive"].includes(a.k))), a] });
    const left = sim(z, s).z.play.pools;
    const from = (n) => (left[pool] >= n ? pool : null);
    const pushFrom = from(1) ?? R.POOL_KEYS.find((k) => left[k] >= 2);
    const push = pushFrom && tryIt({ k: "push", n: 1, from: pushFrom });
    const keys = [`<button type="button" class="key" data-do="push" data-k="${pushFrom ?? ""}"${!push || push.short ? " disabled" : ""}><b>${has("push") ? "Push it again" : "Push it"}</b><small>${!push ? "nothing left to push with" : !R.canPush(z, s.doing.skill) ? "not at Stamina 0" : `${pushFrom === pool ? 1 : 2} ${poolName(pushFrom)}, ${then(push.roll)}`}</small></button>`];
    const unis = [...R.UNIVERSAL.filter((u) => s.mode === "act" || u.key !== "harder").map((u) => ({ ...u, n: 1 })), ...z.powers.flatMap((p) => POWER[p.key]?.before?.(z, s) ?? [])];
    for (const u of unis) {
      const f = from(u.n) ?? "off";
      const on = has("uni", u.key);
      keys.push(`<button type="button" class="key" data-do="uni" data-k="${u.key}" data-n="${u.n}" data-name="${esc(u.name)}" data-f="${f}" data-p="${u.power ? 1 : ""}" aria-pressed="${on}"${!on && f === "off" && !R.canPush(z, s.doing.skill) ? " disabled" : ""}><b>${esc(z.names[u.key] || u.name)}</b><small>${on ? "Tap to take it out" : `${f === "off" ? `${u.n * 3} off the roll` : `${u.n} ${poolName(f)}`}, ${esc(SHORT[u.key] ?? low(u.text))}`}</small></button>`);
    }
    const why = [];
    for (const b of z.bonds) if (R.callsLeft(b)) for (const t of b.yours.length ? b.yours : b.theirs) {
      if (s.adds.some((a) => a.k === "bond" && a.id === b.id)) continue;
      why.push(row(`data-do="bond" data-id="${b.id}" data-t="${esc(t)}"`, `because of ${esc(b.who)}: ${esc(low(t))}`, `${cap(then(tryIt({ k: "bond", id: b.id }).roll))}. If this touches ${esc(b.who)}, ${plural(R.callsLeft(b), "call")} left.`));
    }
    if (!z.play.once.chase && !has("drive")) {
      const back = Math.min(R.poolMax(z, "resolve") - z.play.pools.resolve, R.half(R.poolMax(z, "resolve")));
      const got = back ? `you get ${back} Resolve back` : "your Resolve’s full, so it gives you nothing yet";
      if (z.aspiration) why.push(row('data-do="drive" data-k="want"', `because ${esc(want())}`, `You take the bigger risk, and ${got}.`));
      if (z.vice) why.push(row('data-do="drive" data-k="vice"', `because ${esc(vice())}`, `The GM adds a complication, and ${got}.`));
    }
    const gm = [row('data-do="help"', "with a friend’s help", "For each step they give you, or if they’ve opened it up. Tap again for more.")];
    for (const b of z.bonds) for (const t of b.theirs) if (!s.adds.some((a) => a.k === "against" && a.id === b.id)) gm.push(row(`data-do="against" data-id="${b.id}" data-t="${esc(t)}"`, `even though it’s ${esc(b.who)}: ${esc(low(t))}`, "Your GM’s using this line, so it’s a step against you."));
    return head("Say more, or roll", over) + `<div class="keys is-more">${keys.join("")}</div>${why.length ? `<h3>Why you’re doing it</h3>${why.join("")}` : ""}<h3>From the table</h3>${gm.join("")}${own()}`;
  },
  clause(i) {
    const a = s.adds[i];
    const pool = R.poolFor(s.doing.skill);
    const rest = { ...s, adds: s.adds.filter((_, j) => j !== i) };
    const after = sim(z, rest).z;
    const ways = a.from ? [...R.waysToPay(after, pool, a.n), ...(a.power && z.play.fury >= a.n ? ["fury"] : []), ...(a.k === "uni" ? ["off"] : [])] : [];
    return head(cap(esc(clause(a, pool))), close) + ways.map((w) => row(`data-do="pay" data-i="${i}" data-f="${w}"`, w === "off" ? `Take ${a.n * 3} off the roll` : `Pay ${w === pool || w === "fury" ? a.n : a.n * 2} ${poolName(w)}`, a.from === w ? "How you’re paying now" : cap(then(sim(z, { ...rest, adds: [...rest.adds, { ...a, from: w }] }).roll)))).join("") + row(`data-do="drop" data-i="${i}"`, a.n > 1 && a.k !== "uni" ? "Take one of these out" : "Take it out", "");
  },
  die: () => head("What did your d20 come up?", close) + `<div class="keys is-ch">${Array.from({ length: 20 }, (_, i) => `<button type="button" class="key" data-do="mine" data-n="${i + 1}"><b>${i + 1}</b></button>`).join("")}</div>`,
  after() {
    if (s.res.spin) return head("Rolling");
    const v = now();
    const x = s.res;
    const harder = s.adds.some((a) => a.key === "harder") ? 1 : 0;
    const tell = [];
    if (x.aura) tell.push(`${x.aura === "20" ? "That’s a natural 20" : "That’s your number"}. ${x.held ? "You’re already holding an Aura, so use it now or give it to a friend." : "You’ve got an Aura."}`);
    if (s.mode === "act" && v.ok) tell.push(`In a fight that’s ${R.damageOf(v, harder)} damage${harder ? ", Harder and all" : ""}.${v.steps ? ` Out of one, your ${v.steps === 1 ? "step comes" : "steps come"} off whatever’s in your way.` : ""}`);
    if (v.ok) for (const a of s.adds.filter((q) => q.k === "uni" && q.key !== "harder")) tell.push(`${a.name}: ${R.UNIVERSAL.find((u) => u.key === a.key)?.text ?? ""}`);
    if (!v.ok) tell.push(s.mode === "defend" ? "That hasn’t come off yet." : v.theirs ? `Your GM spends ${v.theirs === 1 ? "it" : "them"} against you.` : "That’s all. Nothing worse happens.");
    const can = x.die == null ? [] : z.powers.flatMap((p) => POWER[p.key]?.after?.(z, s, v) ?? []);
    const rows = can.map((c) => {
      const to = R.resultOf({ die: x.die, bonus: x.bonus + (x.after + c.steps) * R.STEP, target: x.target });
      return row(`data-do="after" data-k="${c.key}"`, c.say, `${c.name}. ${c.can ? `${c.cost} for ${plural(c.steps, "step")}. Then ${esc(verdict(to))}.` : c.no ?? `Costs ${c.cost}, and you haven’t got it.`}`, { no: !c.can, cls: "is-power" });
    });
    if (s.mode === "act" && v.theirs && !x.hit) rows.push(row('data-do="gmhit"', `It costs me ${v.theirs} ${poolName(R.poolFor(s.doing.skill))}`, "Only if your GM spends the steps on hurting you."));
    return head(s.mode === "defend" && !v.ok ? "Before you take it" : "What it gets you") + tell.map((t) => `<p>${esc(t)}</p>`).join("") + rows.join("");
  },
  free: () => tabs() + freeList().map((f) => `${f.head ? `<h3>${f.head}</h3>` : ""}${row(`data-do="free" data-k="${f.id}"`, esc(cap(f.say)), esc(f.no || f.sub), { no: Boolean(f.no) })}`).join(""),
  sure: () => head("Is that it?", over) + `<p>${esc(freeOf(s.free).sub)}</p>`,
  rest: () => head("Answer any of these out loud, as them", over) + R.POOL_KEYS.map((k) => `<h3>Fills your ${poolName(k)}</h3>${R.QUESTIONS[k].map((t, i) => row(`data-do="answer" data-k="${k}" data-i="${i}" aria-pressed="${s.answered[k] === i}"`, esc(t), z.play.asked[k] === i ? "You answered this one last time." : "", { no: z.play.asked[k] === i, cls: `g-${groupOfPool(k)}` })).join("")}`).join(""),
  pool(k) {
    const p = R.POOLS[k];
    const n = z.play.pools[k];
    return head(`${p.name}, ${n} of ${R.poolMax(z, k)}`, close) + `<p>It’s what you spend on ${R.GROUPS.find((g) => g.pool === k).name}, and what ${esc(p.hits)} takes off you. ${n ? "At 0: " : "You’re on 0. "}${esc(p.zero)}</p><p>${R.poolParts(z, k).map(([t, v]) => `${esc(t)}, ${v}`).join(". ")}.</p><div class="keys is-more"><button type="button" class="key" data-do="nudge" data-k="${k}" data-n="-1"${n ? "" : " disabled"}><b>Lose 1</b></button><button type="button" class="key" data-do="nudge" data-k="${k}" data-n="1"${n < R.poolMax(z, k) ? "" : " disabled"}><b>Get 1 back</b></button></div>`;
  },
  power(k) {
    const rule = R.powerOf(k);
    const next = R.nextUnlock(z, k);
    const li = (m, more = "") => `<li><b>${esc(z.names[m.key] || m.name)}</b>${more} ${esc(m.text)}</li>`;
    return head(rule.name, close) + `<p>${esc(rule.line)}</p><ul>${R.unlocksIn(z, k).map((u) => li(u)).join("")}${rule.menu.filter((m) => R.hasPick(z, k, m.key)).map((m) => li(m, ` <i>(${esc(m.cost)})</i>`)).join("")}${next ? `<li>Next, with ${next.at} picks: ${esc(next.name)}.</li>` : ""}</ul>`;
  },
};
const tabs = () => `<div class="tabs" role="group" aria-label="What’s happening">${[["act", "I act"], ["defend", "I defend"], ["free", "No roll"]].map(([k, t]) => `<button type="button" data-do="mode" data-k="${k}" aria-pressed="${s.mode === k}">${t}</button>`).join("")}</div>`;
function which() {
  if (s.open) { const [a, b] = s.open.split(":"); return a === "add" ? TRAY.clause(Number(b)) : TRAY[a](b); }
  if (s.res) return TRAY.after();
  if (s.mode === "free") return s.free === "rest" ? TRAY.rest() : s.free ? TRAY.sure() : TRAY.free();
  if (s.mode === "defend" && !s.threat) return TRAY.threat();
  return !s.doing ? TRAY.doing() : !s.ch ? TRAY.ch() : TRAY.add();
}

// ---------------------------------------------------------------- drawing it
const app = document.getElementById("app");
app.innerHTML = `<section class="story"><div id="me"></div><p id="say"></p><p id="maths" role="status"></p></section><section class="slab"><div class="has" id="has"></div><div id="tray"></div><div class="foot" id="foot"></div></section>`;
const box = document.createElement("dialog");
box.setAttribute("aria-label", "More about you");
document.body.append(box);
const $ = (id) => document.getElementById(id);

const resting = () => !s.doing && !s.threat && !s.free && !s.res;
function me() {
  const used = z.play.once.chase ? "is-used" : "";
  const tap = (k, t) => `<span class="slot g-soul ${used}" role="button" tabindex="0" data-do="drives" data-k="${k}">${esc(t)}</span>`;
  const last = past.at(-1);
  return `<h1>I’m ${esc(who.name)}, ${esc(low(z.concept))}.</h1> <p class="drives">${z.aspiration ? tap("want", want()) : ""}${z.vice ? `, and ${tap("vice", vice())}` : ""}. <button type="button" class="link" data-do="more">More about me</button></p>${resting() && last ? `<p class="last">${last.t} <button type="button" class="link" data-do="undo">Undo</button> <button type="button" class="link" data-do="more" data-k="past">Read it all back</button></p>` : ""}`;
}
function maths() {
  if (s.res) {
    if (s.res.spin) return "";
    const v = now();
    const b = s.res.bonus + s.res.after * R.STEP;
    return s.res.die == null ? `You’re at ${sign(b)}, and it’s ${s.res.target}.` : `${s.res.die} and ${sign(b)} is ${v.total}, against ${s.res.target}.`;
  }
  if (s.mode === "free" || !ready()) return "";
  const m = sim(z, s);
  if (m.short) return `<strong>${esc(m.short)}</strong>`;
  const drag = m.roll.parts.filter(([t, n]) => n < 0 && /0$|Rage/.test(t)).map(([t]) => `${t}, so it’s a step harder.`);
  return `${needs(m.roll)}${m.cost.length ? ` It costs ${andList(m.cost)}.` : ""} ${esc(drag.join(" "))}${s.why ? ` ${m.roll.parts.map(([t, n]) => `${esc(t)}, ${sign(n)}`).join(". ")}. That’s ${sign(m.roll.bonus)}, against ${m.roll.target}.` : ' <button type="button" class="link" data-do="why">Why?</button>'}`;
}
function has() {
  const next = !s.res && ready() ? sim(z, s).z.play : z.play;
  const marks = (n, max, to = n) => `<span class="marks" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < Math.min(n, to) ? "" : i < n ? "going" : i < to ? "coming" : "gone"}"></i>`).join("")}</span>`;
  const pools = R.POOL_KEYS.map((k) => `<button type="button" class="g-${groupOfPool(k)}" data-do="open" data-k="pool:${k}" aria-label="${poolName(k)} ${z.play.pools[k]} of ${R.poolMax(z, k)}"><span>${poolName(k)} <b>${z.play.pools[k]}</b></span>${marks(z.play.pools[k], R.poolMax(z, k), next.pools[k])}</button>`).join("");
  const powers = z.powers.map((p) => {
    const t = POWER[p.key]?.tracker?.(z) ?? "";
    return `<button type="button" class="power" data-do="open" data-k="power:${p.key}"><b>${R.powerOf(p.key).name}</b><span>${typeof t === "string" ? esc(t) : `${esc(t.word)} <b>${t.now}</b>`}</span>${t.max ? marks(t.now, t.max, next.fury) : ""}</button>`;
  }).join("");
  return `<div class="pools">${pools}<button type="button" class="aura" data-do="aura" aria-label="Aura, ${z.play.aura ? "holding one" : "none"}"><span>Aura</span><i class="hex${z.play.aura ? " is-full" : ""}" aria-hidden="true"></i></button></div>${powers}`;
}
function foot() {
  const main = (d, t, no = false) => `<button type="button" class="go" data-do="${d}"${no ? " disabled" : ""}>${t}</button>`;
  if (s.res?.spin) return main("done", "Rolling", true);
  if (s.res) { const v = now(); return main("done", s.mode === "defend" && !v.ok ? `Lose ${esc(lossOf(v).replace("nothing I’ve got left", "nothing more"))}` : "Carry on"); }
  if (s.mode === "free") return s.free ? main("free-go", s.free === "rest" ? "Rest" : "Do it") : "";
  if (!ready()) return "";
  const m = sim(z, s);
  return m.roll.sure ? main("roll", "Just do it", Boolean(m.short)) : `<button type="button" class="side" data-do="open" data-k="die"${m.short ? " disabled" : ""}>I’ve got my own die</button>${main("roll", "Roll it", Boolean(m.short))}`;
}
function draw(top = true) {
  const f = document.activeElement?.dataset?.do ? { ...document.activeElement.dataset } : null;
  app.dataset.at = resting() ? "rest" : "say";
  $("me").innerHTML = me();
  $("say").innerHTML = R.isOut(z) && resting() ? "All three of my pools are on 0, so I’m out of the scene." : resting() && s.mode === "free" ? `Right now I <i class="gap"></i>` : sentence();
  $("maths").innerHTML = maths();
  $("has").innerHTML = has();
  $("tray").innerHTML = which();
  $("foot").innerHTML = foot();
  if (top) $("tray").scrollTop = 0;
  const st = app.querySelector(".story");
  st.scrollTop = resting() ? 0 : st.scrollHeight;
  if (f) ([...app.querySelectorAll("[data-do]")].find((e) => e.dataset.do === f.do && e.dataset.k === f.k && e.dataset.i === f.i && !e.disabled) ?? app.querySelector("#foot .go, #tray button"))?.focus({ preventScroll: true });
}
function more(k) {
  const col = (t, list) => (list.length ? `<p class="hint">${t}</p><ul>${list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  const story = `<h2 id="past">What I’ve done</h2>${past.length ? past.map((p) => `<p>${p.t}${p.n ? ` <small>${p.n}</small>` : ""}</p>`).join("") : "<p>Nothing yet. Everything you do goes here.</p>"}`;
  const rest = `<h2>What I can do</h2>${R.SKILL_KEYS.filter((x) => z.perms[x].length).map((x) => `<h3 class="g-${group(x)}">${R.SKILLS[x].name} ${sign(R.bonusOf(z, x))}</h3><ul>${z.perms[x].map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`).join("")}<p>${andList(R.SKILL_KEYS.filter((x) => !z.perms[x].length).map((x) => `${R.SKILLS[x].name} ${sign(R.bonusOf(z, x))}`))}, with nothing written under them yet.</p>
    <h2>Who matters to me</h2>${z.bonds.map((b) => `<h3>${esc(b.who)}</h3>${col("I can call on this", b.yours)}${col("They can use this", b.theirs)}<p class="hint">${plural(R.callsLeft(b), "call")} left this session.</p>`).join("")}
    <h2>What I carry</h2><p>${esc(andList(z.items.map((x, i) => (i ? low(x.t) : x.t))))}.</p><p>Power ${z.power}.</p><button type="button" class="key" data-do="session">Start a new session</button>`;
  box.innerHTML = `<button type="button" class="key close" data-do="shut">Close</button><h1>${esc(who.name)}</h1><p>${esc(z.about)}</p>${k === "past" ? story + rest : rest + story}`;
  box.showModal();
  box.scrollTop = 0;
}

// ---------------------------------------------------------------- doing it
const keep = () => { undo.push({ z: structuredClone(z), past: [...past], s: structuredClone(s) }); undo = undo.slice(-20); };
function land(die) {
  const m = sim(z, s);
  if (m.short) return;
  keep();
  z = m.z;
  s.open = "";
  const aura = die == null ? "" : R.auraDie(z, die);
  s.res = { die, bonus: m.roll.bonus, target: m.roll.target, after: 0, told: [], aura, held: Boolean(z.play.aura), first: "", spin: false };
  if (aura) z.play.aura = 1;
  s.res.first = esc(verdict(now()));
}
const add = (a) => { s.adds.push(a); s.open = ""; draw(); };
const DO = {
  mode: (d) => { s = blankS(d.k); draw(); },
  open: (d) => { if (s.res && !/^(pool|power|$)/.test(d.k)) return; s.open = s.open === d.k ? "" : d.k; draw(); },
  over: () => { s = blankS(s.mode); draw(); },
  why: () => { s.why = true; draw(false); },
  doing: (d) => { s.doing = doingOf(d.k, z.perms[d.k][Number(d.i)]); s.adds = s.adds.filter((a) => !a.from); s.open = ""; draw(); },
  skill: (d) => { s.doing = s.open === "skill" && s.doing.own ? { ...s.doing, skill: d.k } : doingOf(d.k); s.adds = s.adds.filter((a) => !a.from); s.open = ""; draw(); },
  threat: (d) => { s.threat = { t: d.t, pool: d.k }; s.doing = bestAgainst(d.k); s.adds = s.adds.filter((a) => !a.from); s.open = ""; draw(); },
  ch: (d) => { s.ch = Number(d.n); s.open = ""; draw(); },
  push: (d) => { const p = s.adds.find((a) => a.k === "push" && a.from === d.k); if (p) { p.n += 1; draw(false); } else add({ k: "push", n: 1, from: d.k }); },
  uni: (d) => { if (s.adds.some((a) => a.key === d.k)) { s.adds = s.adds.filter((a) => a.key !== d.k); draw(false); } else add({ k: "uni", key: d.k, name: d.name, n: Number(d.n), from: d.f, power: Boolean(d.p) }); },
  bond: (d) => { s.adds = s.adds.filter((a) => a.k !== "bond"); add({ k: "bond", id: d.id, who: z.bonds.find((b) => b.id === d.id).who, line: d.t }); },
  against: (d) => add({ k: "against", id: d.id, who: z.bonds.find((b) => b.id === d.id).who, line: d.t }),
  drive: (d) => add({ k: "drive", which: d.k }),
  help: () => { const h = s.adds.find((a) => a.k === "help"); if (h) { h.n += 1; draw(false); } else add({ k: "help", n: 1 }); },
  pay: (d) => { s.adds[Number(d.i)].from = d.f; s.open = ""; draw(); },
  drop: (d) => { const a = s.adds[Number(d.i)]; if (a.n > 1 && a.k !== "uni") a.n -= 1; else s.adds.splice(Number(d.i), 1); s.open = ""; draw(); },
  mine: (d) => { land(Number(d.n)); draw(); },
  roll() {
    if (sim(z, s).roll.sure) { land(null); return draw(); }
    land(1 + Math.floor(Math.random() * 20));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return draw();
    const mine = s;
    mine.res.spin = true;
    draw();
    const t = setInterval(() => { const e = $("die"); if (e) e.textContent = 1 + Math.floor(Math.random() * 20); }, 70);
    setTimeout(() => { clearInterval(t); mine.res.spin = false; if (s === mine) draw(); }, 560);
  },
  after(d) {
    const c = z.powers.flatMap((p) => POWER[p.key]?.after?.(z, s, now()) ?? []).find((x) => x.key === d.k);
    if (!c?.can || !c.pay(z, s)) return;
    s.res.after += c.steps;
    (s.res.by ??= {})[c.key] = c.told(s.res);
    s.res.told = Object.values(s.res.by);
    draw();
  },
  gmhit: () => { R.hurt(z, R.poolFor(s.doing.skill), now().theirs); s.res.hit = true; draw(); },
  done() {
    const v = now();
    const t = sentence(true);
    const n = maths();
    if (s.mode === "defend" && !v.ok) R.hurt(z, s.threat.pool, R.costOf(v));
    past.push({ t, n });
    s = blankS();
    draw();
  },
  free: (d) => { s.free = d.k; draw(); },
  answer: (d) => { const i = Number(d.i); if (s.answered[d.k] === i) delete s.answered[d.k]; else s.answered[d.k] = i; draw(false); },
  "free-go"() { const f = freeOf(s.free); const t = sentence(true); keep(); f.run(z); past.push({ t, n: "" }); s = blankS(); draw(); },
  drives: (d) => {
    if (s.res || (!resting() && s.mode !== "free" && !ready())) return;
    if (ready()) { if (!z.play.once.chase) { s.adds = s.adds.filter((a) => a.k !== "drive"); add({ k: "drive", which: d.k }); } return; }
    s = blankS("free");
    if (!freeOf(d.k).no) s.free = d.k;
    draw();
  },
  aura: () => { if (s.res) return; s = blankS("free"); draw(); [...app.querySelectorAll("#tray h3")].find((h) => h.textContent === "My Aura")?.scrollIntoView(); },
  nudge: (d) => { keep(); if (d.n > 0) R.heal(z, d.k, 1); else z.play.pools[d.k] -= 1; draw(false); },
  undo: () => { const u = undo.pop(); if (!u) return; ({ z, past } = u); s = blankS(); draw(); },
  more: (d) => more(d.k),
  session: () => { keep(); R.newSession(z); box.close(); draw(); },
  shut: () => box.close(),
};
document.addEventListener("click", (e) => {
  const el = e.target.closest?.("[data-do]");
  if (el && !el.disabled && !s.res?.spin) DO[el.dataset.do](el.dataset);
});
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("span[role=button]")) { e.preventDefault(); e.target.click(); }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const t = R.text(e.target.elements.t.value, 120).replace(/^I (can )?/i, "").replace(/[.\s]+$/, "");
  if (t && s.doing) { s.doing = { skill: s.doing.skill, say: t, own: true }; s.open = ""; draw(); }
});
draw();
