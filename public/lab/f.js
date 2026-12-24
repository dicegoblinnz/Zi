// The story so far: the sheet's one page of writing. What's happened is at the
// top, the ways the next line can start are under it, and finishing one of
// those sentences is how you roll.
import * as R from "./lib/rules.js";
import { CREW } from "./lib/crew.js";

const q = new URLSearchParams(location.search);
if (q.get("theme") === "light") document.documentElement.dataset.theme = "light";
const me = CREW.find((c) => c.id === q.get("c")) ?? CREW.find((c) => c.id === "isolde");
const app = document.getElementById("app");
document.title = me.name;

let z = me.z();
if (R.picksIn(z, "oracle")) z.play.start = { ...z.play.pools };
let lines = [];          // everything written, scene breaks included
let view = "page";       // page, write, rest, read
let w = null;            // the line being written
let drawer = "";         // a pool, or "aura"
let editing = "", lastCh = 0, spin = false, rolledAt = 0, rests = {}, copied = false;
const undo = [];

// ------------------------------------------------------------ small things
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const sign = (n) => (n < 0 ? `−${-n}` : `+${n}`);
const steps = (n) => `${n} step${n === 1 ? "" : "s"}`;
const bare = (s) => s.trim().replace(/[.\s]+$/, "");
const low = (s) => (/^I\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const P = (k) => R.POOLS[k].name;
const btn = (label, a, v = "", o = {}) => `<button type="button" data-a="${a}" data-v="${esc(v)}" class="${o.c ?? ""}"${"on" in o ? ` aria-pressed="${Boolean(o.on)}"` : ""}${o.off ? " disabled" : ""}${o.label ? ` aria-label="${esc(o.label)}"` : ""}>${label}</button>`;
// One mark is one step, and one step's worth one point out of a pool, so
// both get drawn the same way wherever they turn up.
const marks = (n, max = n, c = "") => (max > 0 ? `<span class="marks ${c}" aria-hidden="true">${Array.from({ length: Math.min(max, 30) }, (_, i) => `<i${i < n ? "" : ' class="gone"'}></i>`).join("")}</span>` : "");
const keep = () => { undo.push(structuredClone({ z, lines })); if (undo.length > 30) undo.shift(); };

// ------------------------------------------------------------ the writing
// "I hold the door" is "I held the door" if it works and "I tried to hold the
// door" if it doesn't. Anything it can't be sure of stays exactly as typed.
const IRR = Object.fromEntries("hold held,take took,make made,fight fought,throw threw,speak spoke,find found,know knew,feel felt,go went,hit hit,read read,run ran,swing swung,shoot shot,cut cut,put put,set set,shut shut,get got,give gave,come came,see saw,say said,tell told,think thought,stand stood,sit sat,break broke,catch caught,bring brought,buy bought,build built,draw drew,drive drove,eat ate,fall fell,fly flew,hide hid,keep kept,lead led,leave left,let let,light lit,lose lost,meet met,pay paid,ride rode,ring rang,rise rose,send sent,shake shook,sing sang,sleep slept,slide slid,spin spun,steal stole,stick stuck,strike struck,swear swore,sweep swept,swim swam,teach taught,tear tore,wake woke,wear wore,win won,write wrote,bend bent,bind bound,bite bit,blow blew,creep crept,dig dug,fling flung,grind ground,hang hung,hurt hurt,kneel knelt,understand understood,weave wove,wind wound,do did,have had,begin began,choose chose,forget forgot,freeze froze,grow grew,lay laid,lie lied,ring rang,sell sold,spend spent,split split,spread spread,lean leaned,open opened,offer offered,listen listened,answer answered,visit visited,whisper whispered,enter entered,cover covered,quit quit,beg begged,step stepped,wrap wrapped".split(",").map((x) => x.split(" ")));
const PAST = new Set(Object.values(IRR));
const REG = new Set("shout yell grab push pull kick walk climb jump ask try look turn stab slam duck roll pick lift charge move shove drag lock slip drop smash call block dodge carry follow talk warn".split(" "));
function past(v) {
  if (IRR[v]) return IRR[v];
  if (v.endsWith("e")) return `${v}d`;
  if (/[^aeiou]y$/.test(v)) return `${v.slice(0, -1)}ied`;
  if (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(v)) return `${v}${v.at(-1)}ed`;
  return `${v}ed`;
}
function told(text) {
  const t = bare(text);
  const m = t.match(/^(?:I (?:can |try to |want to )?)?((?:(?!rally|fly|reply|rely|apply)[a-z]+ly |just |also |then |now )*)([a-z]+)(.*)$/);
  if (!m || /^(am|was|will|would|could|should|might|must|can|cannot|had|did|don|won|never|not|my|the|a)$/.test(m[2]) || (PAST.has(m[2]) && !IRR[m[2]]) || (/ed$/.test(m[2]) && !/^(need|feed|bleed|speed|shed|heed)$/.test(m[2]))) return { did: t, tried: "" };
  const rest = m[3].replace(/ (and|then) ([a-z]+)\b/g, (all, j, v) => (IRR[v] || REG.has(v) ? ` ${j} ${past(v)}` : all));
  const did = m[2] === "tell" && /^ (when|if|who|what|whether|how)\b/.test(m[3]) ? "could tell" : past(m[2]);
  return { did: `I ${m[1]}${did}${rest}`, tried: `I tried to ${m[1]}${m[2]}${m[3]}` };
}
// What you do about something coming at you. You pick the words, and the
// skill comes with them.
const DEFEND = { might: "block it", agility: "dodge it", endure: "stand and take it", reason: "think past it", perceive: "spot it in time", insight: "read them", channel: "throw power at it", attune: "feel it coming", presence: "stare it down" };

const now = (l) => R.resultOf({ die: l.res.die, bonus: l.res.bonus + l.res.after * R.STEP, target: l.res.target });
const lost = (took) => ["fury", ...R.POOL_KEYS].filter((k) => took[k]).map((k) => `${took[k]} ${k === "fury" ? "Fury" : P(k)}`).join(" and ");
function prose(l) {
  if (l.own != null) return l.own;
  if (l.kind !== "roll") return l.text;
  const v = now(l);
  const by = v.steps ? `${cap(steps(v.steps))} to spare.` : v.theirs ? `${cap(steps(v.theirs))} short.` : v.sure ? "" : v.over === 0 ? "Exactly enough." : v.ok ? "" : "Just short.";
  const bond = l.bond ? `, ${l.bond.how} ${l.bond.who}` : "";
  const cost = l.took ? (lost(l.took) ? `It cost me ${lost(l.took)}.` : "") : "";
  const extra = v.ok ? l.said.join(" ") : "";
  if (l.mode === "defend") {
    const t = told(DEFEND[l.skill]);
    return [`${cap(bare(l.text) || "Something")} came at me.`, `${v.ok ? t.did : t.tried}${bond}.`, extra, by, v.ok ? "" : cost || "It got through."].filter(Boolean).join(" ");
  }
  const t = told(l.text);
  if (!bare(l.text) || (!v.ok && !t.tried)) {
    const lead = bare(l.text) ? `${t.did}${bond}.` : l.perm ? `“${bare(l.perm)}.”` : `I used ${R.SKILLS[l.skill].name}${bond}.`;
    return [lead, extra, v.ok ? "It worked." : "It didn’t work.", by, cost].filter(Boolean).join(" ");
  }
  return [`${v.ok ? t.did : t.tried}${bond}.`, extra, by, cost].filter(Boolean).join(" ");
}
// A 20 while you're holding an Aura is a second one, to use now or give away.
const spare = () => { const l = lines.at(-1); return l?.kind === "roll" && l.res.aura && l.res.held && !l.res.gone ? l : null; };
const spendAura = () => { const l = spare(); if (l) l.res.gone = true; else z.play.aura = 0; };
const add = (l) => { editing = ""; drawer = ""; const x = { id: R.newId(), said: [], ...l }; lines.push(x); view = "page"; return x; };
const note = (text, facts = "", o = {}) => add({ kind: "note", text, facts, ...o });
const written = () => lines.filter((l) => l.kind !== "break");

// ------------------------------------------------------------ powers
// A new power plugs in here: what it holds, and what it can do to a line
// that's already landed. Its menu and costs come from powers.js.
const HOLDS = {
  berserker: () => ({ name: "Fury", n: z.play.fury, max: R.poolMax(z, "stamina"), say: z.play.rage ? "You’re in a Rage, so hits come off this first." : "" }),
  summoner: () => ({ name: "Summons", n: z.play.summons, max: 0 }),
};
const isBody = (l) => R.poolFor(l.skill) === "stamina";
const LATER = {
  foresight: { power: "oracle", at: 1, name: "Foresight", cost: "1 Focus", gain: 2, show: (l) => !l.res.seen, can: () => R.canPay(z, "focus", 1), run(l) { R.pay(z, "focus", 1); l.res.seen = 1; }, say: "I’d foreseen it." },
  deeper: { power: "oracle", at: 1, name: "Deeper sight", cost: "1 Focus", gain: 1, show: (l) => l.res.seen === 1 && R.hasPick(z, "oracle", "deeper-sight"), can: () => R.canPay(z, "focus", 1), run(l) { R.pay(z, "focus", 1); l.res.seen = 2; } },
  fury: { power: "berserker", at: 1, name: "Fury", cost: "1 Fury", gain: () => R.furyStep(z), show: isBody, can: () => z.play.fury > 0, run() { R.spendFury(z, 1); }, say: "I put my Fury into it." },
  shove: { power: "berserker", at: 1, name: "Push again", cost: "1 Stamina", gain: 1, show: isBody, can: (l) => R.canPush(z, l.skill) && R.canPay(z, "stamina", 1), run() { R.pay(z, "stamina", 1); } },
};
const gainOf = (x) => (typeof x.gain === "function" ? x.gain() : x.gain);
const nameOf = (a) => z.names[a.key] || a.name;

// ------------------------------------------------------------ the page
const row = (opener, body, c = "") => `<div class="row ${c}"><div class="lead">${opener}</div><div class="say">${body}</div></div>`;
const tag = (s) => `<small class="tag g-${R.groupOf(s).key}">${R.SKILLS[s].name} ${sign(R.bonusOf(z, s))}</small>`;

function page() {
  const all = written(), last = all.at(-1);
  const sceneStart = lines.findLastIndex((l) => l.kind === "break") + 1;
  const show = lines.slice(sceneStart).slice(-3);
  const perms = R.SKILL_KEYS.flatMap((s) => z.perms[s].map((t) => ({ s, t })));
  const can = perms.filter((p) => /^I can /.test(p.t)), other = perms.filter((p) => !/^I can /.test(p.t));
  const line = (p, words) => btn(`<span>${esc(words)}</span> ${tag(p.s)}`, "do", `${p.s}|${p.t}`, { c: "clause" });
  const back = R.heal(structuredClone(z), "resolve", R.half(R.poolMax(z, "resolve")));
  const chased = z.play.once.chase, full = !back;
  const chase = (words, kind) => btn(`<span>${esc(words)}</span> <small class="tag g-soul">${chased ? "Done this scene" : full ? "Your Resolve’s full" : `${kind === "want" ? "Take the bigger risk" : "Give in"}, ${back} Resolve back`}</small>`, "chase", kind, { c: "clause", off: chased || full });
  const stop = (k, words, small) => { const r = R.RECOVER[k], n = R.heal(structuredClone(z), r.pool, R.half(R.poolMax(z, r.pool))); return btn(`<span>${words}</span> <small class="tag g-${R.POOLS[r.pool].group}">${z.play.once[k] ? "Done this scene" : n ? `${n} ${P(r.pool)} back, ${small}` : `Your ${P(r.pool)}’s full`}</small>`, "recover", k, { c: "clause", off: z.play.once[k] || (!n && k === "breath") }); };
  return `<section class="story${all.length ? " is-going" : ""}">
    <header><h1>${esc(me.name)}</h1><p class="concept">${esc(z.concept)}</p>${all.length ? "" : `<p class="about">${esc(z.about)}</p>`}</header>
    ${all.length ? `<div class="bar"><h2>${lines.length > sceneStart ? "This scene" : "A new scene"}</h2>${undo.length && lines.length === sceneStart ? btn("Undo", "undo") : ""}${btn("Read it back", "read", "", { label: `Read it back, ${all.length} lines` })}</div>` : ""}
    <div class="account" aria-live="polite">${show.map((l) => entry(l, l === last)).join("")}${lines.length > sceneStart ? "" : `<p class="blank">${all.length ? "Nothing in this one yet." : "Nothing’s written yet. Tap a line below to do it, and the roll writes it here."}</p>`}${R.isOut(z) ? '<p class="blank">All three pools are at 0, so you’re out of the scene.</p>' : ""}</div>
  </section>
  <section class="next" aria-label="The next line">
    ${z.aspiration ? row("I want to", chase(low(bare(z.aspiration)), "want")) : ""}
    ${z.vice ? row("But", chase(low(bare(z.vice)), "vice")) : ""}
    ${can.length ? row("I can", can.map((p) => line(p, p.t.slice(6))).join(""), "is-can") : ""}
    ${other.length ? row("And", other.map((p) => line(p, p.t)).join("")) : ""}
    ${z.bonds.length ? row("I know", z.bonds.map(person).join("")) : ""}
    ${z.powers.map(power).join("")}
    ${row("Then", stop("breath", "I catch my breath", "takes your action") + stop("stock", "I take stock", "ask the GM a question, act last") + btn("<span>the scene ends</span>", "scene", "", { c: "clause" }) + btn('<span>we rest</span> <small class="tag">Half of every pool, more if you answer a question</small>', "rest", "", { c: "clause" }))}
    ${z.items.length ? row("I carry", `<p class="flat">${esc(z.items.map((x, i) => (i ? low(x.t) : cap(x.t))).join(", "))}.</p>`) : ""}
  </section>${dock()}`;
}
function person(b) {
  const n = R.callsLeft(b), call = n > 0;
  return `<details class="who"><summary><b>${esc(b.who)}</b> ${b.yours[0] ? esc(b.yours[0]) : `has this on me: ${esc(low(b.theirs[0] ?? ""))}`}${marks(n, R.levelOf(b))}<span class="sr">${n} of ${R.levelOf(b)} calls left</span></summary>
    ${b.yours.slice(1).map((t) => `<p>${esc(t)}</p>`).join("")}${b.yours[0] ? b.theirs.map((t) => `<p>They’ve got this on you: ${esc(low(t))}</p>`).join("") : ""}
    <p class="hint">${call ? `You can call on this ${n === 1 ? "once more" : `${n} more times`} this session, for +3 on something that touches ${esc(b.who)}.` : "You’ve called on this all you can this session."}</p>
    ${call ? btn(`Do something that touches ${esc(b.who)}`, "with", b.id, { c: "plain" }) : ""}</details>`;
}
function power(p) {
  const rule = R.powerOf(p.key), h = HOLDS[p.key]?.();
  const use = (a) => {
    if (!a.pay) return "";
    const from = a.pay.either ? [["fury", a.pay.either], ["stamina", a.pay.either]] : Object.entries(a.pay);
    return `<div class="btns">${from.map(([k, n]) => btn(`Use it, ${n} ${k === "fury" ? "Fury" : P(k)}`, "use", `${a.key}|${k}|${n}`, { c: "plain", off: k === "fury" ? z.play.fury < n : !R.canPay(z, k, n) })).join("")}</div>`;
  };
  return row(/^[AO]/.test(rule.name) ? "I’m an" : "I’m a", `<details class="who"><summary><b>${rule.name.toLowerCase()}</b> ${esc(rule.line)}</summary>
    ${h ? `<p><b>${h.name} ${h.n}</b> ${h.max ? marks(h.n, h.max, "g-body") : ""} ${h.say ?? ""}</p>` : ""}
    ${R.unlocksIn(z, p.key).map((u) => `<h3>${u.name}</h3><p>${esc(u.text)}</p>`).join("")}
    ${rule.menu.filter((a) => p.picks.includes(a.key)).map((a) => `<h3>${esc(nameOf(a))}</h3><p>${esc(a.text)} It costs ${esc(a.cost)}.</p>${use(a)}`).join("")}</details>`);
}

// One written line. The newest stays open till you write the next.
function entry(l, fresh) {
  const roll = l.kind === "roll", v = roll ? now(l) : null, g = roll ? `g-${R.groupOf(l.skill).key}` : "";
  const side = roll ? `<b class="die${fresh && spin && l.res.die ? " is-rolling" : ""}">${l.res.die ?? ""}</b>${v.steps ? marks(v.steps, v.steps, g) : marks(v.theirs, v.theirs, "gm")}` : "";
  const text = editing === l.id ? `<textarea id="edit" rows="3" aria-label="Your line">${esc(prose(l))}</textarea><div class="btns">${btn("Keep it", "keep", l.id, { c: "plain" })}${btn("Back to how it was", "unedit", l.id)}</div>`
    : `<p class="words${fresh && spin ? " is-writing" : ""}">${btn(l.own != null || !l.q ? esc(prose(l)) : `<em>${esc(l.q)}</em> ${esc(prose(l))}`, "edit", l.id, { label: `${prose(l)} Tap to change it.` })}</p>`;
  const hitOpen = roll && !v.ok && !l.took && (l.mode === "defend" || (fresh && v.theirs));
  return `<article class="entry${fresh ? " is-fresh" : ""}${l.struck ? " is-struck" : ""}" id="l-${l.id}"><div class="side">${side}</div><div class="said">${text}${fresh && roll ? facts(l, v) : fresh && l.facts ? `<p class="facts">${esc(l.facts)}</p>` : ""}${hitOpen ? hit(l, v) : ""}${fresh && editing !== l.id ? `${roll ? later(l, v) : ""}<div class="btns quiet">${btn("Add a few words", "edit", l.id)}${undo.length ? btn("Undo", "undo") : ""}</div>` : ""}</div></article>`;
}
function facts(l, v) {
  const s = R.SKILLS[l.skill].name, b = l.res.bonus + l.res.after * R.STEP;
  const sum = l.res.die == null ? `${s} at ${sign(b)} is already enough for ${l.res.target}, so you didn’t roll.` : `${s}. You rolled ${l.res.die}, and ${sign(b)} makes it ${v.total} against ${l.res.target}.`;
  const verdict = !v.ok ? (v.theirs ? `It doesn’t work, and the GM gets ${steps(v.theirs)}.` : "It doesn’t work, and that’s all.") : l.mode === "defend" ? `Nothing gets through.${v.steps ? ` You’ve got ${steps(v.steps)}.` : ""}` : `It works.${v.steps ? ` You’ve got ${steps(v.steps)}.` : ""} In a fight that’s ${R.damageOf(v, l.res.harder && v.ok ? 1 : 0) - l.res.spent} damage.`;
  const aura = l.res.aura ? `<p class="aura-line">${l.res.aura === "20" ? "A natural 20." : "That’s your number."} ${l.res.held ? "You’re already holding an Aura, so use it now or give it away." : "You’ve got an Aura."}</p>${spare() ? btn("Use it or give it", "drawer", "aura", { c: "plain" }) : ""}` : "";
  return `<p class="verdict">${verdict}</p>${aura}<p class="facts">${sum}${l.paid.length ? ` ${esc(l.paid.join(". "))}.` : ""}</p>`;
}
const hit = (l, v) => {
  const n = l.mode === "defend" ? R.costOf(v) : v.theirs;
  const b = `<div class="hits">${R.POOL_KEYS.map((k) => btn(`<b>${n} off ${P(k)}</b> <small>${R.POOLS[k].hits}</small>`, "hit", `${l.id}|${k}|${n}`, { c: `g-${R.POOLS[k].group}` })).join("")}</div>`;
  return l.mode === "defend" ? `<p class="ask">What was it?</p>${b}` : `<details class="maybe"><summary>The GM’s taking it off a pool</summary>${b}</details>`;
};
function later(l, v) {
  if (l.res.die == null || l.took) return "";
  const list = Object.entries(LATER).filter(([, x]) => R.unlocked(z, x.power, x.at) && x.show(l));
  const spend = v.ok ? z.powers.flatMap((p) => R.powerOf(p.key).menu.filter((a) => a.steps && p.picks.includes(a.key))) : [];
  return `${list.length ? `<div class="later">${list.map(([k, x]) => { const n = gainOf(x); return btn(`<b>${x.name}</b> <small>${x.cost} for ${steps(n)}, ${v.total + n * R.STEP >= l.res.target && !v.ok ? "and it works" : `takes you to ${v.total + n * R.STEP}`}</small>`, "later", `${l.id}|${k}`, { off: !x.can(l) }); }).join("")}</div>` : ""}${spend.length ? `<div class="later">${spend.map((a) => btn(`<b>${esc(nameOf(a))}</b> <small>${steps(a.steps)}. ${esc(a.text)}</small>`, "spend", `${l.id}|${a.key}`, { off: v.steps - l.res.spent < a.steps })).join("")}</div>` : ""}`;
}

// ------------------------------------------------------------ the dock
function dock() {
  const held = z.powers.map((p) => HOLDS[p.key]?.()).filter((h) => h?.n);
  return `<footer class="dock">${drawer ? `<div class="drawer">${drawer === "aura" ? auraBox() : poolBox(drawer)}</div>` : ""}
    <div class="pools">${R.POOL_KEYS.map((k) => { const n = z.play.pools[k], m = R.poolMax(z, k); return btn(`<span>${P(k)}</span><b>${n}</b>${marks(n, m)}`, "drawer", k, { c: `g-${R.POOLS[k].group}${n ? "" : " is-empty"}`, on: drawer === k, label: `${P(k)}, ${n} of ${m}` }); }).join("")}${btn(`<span>Aura</span><i class="hex${z.play.aura ? "" : " is-gone"}"></i>`, "drawer", "aura", { c: "aura", on: drawer === "aura", label: `Aura, ${z.play.aura ? "holding one" : "none"}` })}</div>
    ${held.map((h) => `<p class="held g-body"><b>${h.name} ${h.n}</b>${h.max ? marks(h.n, h.n) : ""}</p>`).join("")}
    <div class="go">${btn("Defend", "defend", "", { c: "plain" })}${btn("Do something else", "do", "|", { c: "plain" })}</div></footer>`;
}
function poolBox(k) {
  const p = R.POOLS[k], n = z.play.pools[k];
  return `<div class="bar"><h2>${p.name}, ${n} of ${R.poolMax(z, k)}</h2>${btn("Close", "drawer", k)}</div><p>It’s what you lose to ${p.hits}. At 0: ${low(p.zero)}</p><div class="btns">${btn("Lose 1", "nudge", `${k}|-1`, { c: "plain", off: !n })}${btn("Get 1 back", "nudge", `${k}|1`, { c: "plain", off: n >= R.poolMax(z, k) })}</div>`;
}
function auraBox() {
  const has = z.play.aura, no = !has || !z.play.pools.resolve;
  const uses = [...R.AURA_USES.filter((u) => u.key !== "limit" || z.powers.length), ...z.powers.flatMap((p) => [...R.powerOf(p.key).aura, ...R.powerOf(p.key).menu.filter((a) => a.aura && p.picks.includes(a.key))])];
  return `<div class="bar"><h2>${spare() ? "You’ve got one to use now" : has ? "You’re holding an Aura" : "No Aura right now"}</h2>${btn("Close", "drawer", "aura")}</div>${has && no ? "<p>Your Resolve’s at 0, so you can’t use it.</p>" : ""}
    ${has ? `<label for="fact">Say something true about the world or your past, and it is.</label><textarea id="fact" rows="2" placeholder="I’ve been here before, and the miller owes me"></textarea>${btn("Make it true", "fact", "", { c: "plain", off: no })}
    <div class="later">${uses.filter((u) => u.key !== "fact").map((u) => btn(`<b>${esc(u.name)}</b> <small>${esc(u.text)}</small>`, "aura", u.name, { off: no })).join("")}${btn("<b>Give it to a friend</b> <small>It’s free.</small>", "aura", "give")}</div>` : `<p>You get one at the start of a session, on a natural 20, or when the GM gives you one.</p>${btn("The GM gave me one", "gave", "", { c: "plain" })}`}`;
}

// ------------------------------------------------------------ writing a line
function sums() {
  const pool = R.poolFor(w.skill), ab = Object.keys(w.add).length;
  const from = R.POOL_KEYS.includes(w.pay) ? w.pay : pool;
  const base = w.push + (w.pay === "off" ? 0 : ab), cost = from === pool ? base : base * 2;
  const off = w.pay === "off" ? ab : 0;
  return { pool, ab, from, base, cost, off, short: cost > z.play.pools[from] };
}
const rollFor = (ch) => R.rollOf(z, { skill: w.skill, ch, push: w.push, off: sums().off, more: w.more + (w.bond ? 1 : 0), defend: w.mode === "defend" });
// Your own lines that share a word with what you've typed.
function fits(text) {
  const words = (s) => new Set((s.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((x) => !/^(with|that|what|from|when|them|they|into|anything|can’t|someone)$/.test(x)).map((x) => x.slice(0, 5)));
  const t = words(text);
  return R.SKILL_KEYS.filter((s) => [...words(`${z.perms[s].join(" ")} ${R.SKILLS[s].for}`)].some((x) => t.has(x)));
}
const skillsBox = () => {
  const fit = w.mode === "act" ? fits(w.text) : [];
  return R.GROUPS.map((g) => `<div class="trio g-${g.key}">${g.skills.map((s) => btn(`${w.mode === "defend" ? cap(DEFEND[s]) : R.SKILLS[s].name} <small>${w.mode === "defend" ? `${R.SKILLS[s].name} ` : ""}${sign(R.bonusOf(z, s))}</small>`, "skill", s, { on: w.skill === s, c: fit.includes(s) ? "is-fit" : "" })).join("")}</div>`).join("");
};
const stepper = (name, small, key, n, lo, hi) => `<div class="step"><div>${name} <small>${small}</small></div>${btn("−", key, "-1", { off: n <= lo, label: `${name}, less` })}<b>${key === "more" && n > 0 ? "+" : ""}${n}</b>${btn("+", key, "1", { off: n >= hi, label: `${name}, more` })}</div>`;

function write() {
  const def = w.mode === "defend", c = w.skill ? sums() : null;
  const gm = '<h2>What challenge does the GM say?</h2>';
  const draft = def ? `<div class="draft is-def"><input id="text" value="${esc(w.text)}" placeholder="Something" aria-label="What’s coming at you?" autocomplete="off"><p>comes at me, and I</p></div>`
    : `<div class="draft"><textarea id="text" rows="2" aria-label="What you’re doing" placeholder="I…">${esc(w.text)}</textarea></div>`;
  const under = def ? "" : w.perm && !bare(w.text) ? `<p class="blank">You’re using “${esc(w.perm)}”. Say what you do, or leave it.</p>` : `<p class="blank">${w.text ? "Tap it to say it your way." : "Say what you’re doing, or go straight to a skill."}</p>`;
  const with_ = w.skill && !w.pick ? `<div class="with">${btn(`With ${R.SKILLS[w.skill].name}, ${sign(R.bonusOf(z, w.skill))}${def ? `: ${DEFEND[w.skill]}` : ""}<span>Change</span>`, "pick", "", { c: `g-${R.groupOf(w.skill).key}` })}</div>` : "";
  let rest = "";
  if (c) {
    const can = R.canPush(z, w.skill), who = z.bonds.filter((b) => R.levelOf(b));
    const all = w.push + c.ab;
    const pays = [...R.POOL_KEYS.map((k) => [k, `${all * (k === c.pool ? 1 : 2)} ${P(k)}`]), ...(c.ab ? [["off", `−${3 * c.ab} on the roll${w.push ? `, ${w.push} ${P(c.pool)}` : ""}`]] : [])];
    rest = `${gm}<div class="chs">${Array.from({ length: R.MAX_CHALLENGE }, (_, i) => { const r = rollFor(i + 1); return btn(`${i + 1} <small>${r.sure ? "no roll" : `${r.need}+`}</small>`, "ch", i + 1, { on: w.ch === i + 1, label: `Challenge ${i + 1}, ${r.sure ? "no roll needed" : `needs ${r.need} or more`}` }); }).join("")}</div>
      <h2>Put more into it</h2>${can ? "" : "<p class=\"hint\">Your Stamina’s at 0, so you can’t push this.</p>"}
      ${stepper("Push it up", `1 ${P(c.pool)} for +3`, "push", w.push, 0, can ? 12 : 0)}
      <div class="trio">${R.UNIVERSAL.map((u) => btn(`${esc(nameOf(u))} <small>1 step</small>`, "add", u.key, { on: w.add[u.key], off: !can })).join("")}</div>
      ${R.UNIVERSAL.filter((u) => w.add[u.key]).map((u) => `<p class="hint">${esc(nameOf(u))}: ${esc(low(u.text))}</p>`).join("")}
      ${all ? `<div class="seg" role="group" aria-label="How you’re paying">${pays.map(([k, t]) => btn(t, "pay", k, { on: k === (w.pay || c.pool) })).join("")}</div>` : ""}
      ${who.length ? `<h2>Does it touch one of your people?</h2><div class="trio">${who.map((b) => btn(`${esc(b.who)} <small>${R.callsLeft(b) ? "+3" : "All used"}</small>`, "bond", b.id, { on: w.bond === b.id, off: !R.callsLeft(b) })).join("")}</div>${w.bond ? `<div class="seg" role="group" aria-label="How it touches them">${["for", "with", "against"].map((h) => btn(`${cap(h)} ${esc(z.bonds.find((b) => b.id === w.bond).who)}`, "how", h, { on: w.how === h })).join("")}</div>` : ""}` : ""}
      ${stepper("Steps from someone else", "A friend’s help, or a line used against you", "more", w.more, -5, 9)}`;
  }
  const r = w.skill && w.ch ? rollFor(w.ch) : null;
  const costs = c?.cost ? `${c.cost} ${P(c.from)}` : "";
  const why = !w.skill ? (def ? "Pick what you do about it." : "Pick a skill.") : !w.ch ? "Pick the challenge." : c.short ? `You haven’t got ${costs}. Pay another way.` : `${r.sure ? `${sign(r.bonus)} is already enough for ${r.target}.` : `${sign(r.bonus)} against ${r.target}. ${r.need > 20 ? "Even a 20 won’t get there." : `You need ${r.need} or more.`}`}${costs ? ` It costs ${costs}, hit or miss.` : ""}`;
  const no = !r || c.short;
  return `<section class="story is-writing-now"><div class="bar"><p>${esc(me.name)}</p>${btn("Never mind", "page")}</div>${draft}${under}${with_}</section>
    <section class="next is-build">${with_ ? "" : `<div id="skills">${skillsBox()}</div>`}${rest}</section>
    <footer class="dock"><p class="why" role="status">${why}</p>${r?.sure ? `<div class="go">${btn("Just do it", "sure", "", { c: "main", off: no })}</div>` : `<div class="go is-roll">${btn("Roll", "roll", "", { c: "main", off: no })}<input id="own" type="number" inputmode="numeric" min="1" max="20" placeholder="Your d20" aria-label="Or type what your own d20 came up"${no ? " disabled" : ""}></div>`}</footer>`;
}
const start = (o) => { w = { mode: "act", text: "", perm: "", skill: "", ch: lastCh, push: 0, add: {}, pay: "", bond: "", how: "for", more: 0, pick: false, ...o }; view = "write"; drawer = ""; editing = ""; };

function throwIt(die) {
  const c = sums(), r = rollFor(w.ch);
  if (c.short || !w.ch) return;
  keep();
  if (w.mode === "act") z.play.after = "";
  if (c.cost) R.pay(z, c.pool, c.base, c.from);
  const b = z.bonds.find((x) => x.id === w.bond);
  if (b) b.used += 1;
  const aura = die == null ? "" : R.auraDie(z, die), held = Boolean(z.play.aura);
  if (aura) z.play.aura = 1;
  const got = [w.push ? `Pushed ${steps(w.push)}` : "", ...R.UNIVERSAL.filter((u) => w.add[u.key]).map(nameOf)].filter(Boolean);
  const paid = got.length ? [`${got.join(" and ")} for ${[c.off ? `${3 * c.off} off the roll` : "", c.cost ? `${c.cost} ${P(c.from)}` : ""].filter(Boolean).join(" and ")}`] : [];
  lastCh = w.ch; spin = true; rolledAt = Date.now();
  add({ kind: "roll", mode: w.mode, text: w.text, perm: w.perm, skill: w.skill, bond: b ? { who: b.who, how: w.how } : null, paid, took: null, res: { die, bonus: r.bonus, target: r.target, after: 0, seen: 0, spent: 0, harder: Boolean(w.add.harder), aura, held } });
}

// ------------------------------------------------------------ rest, and reading it back
function restView() {
  return `<section class="story"><div class="bar"><h2>We rest</h2>${btn("Never mind", "page")}</div><p class="blank">Every pool gets half back. Answer one of its questions out loud and it fills right up. Write the answer down if you want it on the page.</p></section>
  <section class="next is-build">${R.POOL_KEYS.map((k) => { const a = rests[k], n = z.play.pools[k], m = R.poolMax(z, k); return `<div class="g-${R.POOLS[k].group} restq"><h2>${P(k)} <small>${n} to ${a ? m : Math.min(m, n + R.half(m))}, of ${m}</small></h2>${R.QUESTIONS[k].map((t, i) => btn(`${esc(t)}${z.play.asked[k] === i ? " <small>You answered this one last time</small>" : ""}`, "ask", `${k}|${i}`, { on: a?.q === i, off: z.play.asked[k] === i })).join("")}${a ? `<textarea data-rest="${k}" rows="2" aria-label="${esc(R.QUESTIONS[k][a.q])}" placeholder="What you said, if you want it kept">${esc(a.text)}</textarea>` : ""}</div>`; }).join("")}</section>
  <footer class="dock"><div class="go">${btn("Rest", "rested", "", { c: "main" })}</div></footer>`;
}
const scenes = () => lines.reduce((a, l) => { if (l.kind === "break") a.push([]); else if (!l.struck) a.at(-1).push(l); return a; }, [[]]).filter((s) => s.length);
const plainText = () => [`${me.name}. ${bare(z.concept)}.`, ...scenes().map((s) => s.map((l) => `${l.q && l.own == null ? `${l.q} ` : ""}${prose(l)}`).join(" "))].join("\n\n");
function read() {
  return `<section class="story is-read"><div class="bar"><p>The story so far</p>${btn("Back", "page")}</div><header><h1>${esc(me.name)}</h1><p class="concept">${esc(z.concept)}</p></header>
    ${scenes().map((s) => `<p class="para">${s.map((l) => (l.q ? `<em>${esc(l.q)}</em> ${esc(prose(l))}` : esc(prose(l)))).join(" ")}</p>`).join("")}</section>
    <footer class="dock"><div class="go">${btn(copied ? "Copied" : "Copy it", "copy", "", { c: "plain" })}${btn("Start a new session", "session", "", { c: "plain" })}</div></footer>`;
}

// ------------------------------------------------------------ doing it
const at = (id) => lines.find((l) => l.id === id);
const DO = {
  do(v) { const [s, t] = [v.slice(0, v.indexOf("|")), v.slice(v.indexOf("|") + 1)]; start({ skill: s, perm: t, text: /^I (can|know) /.test(t) ? bare(t.replace(/^I can /, "I ")) : "" }); },
  defend: () => start({ mode: "defend" }),
  with: (v) => start({ bond: v }),
  page() { view = "page"; w = null; rests = {}; copied = false; },
  skill(v) { if (w.skill && R.poolFor(v) !== R.poolFor(w.skill)) Object.assign(w, { push: 0, add: {}, pay: "" }); w.skill = v; w.pick = false; },
  pick() { w.pick = true; },
  ch(v) { w.ch = Number(v); },
  push(v) { w.push = Math.max(0, w.push + Number(v)); },
  more(v) { w.more += Number(v); },
  add(v) { if (w.add[v]) delete w.add[v]; else w.add[v] = true; if (!Object.keys(w.add).length && w.pay === "off") w.pay = ""; },
  pay(v) { w.pay = v; },
  bond(v) { w.bond = w.bond === v ? "" : v; },
  how(v) { w.how = v; },
  roll() { const own = document.getElementById("own")?.value; if (own && !(own >= 1 && own <= 20)) return; throwIt(own ? Math.trunc(own) : 1 + Math.floor(Math.random() * 20)); },
  sure: () => throwIt(null),
  hit(v) { const [id, k, n] = v.split("|"); keep(); at(id).took = R.hurt(z, k, Number(n)); },
  later(v) { const [id, k] = v.split("|"), x = LATER[k], l = at(id); if (!x.can(l)) return; keep(); const n = gainOf(x); x.run(l); l.res.after += n; l.paid.push(x.cost.includes(x.name) ? x.cost : `${x.name} for ${x.cost}`); if (x.say && !l.said.includes(x.say)) l.said.push(x.say); },
  spend(v) { const [id, k] = v.split("|"), a = z.powers.flatMap((p) => R.powerOf(p.key).menu).find((m) => m.key === k); keep(); at(id).res.spent += a.steps; at(id).paid.push(`${nameOf(a)}, ${steps(a.steps)}`); },
  chase(v) { keep(); const n = R.recover(z, "chase"); if (v === "want") note(`I took the bigger risk to ${low(bare(z.aspiration))}.`, `${n} Resolve back.`); else note(`I gave in. ${cap(bare(z.vice))}.`, `${n} Resolve back, and the GM adds a complication.`); },
  recover(v) { keep(); const n = R.recover(z, v); if (v === "breath") note("I caught my breath.", `${n} Stamina back. That’s your action.`); else note("I took stock.", `${n} Focus back. Ask the GM one question, and they’ve got to answer it truthfully. You act last next round.`); },
  use(v) { const [k, from, n] = v.split("|"), a = z.powers.flatMap((p) => R.powerOf(p.key).menu).find((m) => m.key === k); keep(); if (from === "fury") R.spendFury(z, Number(n)); else R.pay(z, from, Number(n)); note(`I used ${nameOf(a)}.`, `${a.text} That’s ${n} ${from === "fury" ? "Fury" : P(from)}${a.act ? " and your action" : ""}.`); },
  scene() { keep(); R.newScene(z); add({ kind: "break" }); },
  rest() { view = "rest"; drawer = ""; rests = {}; },
  ask(v) { const [k, i] = v.split("|"); if (rests[k]?.q === Number(i)) delete rests[k]; else rests[k] = { q: Number(i), text: rests[k]?.text ?? "" }; },
  rested() { keep(); const got = R.rest(z, Object.fromEntries(Object.entries(rests).map(([k, a]) => [k, a.q]))); const all = lost(got); note("We rested.", all ? `${all} back.` : "Your pools were already full."); for (const [k, a] of Object.entries(rests)) if (bare(a.text)) note(/[.?…]$/.test(a.text.trim()) ? a.text.trim() : `${a.text.trim()}.`, all ? `${all} back.` : "", { q: R.QUESTIONS[k][a.q] }); rests = {}; },
  drawer(v) { drawer = drawer === v ? "" : v; },
  nudge(v) { const [k, n] = v.split("|"); keep(); z.play.pools[k] = R.clamp(z.play.pools[k] + Number(n), 0, R.poolMax(z, k)); },
  gave() { keep(); z.play.aura = 1; drawer = ""; },
  fact() { const t = document.getElementById("fact").value.trim(); if (!t) return document.getElementById("fact").focus(); keep(); spendAura(); note(/[.?…]$/.test(t) ? cap(t) : `${cap(t)}.`, "That’s true now. It cost your Aura."); },
  aura(v) {
    keep();
    spendAura();
    if (v === "give") note("I gave my Aura to a friend.");
    else if (v === "Surge") note("I acted again.", "You’ve got an extra action this round.");
    else if (v === "Rewind") { const from = lines.findLastIndex((l) => l.kind === "break") + 1; R.rewind(z); for (const l of lines.slice(from)) l.struck = true; note("I went back to where the scene started.", "Every pool’s back where it was, and you all remember what happened. What’s crossed out stays out of the story."); }
    else { if (v === "Last stand") z.play.fury = R.poolMax(z, "stamina"); note(v === "Break the limit" ? "I pushed my power past its limit." : `I used ${v}.`, v === "Last stand" ? "Your Fury’s full." : R.AURA_USES.find((u) => u.name === v)?.text ?? ""); }
  },
  edit(v) { editing = v; drawer = ""; },
  keep(v) { const t = document.getElementById("edit").value.replace(/\s+/g, " ").trim(); if (t && t !== prose(at(v))) { keep(); at(v).own = t; } editing = ""; },
  unedit(v) { if (at(v).own != null) keep(); delete at(v).own; editing = ""; },
  undo() { const was = undo.pop(); if (was) ({ z, lines } = was); editing = ""; },
  read() { view = "read"; copied = false; },
  copy() { copied = true; navigator.clipboard?.writeText(plainText()).catch(() => {}); },
  session() { keep(); R.newScene(z); R.newSession(z); if (lines.length) add({ kind: "break" }); view = "page"; },
};

function draw() {
  const was = document.activeElement, key = was?.dataset?.a ? [was.dataset.a, was.dataset.v] : null;
  app.className = `is-${view}`;
  app.innerHTML = { page, write, rest: restView, read }[view]();
  if (key) [...app.querySelectorAll(`[data-a="${key[0]}"]`)].find((b) => b.dataset.v === key[1] && !b.disabled)?.focus({ preventScroll: true });
}
app.addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]");
  if (!b || b.disabled || Date.now() - rolledAt < 400) return; // a double tap on Roll mustn't press what's under it
  const before = view, count = lines.length, open = [...app.querySelectorAll("details")].map((d) => d.open);
  spin = false;
  DO[b.dataset.a](b.dataset.v);
  draw();
  if (view === before && view === "page" && lines.length === count) app.querySelectorAll("details").forEach((d, i) => { if (open.length === app.querySelectorAll("details").length) d.open = open[i]; });
  const fresh = app.querySelector(".is-fresh");
  if (lines.length > count && fresh) fresh.scrollIntoView({ block: "start" });
  else if (view !== before) window.scrollTo(0, 0);
  if (editing && b.dataset.a === "edit") { const t = document.getElementById("edit"); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
  if (b.dataset.a === "do" && !w.skill) document.getElementById("text").focus();
});
app.addEventListener("input", (e) => {
  if (e.target.id === "text") { w.text = e.target.value; const s = document.getElementById("skills"); if (s) s.innerHTML = skillsBox(); }
  if (e.target.dataset.rest) rests[e.target.dataset.rest].text = e.target.value;
  if (e.target.id === "own") app.querySelector('[data-a="roll"]').textContent = e.target.value ? `Use my ${e.target.value}` : "Roll";
});
draw();
