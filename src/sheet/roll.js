// Doing something, and something coming at you. It starts as a line of theirs
// (or words they type), takes the challenge, whatever they put on it and the
// d20 (or their own die), and it finishes as a line in their story (words.js).
// A roll's costs are paid the moment it's thrown, since a miss still costs
// them.
import * as R from "./rules.js";
import { STOP, bare, doing, lineFor } from "./words.js";
import { plugOf, plugsIn } from "./plugs.js";
import { burnt } from "./blows.js";
import { hurtMore } from "./own.js";
import { armoursOn, gearNamed, gearOf, goneFor, shieldAt, stopsOn } from "./gear.js";
import { WEAPONS, kindOf, usingFor, weaponOf } from "./weapons.js";

export const D20 = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2.5 43 13.2v21.6L24 45.5 5 34.8V13.2z"/><path d="M24 11.5 35.5 31h-23z" fill="none"/><path d="M24 2.5v9M43 13.2 35.5 31M5 13.2 12.5 31M24 45.5 12.5 31h23zM5 34.8 12.5 31M43 34.8 35.5 31M24 11.5 5 13.2M24 11.5l19 1.7" fill="none" stroke-width="1"/></svg>';
const THREAT = { stamina: "A blade, a fall, the cold", focus: "A lie, a trick, a puzzle", resolve: "Fear, a curse, shame" };
const OWN_DIE = "zi-own-die";

export function makeRoll(X) {
  const { d, tipOf, act, btn, step, named, plural, esc, cap } = X;
  const blank = (o = {}) => ({ skill: "", line: "", words: "", mode: "act", threat: "stamina", ch: 0, fights: true, foe: "", push: 0, fury: 0, add: {}, opt: {}, from: "", more: 0, open: false, bond: "", pick: false, res: null, tele: null, ...o });
  let r = blank();
  let of = null;
  let ownDie = false;
  try {
    ownDie = localStorage.getItem(OWN_DIE) === "on";
  } catch {}
  const own = () => {
    const id = d.id();
    if (of !== id) { of = id; r = blank(); }
    return r;
  };

  // What's been added to this roll, and what each pool pays for it. Steps
  // bought with the skill's pool can come from another at double.
  function costs(z) {
    const pool = R.poolFor(r.skill);
    const n = { off: 0, fury: r.fury, stamina: 0, focus: 0, resolve: 0, base: r.push };
    let power = false;
    for (const x of adds(z)) {
      const how = r.add[x.key];
      if (!how) continue;
      if (x.power) power = true;
      if (how === "off") n.off += x.n;
      else if (how === "pool") n.base += x.n;
      else n[how] += x.n;
    }
    for (const o of picked(z)) {
      power = true;
      for (const [k, x] of Object.entries(o.way.cost ?? {})) n[k] += x;
    }
    const from = r.from || pool;
    n[from] += from === pool ? n.base : n.base * 2;
    const short = R.POOL_KEYS.find((k) => n[k] > z.play.pools[k]) ?? (n.fury > z.play.fury ? "fury" : "");
    return { n, pool, from, power, short };
  }
  const adds = (z) => [
    ...(R.poolFor(r.skill) === "stamina" ? plugsIn(z).flatMap(([p, plug]) => R.powerOf(p.key).menu.filter((x) => (r.mode === "defend" ? plug.onStop : plug.onRoll)?.includes(x.key) && p.picks.includes(x.key)).map((x) => ({ ...x, n: x.pay.either, ways: ["fury", "stamina"], power: true }))) : []),
  ];
  // What their other powers can put on it (blows.js, before), and the ones that
  // are on. r.opt has the way they picked, or "" for one they've switched off.
  const opts = (z) => (r.skill ? plugsIn(z).flatMap(([p, plug]) => (plug.before?.(z, r) ?? []).map((o) => ({ ...o, id: `${p.key}-${o.key}` }))) : []);
  const wayOf = (o) => o.ways.find((w) => w.v === (r.opt[o.id] ?? (o.auto ? o.ways[0]?.v : ""))) ?? null;
  const picked = (z) => opts(z).map((o) => ({ ...o, way: wayOf(o) })).filter((o) => o.way);
  // Steps that go on once it's landed.
  const gift = (z) => picked(z).reduce((n, o) => n + (o.way.gift ?? 0), 0);
  const more = () => r.more + (r.open ? 1 : 0) + (r.bond ? 1 : 0);
  const count = (z) => { const c = costs(z); return { ...c, roll: R.rollOf(z, { skill: r.skill, ch: r.ch, fights: r.fights, push: r.push + r.fury * R.furyStep(z), off: c.n.off, more: more(), power: c.power, defend: r.mode === "defend" }) }; };
  // The same roll with something changed, to say what a tap would do.
  function given(z, o) {
    const was = r;
    r = { ...r, ...o, add: { ...r.add, ...(o.add ?? {}) } };
    const c = count(z);
    r = was;
    return c.roll;
  }
  const timesLeft = (n) => `${n === 1 ? "Once" : `${n} times`} left this session`;
  const an = (n) => ([8, 11, 18].includes(n) ? `an ${n}` : `a ${n}`);
  const needs = (roll) => Math.max(1, roll.need);
  // Who's ahead, which is all anyone has to work out at the table.
  const stand = (roll) => (roll.gap > 0 ? `${roll.gap} up` : roll.gap ? `${-roll.gap} down` : "level");
  const does = (roll, again = false) => (!r.ch ? "" : roll.fights ? (roll.gap > 0 ? `Then you roll d20 + ${roll.gap * R.STEP}` : roll.gap ? `Then they roll d20 + ${-roll.gap * R.STEP}` : "Then it’s your d20 against theirs") : roll.sure ? `${again ? "One more and" : "Then"} you don’t roll` : roll.far ? `${again ? "One more’s still" : "Still"} past a 20` : `${again ? "One more makes" : "Makes"} it ${needs(roll)}+`);
  const spendSay = (n) => [n.fury ? `${n.fury} Fury` : "", ...R.POOL_KEYS.map((k) => (n[k] ? `${n[k]} ${R.POOLS[k].name}` : ""))].filter(Boolean).join(" and ");
  const fits = (z, s) => R.levelNow(z, s, { defend: r.mode === "defend" });
  const best = (z, pool) => R.GROUPS.find((g) => g.pool === pool).skills.reduce((a, b) => (fits(z, b) > fits(z, a) ? b : a));
  const sign = (n) => (n < 0 ? `−${-n}` : `+${n}`);

  // ------------------------------------------------------------ before it's thrown

  const tag = (z, s) => `<small class="sh-tag is-${R.groupOf(s).key}">${R.SKILLS[s].name} <b>${fits(z, s)}</b></small>`;
  const linesOf = (z, s) => [...z.perms[s], ...R.traitsOn(z, s).map((t) => t.t)];
  // Every line of theirs, and every skill for when none of them fits. With
  // more than a screen of lines it's the skill first, and then what's under it.
  const lineRow = (z, s, t) => `<li><button type="button" ${act("r-line", { s, t })} aria-pressed="${r.line === t && r.skill === s}"><span>${esc(t)}</span>${tag(z, s)}</button></li>`;
  function picker(z) {
    const nine = X.grid(z, r.skill, "r-skill", (s) => fits(z, s));
    const all = X.few(z) ? R.SKILL_KEYS.flatMap((s) => linesOf(z, s).map((t) => lineRow(z, s, t))) : [];
    return `${nine}${all.length ? `<p class="sh-ask">Or something you can do</p><ul class="sh-can">${all.join("")}</ul>` : ""}`;
  }
  // What they've picked, on one row, with everything else behind Change.
  function using(z, more) {
    const under = r.mode === "act" && !X.few(z) && !r.line ? linesOf(z, r.skill) : [];
    const what = r.line ? cap(bare(r.line)) : "";
    return `<button type="button" class="sh-chosen is-${R.groupOf(r.skill).key}" ${act("r-pick")} aria-expanded="${r.pick}" aria-label="${R.SKILLS[r.skill].name} ${fits(z, r.skill)}${what ? `, ${esc(what)}` : ""}. Change it"><b>${fits(z, r.skill)}</b><span>${R.SKILLS[r.skill].name}${what ? `<small>${esc(what)}</small>` : ""}</span><i>${r.pick ? "Close" : "Change"}</i></button>${r.pick ? more : under.length ? `<details class="sh-more is-lines" data-open="r-lines"${d.isOpen("r-lines") ? " open" : ""}><summary>With something you can do<small>${under.length} under ${R.SKILLS[r.skill].name}</small></summary><ul class="sh-can">${under.map((t) => lineRow(z, r.skill, t)).join("")}</ul></details>` : ""}`;
  }
  const stopRow = (z, s) => `<li><button type="button" ${act("r-skill", { s })} aria-pressed="${r.skill === s}"><span><b>${cap(STOP[s])}</b>${linesOf(z, s).length ? ` ${linesOf(z, s).slice(0, 2).map((t) => `${esc(cap(bare(t)))}.`).join(" ")}${linesOf(z, s).length > 2 ? ` And ${linesOf(z, s).length - 2} more.` : ""}` : ""}</span>${tag(z, s)}</button></li>`;

  function actTop(z) {
    const say = r.line ? (/^I /.test(doing(r.line, r.skill)) && !/^I use /.test(doing(r.line, r.skill)) ? doing(r.line, r.skill).replace(/, and I do$/, "") : bare(r.line)) : r.skill ? `I use ${R.SKILLS[r.skill].name}` : "";
    return `<section class="sh-turn"><h2 class="sh-ask">What do you do?</h2>${sayBox(say, "I slip the key off his belt")}
      ${r.skill ? using(z, picker(z)) : `<h3 class="sh-ask">Which skill?</h3>${picker(z)}`}</section>`;
  }
  // Their own words for it. What it'd say without any is already in it, and
  // with nothing picked yet it's an example.
  const sayBox = (say, eg) => `<textarea class="sh-say${say ? " is-said" : ""}" data-in="r-words" rows="2" maxlength="160" enterkeyhint="done" aria-label="Say it in your own words, if you like${say ? `. Without any it’s: ${esc(say)}` : ""}" placeholder="${esc(say || eg)}">${esc(r.words)}</textarea>`;
  function defendTop(z) {
    const mine = R.GROUPS.find((g) => g.pool === r.threat).skills;
    const rest = R.SKILL_KEYS.filter((s) => !mine.includes(s));
    const ways = `<ul class="sh-can is-stop">${mine.map((s) => stopRow(z, s)).join("")}</ul><details class="sh-more" data-open="r-ways"${d.isOpen("r-ways") ? " open" : ""}><summary>Another way</summary><ul class="sh-can is-stop">${rest.map((s) => stopRow(z, s)).join("")}</ul></details>`;
    return `<section class="sh-turn"><h2 class="sh-say">${r.tele ? `${esc(bare(r.tele.who) || "Something")}: ${esc(r.tele.what)}` : "Something’s coming at me"}</h2>
      <h3 class="sh-ask">What is it? ${tipOf("hit", "hit-t")}</h3><div class="sh-threat" role="group" aria-label="What’s coming at you">${R.POOL_KEYS.map((k) => `<button type="button" class="is-${R.POOLS[k].group}" ${act("r-threat", { k })} aria-pressed="${r.threat === k}">${THREAT[k]}<small>${R.POOLS[k].name}</small></button>`).join("")}</div></section>
      <section class="sh-turn"><h3 class="sh-ask">How do you stop it?</h3>${sayBox(`I ${STOP[r.skill]}`, "")}${using(z, ways)}</section>`;
  }
  // Everything they've put on it, as the end of the sentence, down where the
  // roll is.
  function tail(z, roll) {
    const bond = z.bonds.find((b) => b.id === r.bond);
    const spend = spendSay(costs(z).n);
    const on = adds(z).filter((x) => r.add[x.key]).map((x) => `with ${z.names[x.key] || x.name}`);
    for (const o of picked(z)) if (!o.auto) on.push(o.ways.length > 1 ? `${o.name.charAt(0).toLowerCase()}${o.name.slice(1)} (${o.way.label})` : `${o.name.charAt(0).toLowerCase()}${o.name.slice(1)}`);
    const named = bond && bond.who.toLowerCase().split(/\s+/).some((w) => w.length > 2 && r.words.toLowerCase().includes(w));
    const say = [bond && !named ? `because of ${bond.who}` : "", ...on, r.open ? "while they’re wide open" : ""].filter(Boolean);
    return [say.length ? `${esc(cap(say.join(", ")))}.` : "", spend ? `It costs ${spend}${roll.sure ? "" : ", hit or miss"}.` : ""].filter(Boolean).join(" ");
  }
  function ladder(ch, z) {
    if (!r.skill) return "";
    const foes = d.live.foes(ch);
    const aloud = (g) => (g.fights ? `you’re ${stand(g)}` : g.sure ? "no roll needed" : g.far ? "past what a 20 gets you" : `you need ${needs(g)} or more`);
    // A telegraph's always somebody doing something, so there's nothing to ask.
    const kind = r.tele ? "" : `<h3 class="sh-ask">${r.mode === "defend" ? "What’s behind it?" : "What are you up against?"} ${tipOf("fights")}</h3><div class="sh-seg is-kind" role="group" aria-label="Can it fight back?"><button type="button" ${act("r-fights", { v: 1 })} aria-pressed="${r.fights}">A person, a beast<small>It rolls too</small></button><button type="button" ${act("r-fights", { v: "" })} aria-pressed="${!r.fights}">${r.mode === "defend" ? "A fall, the cold" : "A lock, a cliff"}<small>It can’t fight back</small></button></div>`;
    return `<section class="sh-turn sh-against">${kind}<h3 class="sh-ask" tabindex="-1">How hard is it? ${tipOf("challenge")}</h3>
      <div class="sh-chs" role="group" aria-label="Challenge">${Array.from({ length: R.MAX_CHALLENGE }, (_, i) => { const g = given(z, { ch: i + 1 }); return `<button type="button" ${act("r-ch", { n: i + 1 })} aria-pressed="${r.ch === i + 1}" aria-label="Challenge ${i + 1}, ${aloud(g)}"${g.far ? ' class="is-far"' : ""}><b>${i + 1}</b>${g.fights ? "" : `<small>${g.sure ? "no roll" : `${needs(g)}+`}</small>`}</button>`; }).join("")}</div>
      ${foes.length ? `<div class="sh-row sh-foepick" role="group" aria-label="Against">${foes.map((f) => btn(`${esc(f.name)} <small>${f.c}</small>`, "r-ch", { n: f.c, foe: 1 })).join("")}</div>` : ""}</section>`;
  }
  // Everything they can put on it, in the order it comes up most: pushing it,
  // someone they care about, their powers, and help. Whatever they haven't got
  // isn't there, and a long list of powers is folded away.
  function extras(z) {
    if (!r.skill) return "";
    const { n, pool, from } = costs(z);
    const { roll } = count(z);
    const can = R.canPush(z, r.skill);
    const calls = z.bonds.filter((b) => R.callsLeft(b) > 0);
    const bond = calls.find((b) => b.id === r.bond);
    const way = { fury: (x) => `${x.n} Fury`, stamina: (x) => `${x.n} Stamina` };
    const row = (x) => `<div class="sh-abil"><p><b>${named(z, x)}</b> ${esc(x.text)}</p><div class="sh-seg" role="group" aria-label="${esc(x.name)}">${x.ways.map((w) => `<button type="button" ${act("r-add", { k: x.key, w })} aria-pressed="${r.add[x.key] === w}"${(w !== "fury" && !can) || (w === "fury" && r.add[x.key] !== w && n.fury + x.n > z.play.fury) ? " disabled" : ""}>${way[w](x)}</button>`).join("")}</div></div>`;
    const mine = [...adds(z).map(row), ...opts(z).map((o) => optRow(z, o))];
    const powered = adds(z).some((x) => r.add[x.key]) || picked(z).length > 0;
    const help = (r.open ? 1 : 0) + r.more;
    const WHY = { Help: "from bonds and help", "Against you": "against you", "Pushed up": "pushed up", "Paying with the roll": "for paying with the roll" };
    const sum = roll.parts.slice(1).map(([a, x]) => `, ${sign(x)} ${WHY[a] ?? `because ${esc(/^Your/.test(a) ? a.replace("Your", "your") : a)}`}`).join("");
    return `<section class="sh-turn sh-extras"><h3 class="sh-ask">Add to it, if you like</h3>
      <div class="sh-line"><div><span>Push it ${tipOf("push")}<small>${can ? `1 ${R.POOLS[pool].name} each. ${r.ch ? does(given(z, { push: r.push + 1 }), r.push > 0) : "Each one’s 1 more"}` : "Your Stamina’s on 0, so you can’t push this"}</small></span></div>${step(r.push, "r-push", {}, { hi: can ? 20 : 0, name: "Steps pushed" })}</div>
      ${pool === "stamina" ? plugsIn(z).map(([, plug]) => plug.push?.(z)).filter((q) => q && (q.have || r.fury)).map((q) => `<div class="sh-line"><div><span>Spend ${q.name}<small>${r.fury >= q.have - n.fury + r.fury ? "That’s all of it" : r.ch ? does(given(z, { fury: r.fury + 1 }), r.fury > 0) : `Each one’s ${q.worth} more`}. You’ve got ${q.have}</small></span></div>${step(r.fury, "r-rage", {}, { hi: q.have - n.fury + r.fury, name: `${q.name} spent` })}</div>`).join("") : ""}
      ${calls.length ? `<div class="sh-abil"><p><b>It’s because of someone</b> ${tipOf("level", "level-r")} <small>${bond ? `${esc(bare(bond.yours.at(-1) ?? bond.theirs.at(-1) ?? ""))}. ${timesLeft(R.callsLeft(bond))}` : r.ch ? does(given(z, { bond: calls[0].id })) : "1 more, when it involves them"}</small></p><div class="sh-chips" role="group" aria-label="Because of someone">${calls.map((b) => `<button type="button" ${act("r-bond", { id: b.id })} aria-pressed="${r.bond === b.id}">${esc(b.who)}</button>`).join("")}</div></div>` : ""}
      ${mine.length > 2 ? `<details class="sh-more" data-open="r-mine"${d.isOpen("r-mine") || powered ? " open" : ""}><summary>With your powers<small>${mine.length} you can use here</small></summary>${mine.join("")}</details>` : mine.join("")}
      <details class="sh-more" data-open="r-extra"${d.isOpen("r-extra") || help || r.open ? " open" : ""}><summary>Help, or something in your way<small>${help ? sign(help) : ""}</small></summary>
      <div class="sh-chips"><button type="button" ${act("r-open")} aria-pressed="${r.open}">A friend opened them up<small>1 more</small></button></div>
      <div class="sh-line"><div><span>Anything else ${tipOf("help")}<small>Steps from a friend helping, or against you</small></span></div>${step(r.more, "r-more", {}, { lo: -9, hi: 20, name: "Steps from anywhere else" })}</div></details>
      ${n.base ? `<details class="sh-more" data-open="r-pay"${d.isOpen("r-pay") || from !== pool ? " open" : ""}><summary>Pay from another pool<small>It’s double</small></summary><div class="sh-seg" role="group" aria-label="Which pool pays">${R.POOL_KEYS.map((k) => `<button type="button" ${act("r-from", { k })} aria-pressed="${from === k}">${n.base * (k === pool ? 1 : 2)} ${R.POOLS[k].name}</button>`).join("")}</div><p class="sh-hint">${tipOf("will")}</p></details>` : ""}
      ${sum ? `<p class="sh-hint">${roll.parts[0][0]} ${roll.parts[0][1]}${sum}. That’s ${roll.level}.</p>` : ""}</section>`;
  }

  // One of those, with every way there is of doing it.
  function optRow(z, o) {
    const now = wayOf(o);
    const { n } = costs(z);
    const short = (w) => w !== now && Object.entries(w.cost ?? {}).some(([k, x]) => n[k] - (now?.cost?.[k] ?? 0) + x > z.play.pools[k]);
    const say = [o.say, now?.gift ? `${plural(now.gift, "step")} go${now.gift === 1 ? "es" : ""} on once it’s landed.` : ""].filter(Boolean).join(" ");
    return `<div class="sh-abil"><p><b>${esc(o.name)}</b> ${esc(say)}</p>${o.ways.length ? `<div class="sh-chips" role="group" aria-label="${esc(o.name)}">${o.ways.map((w) => `<button type="button" ${act("r-opt", { k: o.id, v: w.v })} aria-pressed="${w === now}"${short(w) ? " disabled" : ""}>${esc(w.label)}</button>`).join("")}</div>` : ""}</div>`;
  }

  function view(ch, z) {
    own();
    if (r.res) return result(z);
    const bond = z.bonds.find((b) => b.id === r.bond);
    if (r.bond && (!bond || !R.callsLeft(bond))) r.bond = "";
    if (r.mode === "defend" && !r.skill) r.skill = best(z, r.threat);
    return `${r.tele ? "" : d.live.pointer(ch, z, { small: true })}<div class="sh-doing${r.mode === "defend" ? " is-defend" : ""}">${r.mode === "defend" ? defendTop(z) : actTop(z)}${ladder(ch, z)}${extras(z)}</div>`;
  }

  // The two sides of it: what each one's on, and what each one rolls. Whoever's
  // ahead has the difference on their die, 3 for each level.
  function matchup(roll) {
    const up = roll.gap * R.STEP;
    const how = roll.level === roll.parts[0][1] ? "" : ` <i>(${roll.parts[0][1]}${roll.parts.slice(1).reduce((n, [, x]) => n + x, 0) < 0 ? " − " : " + "}${Math.abs(roll.level - roll.parts[0][1])})</i>`;
    const die = (n) => `d20${n > 0 ? `<em> + ${n}</em>` : ""}`;
    const said = roll.fights ? `${roll.level} against ${roll.ch}: you roll d20${up > 0 ? ` + ${up}` : ""}, they roll d20${up < 0 ? ` + ${-up}` : ""}.` : `${roll.level} against ${roll.ch}: roll ${needs(roll)} or more.`;
    return `<div class="sh-vs"><p class="sr-only">${said}</p><div aria-hidden="true"${roll.fights && up > 0 ? ' class="is-up"' : ""}><small>You’re on ${roll.level}${how}</small><b>${roll.fights ? die(up) : "d20"}</b></div><div aria-hidden="true"${roll.fights && up < 0 ? ' class="is-up"' : ""}><small>${roll.fights ? `They’re on ${roll.ch}` : `It’s a ${roll.ch}, so you need`}</small><b>${roll.fights ? die(-up) : roll.far ? "Over 20" : `${needs(roll)} or more`}</b></div></div>`;
  }

  // The bar at the bottom while they're doing it: what they need, what it
  // costs, and the throw.
  function dock(z) {
    own();
    if (r.res) return resultDock(z);
    if (!r.skill || !r.ch) return `<div class="sh-go">${r.skill ? btn("Pick how hard it is", "r-to-ch", {}, "primary is-wide") : `<p>${X.few(z) ? "Pick a line, or a skill." : "Pick a skill to use."}</p>`}</div>`;
    const { short, roll } = count(z);
    const say = short ? `You haven’t got the ${short === "fury" ? "Fury" : R.POOLS[short].name} for that. Take something off, or pay another way.`
      : roll.sure ? "You’re good enough that you don’t roll."
      : roll.far ? `${roll.fights ? "It’s too far ahead for a 20 to do it." : "Even a 20 won’t get there."} Add to it, or try something else.` : "";
    const later = gift(z);
    const more = [tail(z, roll), roll.sure ? "It’s a plain success, so no steps to spare." : later ? `Then ${plural(later, "more step")} go${later === 1 ? "es" : ""} on.` : ""].filter(Boolean).join(" ");
    const other = btn("Use my own dice", "r-die", {}, "is-coming");
    const plus = (n) => (n > 0 ? ` + ${n * R.STEP}` : "");
    const go = roll.sure ? btn("I just do it", "r-sure", {}, "primary is-wide", Boolean(short))
      : ownDie ? `<form class="sh-own" data-form="r-real"><label><span>Your d20${roll.fights ? plus(roll.gap) : ""}</span><input name="n" type="number" inputmode="numeric" min="1" max="20" aria-label="What your d20 came up. Leave it empty and the app rolls it" placeholder="?"${short ? " disabled" : ""}></label>${roll.fights ? `<label><span>Their d20${plus(-roll.gap)}</span><input name="foe" type="number" inputmode="numeric" min="1" max="20" aria-label="What their d20 came up. Leave it empty and the app rolls it" placeholder="?"${short ? " disabled" : ""}></label>` : ""}${picked(z).some((o) => o.id === "packmate-pair") ? `<label><span>Your beast’s</span><input name="two" type="number" inputmode="numeric" min="1" max="20" aria-label="What the other d20 came up. Leave it empty and the app rolls it" placeholder="?"${short ? " disabled" : ""}></label>` : ""}<button class="button primary"${short ? " disabled" : ""}>That’s it</button></form><button type="button" class="sh-link" ${act("r-die")}>Roll them in the app</button>`
        : `<div class="sh-both is-roll">${btn(roll.fights ? "Roll both d20s" : "Roll the d20", "r-go", {}, "primary", Boolean(short))}${other}</div>`;
    return `<div class="sh-go">${roll.sure ? "" : matchup(roll)}${say ? `<p${short ? ' class="is-short"' : ""}><b>${say}</b></p>` : ""}${more && !short ? `<p class="sh-with">${more}</p>` : ""}${go}</div>`;
  }

  // ------------------------------------------------------------ how it landed

  // The roll as it stands now, with every step bought after the die landed.
  const facesOff = () => (r.res.die == null ? "" : `, rolled ${r.res.die}${r.res.summons ? ` and ${plural(r.res.summons, "summon")}` : ""}${r.res.foe == null ? "" : ` to ${r.res.foe}`}`);
  const gapNow = (extra = 0) => r.res.gap + r.res.after + extra;
  // Two dice that land in step both work, whatever they needed (blows.js).
  const inStep = (v) => (r.res.step && !v.ok ? { ...v, ok: true, over: 0, steps: 0, theirs: 0, plain: true } : v);
  const now = (extra = 0) => inStep(R.resultOf({ die: r.res.die == null ? null : Math.min(20, r.res.die + r.res.summons), foe: r.res.foe, gap: gapNow(extra) }));
  const lineNow = () => lineFor({ mode: r.mode, skill: r.skill, line: r.line, words: r.words, who: r.tele?.who ?? "", v: now() });
  // What they'd have if they spent that, in a few words.
  function ends(gain) {
    const was = now().ok;
    const v = now(gain);
    if (v.ok) return r.mode === "defend" ? "nothing gets through" : was ? `you’re ${plural(v.steps, "step")} over` : `it works${v.steps ? `, ${plural(v.steps, "step")} over` : ""}`;
    if (r.mode === "defend") return `it costs you ${R.costOf(v)}`;
    return v.theirs ? `it’s still ${plural(v.theirs, "step")} short` : "it still just misses";
  }

  function result(z) {
    const x = r.res;
    const v = now();
    const left = Math.max(0, v.steps - x.spent);
    const defend = r.mode === "defend";
    const nat = x.die === 20 && !x.summons;
    const mine = z.story.find((s) => s.id === x.sid);
    const cost = costNow(z, v);
    const gap = gapNow();
    const mineIs = x.die == null ? 0 : Math.min(20, x.die + x.summons);
    const add = Math.abs(gap) * R.STEP;
    const sum = x.die == null ? `${R.SKILLS[r.skill].name} ${x.level} is enough for a ${x.ch}.`
      : x.foe == null ? `You rolled ${mineIs} and needed ${Math.max(1, -gap * R.STEP)}.`
      : gap > 0 ? `You rolled ${mineIs} and +${add} makes ${v.total}. They rolled ${x.foe}.` : gap ? `You rolled ${mineIs}. They rolled ${x.foe} and +${add} makes ${v.target}.` : `You rolled ${mineIs} and they rolled ${x.foe}.`;
    // Both dice, side by side, with what's on each and what it comes to.
    const raw = x.die == null ? null : R.resultOf({ die: mineIs, foe: x.foe, gap });
    const won = raw && raw.ok;
    const side = (who, face, plus, total, on, cls = "") => `<div class="sh-half${on ? " is-on" : ""}"><small>${who}</small><p>${face == null ? "" : `<span class="sh-d20${cls}${x.spin ? " is-rolling" : ""}">${D20}<span>${face}</span></span>`}${plus ? `<em>+ ${plus}</em>` : ""}</p><b>${total}</b></div>`;
    const board = x.die == null ? "" : `<p class="sr-only">${sum}</p><div class="sh-score${x.foe == null ? " is-flat" : ""}" aria-hidden="true">${side("You", mineIs, x.foe == null || gap <= 0 ? 0 : add, x.foe == null ? mineIs : raw.total, won, nat ? " is-nat" : "")}${x.foe == null ? side("You needed", null, 0, Math.max(1, -gap * R.STEP), !won) : side("Them", x.foe, gap < 0 ? add : 0, raw.target, !won, " is-foe")}</div>`;
    const by = raw ? Math.abs(raw.over) : 0;
    const steps = (n) => (n ? `, and that’s ${plural(n, "step")}` : "");
    const verdict = x.die == null ? sum
      : v.ok && !raw.ok ? "Your dice landed in step, so it works."
      : x.foe == null ? (!v.ok ? `You’re ${by} short${steps(v.theirs)}.` : by ? `You got it by ${by}${steps(v.steps)}.` : "Right on it, and that’s enough.")
      : !v.ok ? `They win by ${by}${steps(v.theirs)}.` : by ? `You win by ${by}${steps(v.steps)}.` : "It’s a tie, and you win those.";
    const hits = v.ok && !defend && x.fights && harm() ? `In a fight that’s <span class="sh-dmg">${harm()}</span> damage. ${tipOf("damage", "damage-r")}` : "";
    const says = defend
      ? v.ok ? `Nothing gets through.${(v.steps || x.adds.length) && x.fights ? ` You do ${harm()} damage back.` : ""}${left ? ` You’ve got ${plural(left, "step")} to use on them.` : ""}` : x.taken ? `It cost you ${esc(x.lost || "nothing")}.` : `That’s ${cost} off your ${R.POOLS[r.threat].name}${v.theirs || cost > R.costOf(v) ? `: ${[`1 for being hit`, v.theirs ? `${v.theirs} for how far short it was` : "", cost > R.costOf(v) ? `${cost - R.costOf(v)} for your open scars` : ""].filter(Boolean).join(", ").replace(/, ([^,]+)$/, " and $1")}` : ""}.`
      : v.ok ? hits
        : v.theirs ? `Your GM gets ${plural(v.theirs, "step")} to use against you.` : "Just a miss, and nothing worse.";
    const cost2 = !defend && x.taken && x.lost ? ` It cost you ${esc(x.lost)}.` : "";
    const aura = x.aura ? `<div class="sh-warn is-aura"><p><b>${x.aura === "20" ? "A natural 20" : "That’s your number"}.</b> ${x.held ? "You’re already holding an Aura, so use it now or give it to a friend." : "You’ve got an Aura."}</p>${x.held ? `<div class="sh-row">${btn("Use it or give it", "aura")}</div>` : ""}</div>` : "";
    const paid = `${x.paid.length ? `You used ${x.paid.map(esc).join(" and ")}.` : ""}${x.who ? ` You called on ${esc(x.who)}.` : ""}`;
    const turn = later(z, v);
    const h = handy(v);
    return `<section class="sh-out${v.ok ? "" : " is-bad"}${defend ? " is-defend" : ""}"><h2 class="sr-only">How it went</h2>${board}<p class="sh-verdict" tabindex="-1">${verdict}</p>
      <div class="sh-land"><p class="sh-told">${esc(mine?.t ?? lineNow())}</p>${mine ? `<button type="button" class="sh-link" ${act("told", { id: x.sid })}>${mine.own || r.words ? "Change the words" : "Say it your way"}</button>` : ""}</div>
      ${says || cost2 ? `<p class="sh-says">${says}${cost2}</p>` : ""}${x.notes.map((t) => `<p class="sh-hint">${esc(t)}</p>`).join("")}${paid ? `<p class="sh-hint">${x.summons ? `Your die was ${x.die}, and ${plural(x.summons, "summon")} went on it. ` : ""}${paid}</p>` : x.summons ? `<p class="sh-hint">Your die was ${x.die}, and ${plural(x.summons, "summon")} went on it.</p>` : ""}${plugsIn(z).map(([, plug]) => plug.show?.(z, x, h) ?? "").join("")}${aura}${v.ok && v.steps ? "" : turn}
      ${!defend && !v.ok && v.theirs && !x.taken ? `<div class="sh-row">${btn(`Take ${v.theirs} off a pool`, "hit", { n: v.theirs, k: R.poolFor(r.skill) })}</div>` : ""}
      ${v.ok ? spends(z, left) : ""}${v.ok && v.steps ? turn : ""}</section>`;
  }
  function resultDock(z) {
    const v = now();
    const owed = r.mode === "defend" && !v.ok && !r.res.taken;
    const n = costNow(z, v);
    // Armour's only good against someone or something coming at them, once a
    // scene for each pool, and a shield takes all of a blow and breaks.
    const plates = owed && !z.play.once[goneFor(r.threat)] ? armoursOn(z, r.threat, { cold: !r.res.fights }) : [];
    const shield = owed && r.threat === "stamina" && r.res.fights && !z.play.once.shield ? z.items[shieldAt(z)] : null;
    const takes = (g) => { const left = Math.max(0, n - g.armour); return btn(`${g.name} ${g.many ? "take" : "takes"} ${Math.min(n, g.armour)}, ${left ? `lose ${left}` : "lose nothing"}`, "hit-now", { n: left, all: R.costOf(v), k: r.threat, armour: g.key }, "is-coming is-wide"); };
    return owed ? `<div class="sh-go">${btn(`Lose ${n} ${R.POOLS[r.threat].name}`, "hit-now", { n, all: R.costOf(v), k: r.threat }, "primary is-wide")}${plates.map(takes).join("")}${shield ? btn("Your shield takes all of it, and breaks", "hit-now", { n: 0, all: n, k: r.threat, shield: 1 }, "is-coming is-wide") : ""}<div class="sh-both"><button type="button" class="sh-link" ${act("hit", { n: R.costOf(v), k: r.threat })}>Another pool</button><button type="button" class="sh-link" ${act("r-done")}>It didn’t hit me</button></div></div>`
      : `<div class="sh-go"><div class="sh-both">${btn(r.mode !== "defend" && !v.ok && later(z, v) ? "Leave it there" : "Done", "r-done", {}, !v.ok && later(z, v) ? "is-coming" : "primary")}${btn("Something’s coming at me", "defend", {}, "is-coming")}</div></div>`;
  }

  // What a hit that got through costs them, with whatever makes it worse.
  const costNow = (z, v) => (v.ok ? 0 : R.costOf(v) + hurtMore(z));
  // What a power's told about the roll it's looking at.
  const handy = (v, z = null) => ({ btn, esc, v, skill: r.skill, defend: r.mode === "defend", who: r.tele?.who ?? "", times, body: R.poolFor(r.skill) === "stamina", hit: v.ok && r.res.fights && r.mode !== "defend", canPush: z ? R.canPush(z, r.skill) : true, resultFor: (die) => inStep(R.resultOf({ die, foe: r.res.foe, gap: r.res.gap })) });
  // What this character can still do once the die's landed.
  function later(z, v) {
    const x = r.res;
    if (x.die == null || x.taken) return "";
    const h = handy(v, z);
    const out = plugsIn(z).flatMap(([, plug]) => plug.after?.(z, x, h) ?? []);
    if (!out.length) return "";
    const list = `<ul class="sh-list">${out.map((o) => `<li><div><b>${o.name}</b><small>${o.say}${o.gain && !o.off ? ` It’s ${plural(o.gain, "step")}, and then ${ends(o.gain)}.` : ""}</small></div><div class="sh-row">${o.buttons}</div></li>`).join("")}</ul>`;
    return v.ok && (v.steps || out.length > 2) ? `<details class="sh-do is-fold" data-open="r-later"${d.isOpen("r-later") ? " open" : ""}><summary>You can still add to it<small>${out.length} ways</small></summary>${list}</details>` : `<div class="sh-do"><h3>${v.ok ? "You can still add to it" : "You can still change it"}</h3>${list}</div>`;
  }
  const canSpend = (z, left) => spends(z, left).split("<button").slice(1).some((x) => !/ disabled| popovertarget/i.test(x.slice(0, x.indexOf(">"))));
  // A hit's 1 damage, and what they've bought off the list for what they're
  // using adds to it.
  const listOf = () => (r.res.list && (r.res.using === r.res.list.key) ? r.res.list : weaponOf(r.res.using));
  // Something that's come at them takes a list only when a power says so.
  const back = () => r.mode === "defend" && !r.res.list && !r.res.last;
  const times = (k) => r.res.bought.filter((b) => b.k === k).length;
  // Execute doubles it, bar what was bought with steps from Fury or a friend.
  const harm = () => {
    const own = now().steps - r.res.hot;
    const list = back() ? null : listOf();
    let [spent, hit, hot] = [0, r.res.defend && !now().steps && !r.res.last && !r.res.clash ? 0 : list?.base ?? 1, 0];
    for (const b of r.res.bought) { spent += b.n; if (spent <= own) hit += b.dmg; else hot += b.dmg; }
    // What another power does on top isn't the weapon's, so it isn't doubled.
    return Math.min(list?.most ?? 999, hit * (r.res.exec ? 2 : 1) + hot) + r.res.adds.reduce((n, a) => n + a.n, 0);
  };
  // What the steps you've won can buy. Each thing's once a roll.
  function spends(z, left) {
    const x = r.res;
    const defend = r.mode === "defend";
    // What they can't afford yet isn't a row, it's a few words under the list.
    let dear = [];
    const row = (name, say, n, k, more, { most = 1, off = false } = {}) => {
      const got = times(k);
      const plain = name.replace(/<[^>]*>/g, "");
      const shut = got >= most || left < n;
      if (!got && off) return "";
      if (!got && left < n) { dear.push(`${plain} (${n})`); return ""; }
      return `<li><div><b>${name}</b><small>${say}</small></div>${btn(shut || off ? "Bought" : plural(n, "step"), "r-spend", { k, n, say: plain, ...more }, "", shut || off)}</li>`;
    };
    const lot = (rows) => { const out = { rows: rows.filter(Boolean), dear }; dear = []; return out; };
    const list = back() || !(x.fights || x.list || x.using === "digging") ? null : listOf();
    // What they're carrying, one thing a roll. With no roll there aren't any
    // steps, so once a scene it's one of the cheap ones for nothing.
    const used = gearNamed(x.bought.find((b) => b.k.startsWith("g-"))?.k.split("-")[1]);
    const free = x.die == null && !z.play.once.gear && !used;
    const gear = [...new Set(z.items.filter((q) => !q.broken).map(gearOf).filter(Boolean))].flatMap((g) => g.buys.filter(([, n]) => x.die != null || n === 1).map(([name, n, say]) => {
      const k = `g-${g.key}-${name}`;
      return x.die == null ? `<li><div><b>${esc(g.name)}: ${esc(name)}</b><small>${esc(cap(say))}</small></div>${btn(times(k) ? "Taken" : "Take it", "r-spend", { k, n: 0, say: name }, "", !free)}</li>` : row(`${esc(g.name)}: ${esc(name)}`, esc(cap(say)), n, k, {}, { off: Boolean(used) && used !== g });
    }));
    if (x.die == null) return gear.length && (free || used) ? `<div class="sh-do"><h3>What you’re carrying ${tipOf("gear", "gear-r")}</h3><p class="sh-hint">You didn’t have to roll, so there aren’t any steps. If you used one of these, take one thing anyway, once a scene.</p><ul class="sh-list">${gear.join("")}</ul></div>` : "";
    if (!left && !x.bought.length) return "";
    const kit = lot(gear);
    const mine = [...new Set(z.items.filter((q) => !q.broken).map(kindOf).filter(Boolean))];
    const kinds = [x.list, ...mine.map(weaponOf), ...WEAPONS.filter((w) => !mine.includes(w.key))].filter(Boolean);
    const pick = list ? `<label class="sh-f sh-using">What you’re using<select data-in="r-using">${kinds.map((w) => `<option value="${w.key}"${w === list ? " selected" : ""}>${esc(w.name)}</option>`).join("")}</select></label>` : "";
    const buys = list ? list.buys.map(([name, n, dmg, most, say]) => row(esc(name), esc(cap(say)), n, `w-${list.key}-${name}`, { dmg, who: name }, { most })) : [];
    // What they've got on, once they've stopped something with it: the list for
    // one of them a roll.
    const worn = x.bought.find((b) => b.k.startsWith("s-"))?.k.split("-")[1];
    if (defend && x.fights) for (const g of stopsOn(z, r.threat)) for (const [name, n, dmg, say] of g.stops) buys.push(row(`${esc(g.name)}: ${esc(name)}`, esc(cap(say)), n, `s-${g.key}-${name}`, { dmg }, { off: Boolean(worn) && worn !== g.key }));
    const hit = lot(buys);
    const any = [];
    if (x.fights) for (const a of R.UNIVERSAL) any.push(row(named(z, a), esc(a.text), a.steps, a.key, {}));
    for (const p of z.powers) for (const a of R.powerOf(p.key).menu) {
      if (!p.picks.includes(a.key)) continue;
      if (a.steps && x.fights) any.push(row(named(z, a), esc(a.text), a.steps, a.key, {}));
      if (a.payIn === "steps") for (const b of z.play.bound.filter((q) => q.out)) any.push(row(`${named(z, a)}, ${esc(b.name)}`, "It acts again straight away.", b.ch, `${a.key}-${b.id}`, { who: b.name }));
    }
    for (const p of z.powers) for (const b of R.powerOf(p.key).buys ?? []) if (p.picks.length >= (b.at ?? 1) && (b.stop == null || b.stop === defend) && (x.fights || b.any)) any.push(row(esc(b.name), esc(b.text), b.steps, `buy-${p.key}-${b.key}`, {}, { most: b.most ?? 1 }));
    if (R.unlocked(z, "oracle", 7) && x.level <= x.ch) any.push(row("Steps for Focus", "Get 1 Focus back.", 3, "focus", {}, { off: z.play.pools.focus >= R.poolMax(z, "focus") }));
    // Never off something weaker than you, and only with a step off your own die.
    if (v2(x) && x.level <= x.ch && now().steps > x.lent) for (const k of R.POOL_KEYS) if (z.play.pools[k] < R.poolMax(z, k)) any.push(row(`1 ${R.POOLS[k].name} back`, "One pool, once a roll.", 1, `back-${k}`, {}, { off: x.bought.some((b) => b.k.startsWith("back-")) }));
    const rest = lot(any);
    if (!buys.length && !rest.rows.length && !kit.rows.length) return "";
    const short = (o) => (left && o.dear.length ? `<p class="sh-hint">With more steps: ${o.dear.join(", ")}.</p>` : "");
    const part = (key, title, o) => { const ul = `<ul class="sh-list">${o.rows.join("")}</ul>${short(o)}`; return !o.rows.length ? "" : buys.length ? `<details class="sh-more" data-open="${key}"${d.isOpen(key) ? " open" : ""}><summary>${title}<small>${o.rows.length} to pick from</small></summary>${ul}</details>` : `<h4 class="sh-ask">${title}</h4>${ul}`; };
    return `<div class="sh-do"><h3>${left ? `Spend your ${plural(left, "step")}` : "Your steps are spent"} ${defend ? tipOf("armour", "armour-r") : tipOf("weapons", "weapons-r")}</h3>${defend && buys.length && left ? '<p class="sh-hint">It’s one thing you’ve got on, and each line works once a roll.</p>' : ""}${x.adds.length && !defend ? `<p class="sh-hint">The hit’s at ${harm()} damage (${x.adds.map((a) => `${a.n} from ${esc(a.say.charAt(0).toLowerCase() + a.say.slice(1))}`).join(", ")}).</p>` : ""}${pick}${hit.rows.length ? `<ul class="sh-list">${hit.rows.join("")}</ul>` : ""}${short(hit)}${part("r-gear", "With something you’re carrying", kit)}${part("r-any", "Something else", rest)}</div>`;
  }
  const v2 = (x) => x.die != null;

  // ------------------------------------------------------------ doing it

  // Throwing it: the costs come off, a bond's call is used, and a 20 or your
  // own number gains you an Aura.
  const d20 = () => 1 + Math.floor(d.random() * 20);
  function throwIt(die, foe = null, two = null) {
    const z0 = d.sheet();
    const { n, short, roll } = count(z0);
    const gone = Object.fromEntries(["fury", ...R.POOL_KEYS].map((k) => [k, n[k]]));
    if (short || !r.ch) return;
    const bond = z0.bonds.find((q) => q.id === r.bond);
    const on = picked(z0);
    const more = gift(z0);
    const paid = [...adds(z0).filter((x) => r.add[x.key]).map((x) => z0.names[x.key] || x.name)];
    d.change("that roll", (z) => {
      // This action's what a Rage that ended earlier was holding up. Paying
      // for it can end another one, and that's for the next.
      if (r.mode === "act") z.play.after = "";
      if (n.fury) R.spendFury(z, n.fury);
      for (const k of R.POOL_KEYS) if (n[k]) R.pay(z, k, n[k]);
      const b = z.bonds.find((q) => q.id === r.bond);
      if (b) b.used += 1;
      const aura = die == null ? "" : R.auraDie(z, die);
      const held = Boolean(z.play.aura);
      if (aura) z.play.aura = 1;
      r.res = { die, summons: 0, after: more, defend: r.mode === "defend", adds: [], notes: [], lent: more, seen: 0, spent: 0, hot: more + r.fury * R.furyStep(z0) + Math.max(0, r.more) + (r.open ? 1 : 0), exec: false, who: bond?.who ?? "", gone, level: roll.level, ch: roll.ch, gap: roll.gap, fights: roll.fights, foe: die == null || !roll.fights ? null : foe ?? d20(), bought: [], using: usingFor(z, r), paid, aura, held, taken: false, spin: die != null };
      for (const [p, plug] of plugsIn(z)) plug.thrown?.(z, r.res, (k) => on.find((o) => o.id === `${p.key}-${k}`)?.way ?? null, { d20, two });
      if (r.res.list) r.res.using = r.res.list.key;
      note(z);
    }, { say: false });
    d.live.report(r, now());
    r.res.spin = false;
    scrollTo({ top: 0 });
    // Said out loud, for anyone listening to the page.
    d.focus(".sh-verdict");
  }
  // It's written down as it stands, and again each time something's added.
  const note = (z) => {
    const v = now();
    for (const [, plug] of plugsIn(z)) plug.settle?.(z, r.res, v, r);
    const n = `${R.SKILLS[r.skill].name} ${r.res.level} against a ${r.res.ch}${facesOff()}`;
    const t = `${n}, ${v.ok ? (v.steps ? `${plural(v.steps, "step")} over` : "made it") : v.theirs ? `${plural(v.theirs, "step")} under` : "just missed"}`;
    if (r.res.logged) z.play.log[0] = { t, n: "" };
    else z.play.log = [{ t, n: "" }, ...z.play.log].slice(0, R.MOST.log);
    r.res.logged = true;
    const facts = `${n}${spendSay(r.res.gone) ? `. Spent ${spendSay(r.res.gone)}` : ""}${r.res.lost ? `. Lost ${r.res.lost}` : ""}${r.res.paid.length ? `. ${cap(r.res.paid.join(", "))}` : ""}${r.res.who ? `. Called on ${r.res.who}` : ""}`;
    const was = z.story.find((s) => s.id === r.res.sid);
    // One they've taken out stays out.
    if (!r.res.sid) r.res.sid = R.tell(z, lineNow(), { n: facts }).id;
    else if (was) Object.assign(was, { n: facts }, was.own ? {} : { t: lineNow() });
  };
  // Something bought after the die landed.
  const after = (label, fn) => {
    d.change(label, (z) => {
      if (fn(z) === false) return "";
      note(z);
      return null;
    }, { say: "own" });
    d.live.report(r, now());
    r.res.spin = false;
  };
  // Another group's pool pays from here on, so what was bought starts again.
  const moveTo = (s) => { if (R.poolFor(s) !== R.poolFor(r.skill || s)) Object.assign(r, { from: "", push: 0, fury: 0, add: {} }); r.skill = s; };

  const ACT = {
    // Off the sheet: a line of theirs, a skill, or neither yet.
    "do-line"(el) { own(); r = blank({ skill: el.dataset.s, line: el.dataset.t }); d.tab("roll"); },
    "roll-skill"(el) { own(); r = blank({ skill: el.dataset.s }); d.tab("roll"); },
    // One of their abilities, straight off the Powers tab and onto a roll.
    "roll-with"(el) {
      own();
      const z = d.sheet();
      const { p, a } = el.dataset;
      const under = R.powerIn(z, p)?.under[a];
      const x = R.powerOf(p).menu.find((m) => m.key === a);
      const stop = plugOf(p).onStop?.includes(a);
      r = blank({ skill: R.poolFor(under) === "stamina" ? under : stop ? "endure" : "might", mode: stop ? "defend" : "act" });
      if (stop || plugOf(p).onRoll?.includes(a)) r.add[a] = z.play.fury >= x.pay.either ? "fury" : "stamina";
      d.tab("roll");
    },
    "r-back"() { d.tab("roll"); },
    "do-it"() { own(); r = blank(); d.tab("roll"); },
    defend() { own(); r = blank({ mode: "defend" }); d.tab("roll"); },

    "r-line"(el) { moveTo(el.dataset.s); Object.assign(r, { line: el.dataset.t, pick: false }); d.draw(); scrollTo({ top: 0 }); d.focus(".sh-chosen"); },
// Picked, so the list shuts and what's next is in view.
    "r-skill"(el) { own(); moveTo(el.dataset.s); r.pick = false; if (r.mode === "act") r.line = ""; d.draw(); scrollTo({ top: 0 }); d.focus(".sh-chosen"); },
    "r-pick"() { r.pick = !r.pick; d.draw(); },
    "r-threat"(el) { r.threat = el.dataset.k; moveTo(best(d.sheet(), r.threat)); d.draw(); },
    "r-ch"(el) { r.ch = Number(el.dataset.n); if (el.dataset.foe) r.fights = true; d.draw(); },
    "r-fights"(el) { r.fights = Boolean(el.dataset.v); d.draw(); },
    "r-push"(el) { r.push = Math.max(0, r.push + Number(el.dataset.by)); d.draw(); },
    "r-rage"(el) { r.fury = Math.max(0, r.fury + Number(el.dataset.by)); d.draw(); },
    "r-to-ch"() { document.querySelector(".sh-against")?.scrollIntoView?.({ block: "center" }); d.focus(".sh-chs button"); },
    "r-more"(el) { r.more = R.clamp(r.more + Number(el.dataset.by), -9, 20); d.draw(); },
    "r-add"(el) { const { k, w } = el.dataset; if (r.add[k] === w) delete r.add[k]; else r.add[k] = w; d.draw(); },
    "r-opt"(el) { const { k, v } = el.dataset; const o = opts(d.sheet()).find((q) => q.id === k); if (o) r.opt[k] = wayOf(o)?.v === v ? "" : v; d.draw(); },
    // Something one of their powers does once it's landed.
    "r-own"(el) { const { p } = el.dataset; after(`that with the ${R.powerOf(p).name.toLowerCase()}`, (z) => plugOf(p).taps[el.dataset.do](z, r.res, el, handy(now(), z))); },
    "r-from"(el) { r.from = el.dataset.k; d.draw(); },
    "r-bond"(el) { r.bond = r.bond === el.dataset.id ? "" : el.dataset.id; d.draw(); },
    "r-open"() { r.open = !r.open; d.draw(); },
    "r-die"() {
      ownDie = !ownDie;
      try { localStorage.setItem(OWN_DIE, ownDie ? "on" : "off"); } catch {}
      d.draw();
      if (ownDie) document.querySelector('[data-form="r-real"] input')?.focus({ preventScroll: true });
    },
    "r-go"() { throwIt(d20()); },
    "r-sure"() { throwIt(null); },
    "r-foresight": () => after("Foresight", (z) => {
      const n = r.res.seen;
      if (n > 1 || (n && !R.hasPick(z, "oracle", "deeper-sight")) || !R.pay(z, "focus", 1)) return false;
      r.res.after += n ? 1 : 2;
      r.res.gone.focus += 1;
      r.res.seen = n + 1;
      r.res.paid.push(n ? "Deeper sight" : "Foresight");
      return true;
    }),
    "r-fury": () => after("spending Fury", (z) => { if (!R.spendFury(z, 1)) return false; r.res.after += R.furyStep(z); r.res.hot += R.furyStep(z); r.res.gone.fury += 1; return true; }),
    "r-execute": (el) => after("Execute", (z) => {
      const w = el.dataset.w;
      if (r.res.exec || !(w === "fury" ? R.spendFury(z, 3) : R.pay(z, "stamina", 3))) return false;
      r.res.exec = true;
      r.res.gone[w] += 3;
      r.res.paid.push(z.names.execute || "Execute");
      return true;
    }),
    "r-stam": () => after("pushing it", (z) => { if (!R.canPush(z, r.skill) || !R.pay(z, "stamina", 1)) return false; r.res.after += 1; r.res.gone.stamina += 1; return true; }),
    "r-summon": (el) => after("spending summons", (z) => { const n = Math.min(Number(el.dataset.n), z.play.summons, R.summonRoom(r.res.die + r.res.summons)); if (n < 1) return false; z.play.summons -= n; r.res.summons += n; return true; }),
    "r-again"() {
      after("rolling it again", (z) => {
        if (!R.POOL_KEYS.every((k) => R.canPay(z, k, 1))) return false;
        for (const k of R.POOL_KEYS) { R.pay(z, k, 1); r.res.gone[k] += 1; }
        const die = d20();
        const aura = R.auraDie(z, die);
        Object.assign(r.res, { die, summons: 0, spin: true, aura, held: Boolean(z.play.aura) });
        if (aura) z.play.aura = 1;
        return true;
      });
    },
    "r-spend"(el) {
      const n = Number(el.dataset.n);
      const k = el.dataset.k;
      after("spending steps", (z) => {
        if (now().steps - r.res.spent < n) return false;
        r.res.spent += n;
        r.res.bought.push({ k, n, dmg: Number(el.dataset.dmg) || 0, say: el.dataset.say });
        if (k === "focus") R.heal(z, "focus", 1);
        else if (k.startsWith("back-")) R.heal(z, k.slice(5), 1);
        else if (k.startsWith("g-") && r.res.die == null) { z.play.once.gear = true; r.res.paid.push(el.dataset.say); }
        else r.res.paid.push(el.dataset.who && !el.dataset.dmg ? `${el.dataset.who} acts again` : el.dataset.say);
        if (k === "call-more") {
          const got = 1 + Math.floor(d.random() * R.summonDie(z));
          z.play.summons += got;
          d.toast(`A ${got}, so ${got === 1 ? "1 more summon" : `${got} more summons`}.`);
        }
        return true;
      });
    },
    "r-done"() { r = blank(); d.tab("sheet", "top"); },
  };
  const FORM = {
    "r-real"(f) {
      // Either one left empty, and the app rolls it. The GM's one die for a
      // foe does for the whole round, so that's typed in most.
      const typed = (k) => (String(f.get(k) ?? "").trim() ? Math.trunc(Number(f.get(k))) : null);
      const n = typed("n") ?? d20();
      const foe = typed("foe");
      const two = typed("two");
      if ([n, foe, two].some((x) => x != null && (x < 1 || x > 20))) return d.toast("A d20 comes up 1 to 20.");
      throwIt(n, foe, two);
    },
  };

  return {
    view, dock, ACT, FORM,
    // A roll one of their powers starts, with what it needs already on it.
    withPower(p) { own(); r = blank({ skill: "might", ...plugOf(p).start?.(d.sheet()) }); d.tab("roll"); },
    // A piece of their soul, burnt on the roll that's just landed.
    burn(fn) { own(); if (!r.res) return; after("burning a piece of your soul", (z) => { if (r.res.burnt || !fn(z)) return false; burnt(r.res); return true; }); },
    withBond(id) { own(); r = blank({ bond: id }); },
    // Answering a telegraph: the challenge and the pool it hits come with it.
    answer(t) { own(); r = blank({ mode: "defend", ch: t.c, tele: t, threat: t.pool ?? "stamina" }); d.tab("roll"); },
    // Words typed on the roll, which nothing's redrawn for.
    words(v) { r.words = String(v).replace(/\s+/g, " ").slice(0, 160); },
    // What they're using, picked once it's landed. What they'd bought off the
    // last list goes back.
    using(key) {
      own();
      if (!r.res || !(weaponOf(key) || r.res.list?.key === key) || key === r.res.using) return;
      const back = r.res.bought.filter((b) => b.k.startsWith("w-"));
      for (const b of back) { r.res.spent -= b.n; r.res.paid.splice(r.res.paid.indexOf(b.say), 1); }
      Object.assign(r.res, { using: key, bought: r.res.bought.filter((b) => !back.includes(b)) });
      after("changing what you’re using", () => true);
    },
    // Something they left half way through, or landed and haven't finished with.
    going(z) {
      own();
      if (r.res) return Boolean((r.mode === "defend" && !now().ok && !r.res.taken) || later(z, now()) || (now().ok && canSpend(z, now().steps - r.res.spent)));
      return Boolean(r.words || r.push || r.fury || r.bond || r.open || r.more || Object.keys(r.add).length || Object.values(r.opt).some(Boolean));
    },
    // It's come off a pool, so the line says so. False when it wasn't this
    // roll's.
    took(z, lost) {
      own();
      if (!d.onRoll() || !r.res || r.res.taken || now().ok || (r.mode !== "defend" && !now().theirs)) return false;
      Object.assign(r.res, { taken: true, lost });
      note(z);
      return true;
    },
    // What Undo puts back, since a roll's on the screen and not on the sheet.
    keep: () => { own(); return structuredClone(r); },
    now: () => now(),
    // Words typed since aren't something Undo takes back.
    put(was) { own(); const { words } = r; const typing = !r.res && !was?.res; r = was ?? blank(); if (typing) r.words = words; },
    clear() { r = blank(); },
  };
}
