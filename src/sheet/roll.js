// Doing something, and something coming at you. It starts as a line of theirs
// (or words they type), takes the challenge, whatever they put on it and the
// d20 (or their own die), and it finishes as a line in their story (words.js).
// A roll's costs are paid the moment it's thrown, since a miss still costs
// them.
import * as R from "./rules.js";
import { STOP, bare, doing, lineFor } from "./words.js";
import { plugsIn } from "./plugs.js";

const D20 = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2.5 43 13.2v21.6L24 45.5 5 34.8V13.2z"/><path d="M24 11.5 35.5 31h-23z" fill="none"/><path d="M24 2.5v9M43 13.2 35.5 31M5 13.2 12.5 31M24 45.5 12.5 31h23zM5 34.8 12.5 31M43 34.8 35.5 31M24 11.5 5 13.2M24 11.5l19 1.7" fill="none" stroke-width="1"/></svg>';
const THREAT = { stamina: "A blade, a fall, the cold", focus: "A lie, a trick, a puzzle", resolve: "Fear, a curse, shame" };
const OWN_DIE = "zi-own-die";

export function makeRoll(X) {
  const { d, tipOf, act, btn, step, named, plural, esc, cap } = X;
  const blank = (o = {}) => ({ skill: "", line: "", words: "", mode: "act", threat: "stamina", ch: 0, push: 0, fury: 0, add: {}, from: "", more: 0, open: false, bond: "", pick: false, res: null, tele: null, ...o });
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
    const from = r.from || pool;
    n[from] += from === pool ? n.base : n.base * 2;
    const short = R.POOL_KEYS.find((k) => n[k] > z.play.pools[k]) ?? (n.fury > z.play.fury ? "fury" : "");
    return { n, pool, from, power, short };
  }
  const adds = (z) => [
    ...R.UNIVERSAL.map((x) => ({ ...x, n: 1, ways: ["pool", "off"] })),
    ...(R.poolFor(r.skill) === "stamina" ? plugsIn(z).flatMap(([p, plug]) => R.powerOf(p.key).menu.filter((x) => (r.mode === "defend" ? plug.onStop : plug.onRoll)?.includes(x.key) && p.picks.includes(x.key)).map((x) => ({ ...x, n: x.pay.either, ways: ["fury", "stamina"], power: true }))) : []),
  ];
  const more = () => r.more + (r.open ? 1 : 0) + (r.bond ? 1 : 0);
  const count = (z) => { const c = costs(z); return { ...c, roll: R.rollOf(z, { skill: r.skill, ch: r.ch, push: r.push + r.fury * R.furyStep(z), off: c.n.off, more: more(), power: c.power, defend: r.mode === "defend" }) }; };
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
  const does = (roll, again = false) => (!r.ch ? "" : roll.sure ? `${again ? "One more and" : "Then"} you don’t roll` : roll.need > 20 ? `${again ? "One more’s still" : "Still"} past a 20` : `${again ? "One more makes" : "Makes"} it ${Math.max(1, roll.need)}+`);
  const spendSay = (n) => [n.fury ? `${n.fury} Fury` : "", ...R.POOL_KEYS.map((k) => (n[k] ? `${n[k]} ${R.POOLS[k].name}` : ""))].filter(Boolean).join(" and ");
  const fits = (z, s) => R.rollOf(z, { skill: s, defend: r.mode === "defend" }).bonus;
  const best = (z, pool) => R.GROUPS.find((g) => g.pool === pool).skills.reduce((a, b) => (fits(z, b) > fits(z, a) ? b : a));
  const sign = (n) => (n < 0 ? `−${-n}` : `+${n}`);

  // ------------------------------------------------------------ before it's thrown

  const tag = (z, s) => `<small class="sh-tag is-${R.groupOf(s).key}">${R.SKILLS[s].name} ${sign(fits(z, s))}</small>`;
  const linesOf = (z, s) => [...z.perms[s], ...R.traitsOn(z, s).map((t) => t.t)];
  // Every line of theirs, and every skill for when none of them fits.
  const picker = (z) => `<h3 class="sh-ask">What are you using?</h3><ul class="sh-can">${R.SKILL_KEYS.flatMap((s) => linesOf(z, s).map((t) => `<li><button type="button" ${act("r-line", { s, t })} aria-pressed="${r.line === t && r.skill === s}"><span>${esc(t)}</span>${tag(z, s)}</button></li>`)).join("")}</ul>
    <p class="sh-ask">Or just use a skill</p><div class="sh-just" role="group" aria-label="Skills">${R.SKILL_KEYS.map((s) => `<button type="button" class="is-${R.groupOf(s).key}" ${act("r-skill", { s })} aria-pressed="${r.skill === s && !r.line}">${R.SKILLS[s].name} <small>${sign(fits(z, s))}</small></button>`).join("")}</div>`;
  const stopRow = (z, s) => `<li><button type="button" ${act("r-skill", { s })} aria-pressed="${r.skill === s}"><span><b>${cap(STOP[s])}</b>${linesOf(z, s).length ? ` ${linesOf(z, s).map((t) => `${esc(cap(bare(t)))}.`).join(" ")}` : ""}</span>${tag(z, s)}</button></li>`;

  function actTop(z) {
    const say = r.line ? (/^I /.test(doing(r.line, r.skill)) && !/^I use /.test(doing(r.line, r.skill)) ? doing(r.line, r.skill).replace(/, and I do$/, "") : bare(r.line)) : r.skill ? `I use ${R.SKILLS[r.skill].name}` : "";
    return `<h2 class="sh-ask">What do you do?</h2>${sayBox(say, "I slip the key off his belt")}${tail(z)}
      ${r.skill ? `<div class="sh-how"><button type="button" class="sh-link" ${act("r-pick")} aria-expanded="${r.pick}">${r.words && r.line ? `${esc(bare(r.line))}. ` : ""}${R.SKILLS[r.skill].name} ${sign(fits(z, r.skill))}, change it</button></div>` : ""}
      ${r.skill && !r.pick ? "" : picker(z)}`;
  }
  // Their own words for it. What it'd say without any is already in it, and
  // with nothing picked yet it's an example.
  const sayBox = (say, eg) => `<textarea class="sh-say${say ? " is-said" : ""}" data-in="r-words" rows="2" maxlength="160" enterkeyhint="done" aria-label="Say it in your own words, if you like${say ? `. Without any it’s: ${esc(say)}` : ""}" placeholder="${esc(say || eg)}">${esc(r.words)}</textarea>`;
  function defendTop(ch, z) {
    const mine = R.GROUPS.find((g) => g.pool === r.threat).skills;
    const rest = R.SKILL_KEYS.filter((s) => !mine.includes(s));
    return `<h2 class="sh-say">${r.tele ? `${esc(bare(r.tele.who) || "Something")}: ${esc(r.tele.what)}` : "Something’s coming at me"}</h2>${tail(z)}
      <h3 class="sh-ask">What is it? ${tipOf("hit", "hit-t")}</h3><div class="sh-threat" role="group" aria-label="What’s coming at you">${R.POOL_KEYS.map((k) => `<button type="button" class="is-${R.POOLS[k].group}" ${act("r-threat", { k })} aria-pressed="${r.threat === k}">${THREAT[k]}<small>${R.POOLS[k].name}</small></button>`).join("")}</div>
      ${ladder(ch, z)}
      <h3 class="sh-ask">How do you stop it?</h3><ul class="sh-can is-stop">${mine.map((s) => stopRow(z, s)).join("")}${rest.includes(r.skill) && !d.isOpen("r-ways") ? stopRow(z, r.skill) : ""}</ul>
      <details class="sh-more" data-open="r-ways"${d.isOpen("r-ways") ? " open" : ""}><summary>Another way</summary><ul class="sh-can is-stop">${rest.map((s) => stopRow(z, s)).join("")}</ul></details>
      ${sayBox(`I ${STOP[r.skill]}`, "").replace("sh-say", "sh-say is-small")}`;
  }
  // The rest of the sentence: what's on it, and what it's against.
  function tail(z) {
    const bond = z.bonds.find((b) => b.id === r.bond);
    const { n, short } = costs(z);
    const spend = spendSay(n);
    const on = adds(z).filter((x) => r.add[x.key]).map((x) => `with ${z.names[x.key] || x.name}`);
    const named = bond && bond.who.toLowerCase().split(/\s+/).some((w) => w.length > 2 && r.words.toLowerCase().includes(w));
    const say = [bond && !named ? `because of ${bond.who}` : "", ...on, r.open ? "while they’re wide open" : "", spend ? `for ${spend}` : ""].filter(Boolean);
    return say.length ? `<p class="sh-tail${short ? " is-short" : ""}">${esc(say.join(", "))}.</p>` : "";
  }
  function ladder(ch, z) {
    if (!r.skill) return "";
    const foes = d.live.foes(ch);
    // The bonus they saw on the skill, and only what's changed it since.
    const { roll } = count(z);
    const extra = roll.parts.slice(2).map(([a, x]) => `, ${sign(x)} ${{ Help: "from bonds and help", "Against you": "against you", "Pushed up": "pushed up", "Paying with the roll": "for paying with the roll" }[a] ?? `because ${esc(/^Your/.test(a) ? a.replace("Your", "your") : a)}`}`).join("");
    return `<div class="sh-against"><h3 class="sh-ask" tabindex="-1">How hard is it? ${tipOf("challenge")}</h3>
      <div class="sh-chs" role="group" aria-label="Challenge">${Array.from({ length: R.MAX_CHALLENGE }, (_, i) => { const g = given(z, { ch: i + 1 }); const say = g.sure ? "no roll" : `${Math.max(1, g.need)}+`; return `<button type="button" ${act("r-ch", { n: i + 1 })} aria-pressed="${r.ch === i + 1}" aria-label="Challenge ${i + 1}, ${g.sure ? "no roll needed" : g.need > 20 ? "past what a 20 gets you" : `you need ${Math.max(1, g.need)} or more`}"${g.need > 20 && !g.sure ? ' class="is-far"' : ""}><b>${i + 1}</b><small>${say}</small></button>`; }).join("")}</div>
      ${foes.length ? `<div class="sh-row sh-foepick" role="group" aria-label="Against">${foes.map((f) => btn(`${esc(f.name)} <small>${f.c}</small>`, "r-ch", { n: f.c })).join("")}</div>` : ""}${r.ch ? `<p class="sh-hint">You’ve got ${sign(R.bonusOf(z, r.skill))}${extra}. Challenge ${r.ch} takes ${roll.target}.</p>` : ""}</div>`;
  }
  // Everything they can put on it. Each one says what it is and what it does
  // to this roll before it's tapped.
  function extras(z) {
    if (!r.skill) return "";
    const { n, pool, from } = costs(z);
    const can = R.canPush(z, r.skill);
    const calls = z.bonds.filter((b) => R.callsLeft(b) > 0);
    const list = adds(z);
    const way = { pool: (x) => `${x.n} ${R.POOLS[pool].name}`, off: (x) => `−${x.n * R.STEP} on the roll`, fury: (x) => `${x.n} Fury`, stamina: (x) => `${x.n} Stamina` };
    const row = (x) => `<div class="sh-abil"><p><b>${named(z, x)}</b> ${esc(x.text)}</p><div class="sh-seg" role="group" aria-label="${esc(x.name)}">${x.ways.map((w) => `<button type="button" ${act("r-add", { k: x.key, w })} aria-pressed="${r.add[x.key] === w}"${(w !== "fury" && !can) || (w === "fury" && r.add[x.key] !== w && n.fury + x.n > z.play.fury) ? " disabled" : ""}>${way[w](x)}</button>`).join("")}</div></div>`;
    const rest = list.filter((x) => !x.power);
    const on = r.open || r.more || rest.some((x) => r.add[x.key]);
    return `<div class="sh-extras"><h3 class="sh-ask">Put more into it</h3>
      <div class="sh-line"><div><span>Push it ${tipOf("push")}<small>${can ? r.ch ? `1 ${R.POOLS[pool].name}. ${does(given(z, { push: r.push + 1 }), r.push > 0)}` : `1 ${R.POOLS[pool].name} each, for +3` : "Your Stamina’s on 0, so you can’t push this"}</small></span></div>${step(r.push, "r-push", {}, { hi: can ? 20 : 0, name: "Steps pushed" })}</div>
      ${pool === "stamina" ? plugsIn(z).map(([, plug]) => plug.push?.(z)).filter((q) => q && (q.have || r.fury)).map((q) => `<div class="sh-line"><div><span>Spend ${q.name}<small>${r.fury >= q.have - n.fury + r.fury ? "That’s all of it" : r.ch ? does(given(z, { fury: r.fury + 1 }), r.fury > 0) : `+${q.worth * R.STEP} for each`}. You’ve got ${q.have}</small></span></div>${step(r.fury, "r-rage", {}, { hi: q.have - n.fury + r.fury, name: `${q.name} spent` })}</div>`).join("") : ""}
      ${n.base ? `<h4 class="sh-ask">Which pool pays? ${tipOf("will")}</h4><div class="sh-seg" role="group" aria-label="Which pool pays">${R.POOL_KEYS.map((k) => `<button type="button" ${act("r-from", { k })} aria-pressed="${from === k}">${n.base * (k === pool ? 1 : 2)} ${R.POOLS[k].name}</button>`).join("")}</div>` : ""}
      ${calls.map((b) => { const on = r.bond === b.id; const t = b.yours.at(-1) ?? b.theirs.at(-1) ?? ""; return `<button type="button" class="sh-because" ${act("r-bond", { id: b.id })} aria-pressed="${on}"><span><b>Because of ${esc(b.who)}</b> ${esc(bare(t))}.</span><small>${on ? "+3 added" : r.ch ? does(given(z, { bond: b.id })) : "+3 on it"}. ${timesLeft(R.callsLeft(b))}</small></button>`; }).join("")}
      ${calls.length ? `<p class="sh-hint">Only when what you’re doing involves them. ${tipOf("level", "level-r")}</p>` : ""}
      ${list.filter((x) => x.power).map(row).join("")}
      <details class="sh-more" data-open="r-extra"${d.isOpen("r-extra") || on ? " open" : ""}><summary>More you can do<small>${rest.map((x) => esc(z.names[x.key] || x.name)).join(", ")}, help</small></summary>
      ${rest.map(row).join("")}
      <button type="button" class="sh-because" ${act("r-open")} aria-pressed="${r.open}"><span><b>A friend opened them up</b></span><small>${r.open ? "+3 added" : r.ch ? does(given(z, { open: true })) : "+3 on it"}</small></button>
      <div class="sh-line"><div><span>Anything else ${tipOf("help")}<small>Steps from a friend helping, or against you</small></span></div>${step(r.more, "r-more", {}, { lo: -9, hi: 20, name: "Steps from anywhere else" })}</div></details></div>`;
  }

  function view(ch, z) {
    own();
    if (r.res) return result(z);
    const bond = z.bonds.find((b) => b.id === r.bond);
    if (r.bond && (!bond || !R.callsLeft(bond))) r.bond = "";
    if (r.mode === "defend" && !r.skill) r.skill = best(z, r.threat);
    return `${r.tele ? "" : d.live.pointer(ch, z, { small: true })}<div class="sh-doing${r.mode === "defend" ? " is-defend" : ""}">${r.mode === "defend" ? defendTop(ch, z) : `${actTop(z)}${ladder(ch, z)}`}${extras(z)}</div>`;
  }

  // The bar at the bottom while they're doing it: what they need, what it
  // costs, and the throw.
  function dock(z) {
    own();
    if (r.res) return resultDock(z);
    if (!r.skill || !r.ch) return `<div class="sh-go">${r.skill ? btn("Pick how hard it is", "r-to-ch", {}, "primary is-wide") : "<p>Pick a line, or a skill.</p>"}</div>`;
    const { n, short, roll } = count(z);
    const spend = spendSay(n);
    const say = short ? `You haven’t got the ${short === "fury" ? "Fury" : R.POOLS[short].name} for that. Take something off, or pay another way.`
      : roll.sure ? "You’re good enough that you don’t roll." : roll.need > 20 ? "Even a 20 won’t get there. Put more into it, or try something else." : `You need ${an(Math.max(1, roll.need))} or more.`;
    const other = btn("My own dice", "r-die", {}, "is-coming");
    const go = roll.sure ? btn("I just do it", "r-sure", {}, "primary is-wide", Boolean(short))
      : ownDie ? `<form class="sh-own" data-form="r-real"><label><span>Your d20</span><input name="n" type="number" inputmode="numeric" min="1" max="20" required aria-label="What your d20 came up"${short ? " disabled" : ""}></label><button class="button primary"${short ? " disabled" : ""}>That’s my roll</button></form><button type="button" class="sh-link" ${act("r-die")}>Let the app roll it</button>`
        : `<div class="sh-both is-roll">${btn("Roll the d20", "r-go", {}, "primary", Boolean(short))}${other}</div>`;
    return `<div class="sh-go"><p${short ? ' class="is-short"' : ""}><b>${say}</b>${spend && !short ? ` It costs ${spend}${roll.sure ? "" : ", hit or miss"}.` : ""}${roll.sure && !short ? " It’s a plain success, so no steps to spare." : ""}</p>${go}</div>`;
  }

  // ------------------------------------------------------------ how it landed

  // The roll as it stands now, with every step bought after the die landed.
  const facesOff = () => (r.res.die == null ? "" : `, rolled ${r.res.die}${r.res.summons ? ` and ${plural(r.res.summons, "summon")}` : ""}`);
  const now = (extra = 0) => R.resultOf({ die: r.res.die == null ? null : Math.min(20, r.res.die + r.res.summons), bonus: r.res.bonus + (r.res.after + extra) * R.STEP, target: r.res.target });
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
    const left = v.steps - x.spent;
    const defend = r.mode === "defend";
    const nat = x.die === 20 && !x.summons;
    const face = x.die == null ? "" : `<div class="sh-d20${x.spin ? " is-rolling" : ""}${nat ? " is-nat" : ""}">${D20}<span>${Math.min(20, x.die + x.summons)}</span></div>`;
    const marks = v.ok ? left : v.theirs;
    const mine = z.story.find((s) => s.id === x.sid);
    const extra = x.harder ? 1 : 0;
    const cost = R.costOf(v);
    const sum = x.die == null ? `${R.SKILLS[r.skill].name} at ${sign(x.bonus)} is already enough for ${x.target}.`
      : `${Math.min(20, x.die + x.summons)} and ${sign(x.bonus + x.after * R.STEP)} is ${v.total}, against ${x.target}.`;
    const says = defend
      ? v.ok ? `Nothing gets through.${left ? ` You’ve got ${plural(left, "step")} to use on them.` : ""}` : x.taken ? `It cost you ${esc(x.lost || "nothing")}.` : `That’s ${cost} off your ${R.POOLS[r.threat].name}${v.theirs ? `: 1 for being hit, and ${v.theirs} for how far short it was` : ""}.`
      : v.ok && R.poolFor(r.skill) !== "stamina" ? `It works${left ? `, and takes ${plural(left, "step")} off whatever’s in your way` : ""}. In a fight that’s <span class="sh-dmg">${Math.max(0, R.damageOf(v, extra) - x.spent)}</span> damage. ${tipOf("damage", "damage-r")}`
      : v.ok ? `It works${left ? `, with ${plural(left, "step")} over` : ""}. In a fight that’s <span class="sh-dmg">${Math.max(0, R.damageOf(v, extra) - x.spent)}</span> damage${extra ? ", Harder and all" : ""}${left ? `. Out of one it’s ${plural(left, "step")} off whatever’s in your way` : ""}. ${tipOf("damage", "damage-r")}`
        : v.theirs ? `Your GM gets ${plural(v.theirs, "step")} to use against you.` : "Just a miss, and nothing worse.";
    const cost2 = !defend && x.taken && x.lost ? ` It cost you ${esc(x.lost)}.` : "";
    const aura = x.aura ? `<div class="sh-warn is-aura"><p><b>${x.aura === "20" ? "A natural 20" : "That’s your number"}.</b> ${x.held ? "You’re already holding an Aura, so use it now or give it to a friend." : "You’ve got an Aura."}</p>${x.held ? `<div class="sh-row">${btn("Use it or give it", "aura")}</div>` : ""}</div>` : "";
    const paid = `${x.paid.length ? `You used ${x.paid.map(esc).join(" and ")}.` : ""}${x.who ? ` You called on ${esc(x.who)}.` : ""}`;
    const turn = later(z, v);
    return `<section class="sh-out${v.ok ? "" : " is-bad"}${defend ? " is-defend" : ""}"><h2 class="sr-only">How it went</h2><div class="sh-land">${face}<div><p class="sh-told" tabindex="-1">${esc(mine?.t ?? lineNow())}</p>${mine ? `<button type="button" class="sh-link" ${act("told", { id: x.sid })}>${mine.own || r.words ? "Change the words" : "Say it your way"}</button>` : ""}</div></div>
      ${marks ? `<p class="sh-marks${v.ok ? "" : " is-gm"}" aria-hidden="true">${"<i></i>".repeat(Math.min(12, marks))}</p>` : ""}
      <p class="sh-says">${says}${cost2}</p>${v.ok ? "" : turn}${aura}<p class="sh-hint">${sum} ${paid}</p>
      ${!defend && !v.ok && v.theirs && !x.taken ? `<div class="sh-row">${btn(`Take ${v.theirs} off a pool`, "hit", { n: v.theirs, k: R.poolFor(r.skill) })}</div>` : ""}
      ${v.ok ? `${turn}${spends(z, left)}` : ""}</section>`;
  }
  function resultDock(z) {
    const v = now();
    const owed = r.mode === "defend" && !v.ok && !r.res.taken;
    const n = R.costOf(v);
    return owed ? `<div class="sh-go">${btn(`Lose ${n} ${R.POOLS[r.threat].name}`, "hit-now", { n, k: r.threat }, "primary is-wide")}<div class="sh-both"><button type="button" class="sh-link" ${act("hit", { n, k: r.threat })}>Another pool</button><button type="button" class="sh-link" ${act("r-done")}>It didn’t hit me</button></div></div>`
      : `<div class="sh-go"><div class="sh-both">${btn(r.mode !== "defend" && !v.ok && later(z, v) ? "Leave it there" : "Done", "r-done", {}, !v.ok && later(z, v) ? "is-coming" : "primary")}${btn("Something’s coming at me", "defend", {}, "is-coming")}</div></div>`;
  }

  // What this character can still do once the die's landed.
  function later(z, v) {
    const x = r.res;
    if (x.die == null || x.taken) return "";
    const h = { btn, v, body: R.poolFor(r.skill) === "stamina", canPush: R.canPush(z, r.skill) };
    const out = plugsIn(z).flatMap(([, plug]) => plug.after?.(z, x, h) ?? []);
    if (!out.length) return "";
    return `<div class="sh-do"><h3>${v.ok ? "You can still add to it" : "It’s not over yet"}</h3><ul class="sh-list">${out.map((o) => `<li><div><b>${o.name}</b><small>${o.say}${o.gain && !o.off ? ` It’s ${plural(o.gain, "step")}, and then ${ends(o.gain)}.` : ""}</small></div><div class="sh-row">${o.buttons}</div></li>`).join("")}</ul></div>`;
  }
  const canSpend = (z, left) => spends(z, left).split("<button").slice(1).some((x) => !x.slice(0, x.indexOf(">")).includes(" disabled"));
  // What the steps you've won can buy besides damage.
  function spends(z, left) {
    const out = [];
    for (const p of z.powers) for (const a of R.powerOf(p.key).menu) {
      if (!p.picks.includes(a.key)) continue;
      if (a.steps) out.push([named(z, a), a.text, btn(plural(a.steps, "step"), "r-spend", { k: a.key, n: a.steps }, "", left < a.steps)]);
      if (a.payIn === "steps") for (const b of z.play.bound.filter((q) => q.out)) out.push([`${named(z, a)}, ${esc(b.name)}`, "It acts again straight away.", btn(plural(b.ch, "step"), "r-spend", { k: a.key, n: b.ch, who: b.name }, "", left < b.ch)]);
    }
    if (R.unlocked(z, "oracle", 7)) out.push(["Steps for Focus", "3 steps for 1 Focus back", btn("3 steps", "r-spend", { k: "focus", n: 3 }, "", left < 3 || z.play.pools.focus >= R.poolMax(z, "focus"))]);
    return out.length ? `<div class="sh-do"><h3>Spend your steps</h3><p class="sh-hint">${plural(left, "step")} left. What you don’t spend is damage.</p><ul class="sh-list">${out.map(([a, b, c]) => `<li><div><b>${a}</b><small>${esc(b)}</small></div>${c}</li>`).join("")}</ul></div>` : "";
  }

  // ------------------------------------------------------------ doing it

  // Throwing it: the costs come off, a bond's call is used, and a 20 or your
  // own number gains you an Aura.
  function throwIt(die) {
    const z0 = d.sheet();
    const { n, short, roll } = count(z0);
    const gone = Object.fromEntries(["fury", ...R.POOL_KEYS].map((k) => [k, n[k]]));
    if (short || !r.ch) return;
    const bond = z0.bonds.find((q) => q.id === r.bond);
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
      r.res = { die, summons: 0, after: 0, seen: 0, spent: 0, who: bond?.who ?? "", gone, bonus: roll.bonus, target: roll.target, paid, harder: Boolean(r.add.harder), aura, held, taken: false, spin: die != null };
      note(z);
    }, { say: false });
    d.live.report(r, now());
    r.res.spin = false;
    scrollTo({ top: 0 });
    // Said out loud, for anyone listening to the page.
    d.focus(".sh-told");
  }
  // It's written down as it stands, and again each time something's added.
  const note = (z) => {
    const v = now();
    const n = `${R.SKILLS[r.skill].name}${facesOff()}: ${v.total} against ${r.res.target}`;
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
    "r-back"() { d.tab("roll"); },
    "do-it"() { own(); r = blank(); d.tab("roll"); },
    defend() { own(); r = blank({ mode: "defend" }); d.tab("roll"); },

    "r-line"(el) { moveTo(el.dataset.s); Object.assign(r, { line: el.dataset.t, pick: false }); d.draw(); scrollTo({ top: 0 }); d.focus(".sh-against h3"); },
    "r-skill"(el) { own(); moveTo(el.dataset.s); if (r.mode === "act") Object.assign(r, { line: "", pick: false }); d.draw(); if (r.mode === "act") { scrollTo({ top: 0 }); d.focus(".sh-against h3"); } },
    "r-pick"() { r.pick = !r.pick; d.draw(); },
    "r-threat"(el) { r.threat = el.dataset.k; moveTo(best(d.sheet(), r.threat)); d.draw(); },
    "r-ch"(el) { r.ch = Number(el.dataset.n); d.draw(); },
    "r-push"(el) { r.push = Math.max(0, r.push + Number(el.dataset.by)); d.draw(); },
    "r-rage"(el) { r.fury = Math.max(0, r.fury + Number(el.dataset.by)); d.draw(); },
    "r-to-ch"() { document.querySelector(".sh-against")?.scrollIntoView?.({ block: "center" }); d.focus(".sh-chs button"); },
    "r-more"(el) { r.more = R.clamp(r.more + Number(el.dataset.by), -9, 20); d.draw(); },
    "r-add"(el) { const { k, w } = el.dataset; if (r.add[k] === w) delete r.add[k]; else r.add[k] = w; d.draw(); },
    "r-from"(el) { r.from = el.dataset.k; d.draw(); },
    "r-bond"(el) { r.bond = r.bond === el.dataset.id ? "" : el.dataset.id; d.draw(); },
    "r-open"() { r.open = !r.open; d.draw(); },
    "r-die"() {
      ownDie = !ownDie;
      try { localStorage.setItem(OWN_DIE, ownDie ? "on" : "off"); } catch {}
      d.draw();
      if (ownDie) document.querySelector('[data-form="r-real"] input')?.focus({ preventScroll: true });
    },
    "r-go"() { throwIt(1 + Math.floor(d.random() * 20)); },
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
    "r-fury": () => after("spending Fury", (z) => { if (!R.spendFury(z, 1)) return false; r.res.after += R.furyStep(z); r.res.gone.fury += 1; return true; }),
    "r-stam": () => after("pushing it", (z) => { if (!R.canPush(z, r.skill) || !R.pay(z, "stamina", 1)) return false; r.res.after += 1; r.res.gone.stamina += 1; return true; }),
    "r-summon": (el) => after("spending summons", (z) => { const n = Math.min(Number(el.dataset.n), z.play.summons, R.summonRoom(r.res.die + r.res.summons)); if (n < 1) return false; z.play.summons -= n; r.res.summons += n; return true; }),
    "r-again"() {
      after("rolling it again", (z) => {
        if (!R.POOL_KEYS.every((k) => R.canPay(z, k, 1))) return false;
        for (const k of R.POOL_KEYS) { R.pay(z, k, 1); r.res.gone[k] += 1; }
        const die = 1 + Math.floor(d.random() * 20);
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
        if (k === "focus") R.heal(z, "focus", 1);
        if (k === "call-more") {
          const got = 1 + Math.floor(d.random() * R.summonDie(z));
          z.play.summons += got;
          d.toast(`A ${got}, so ${got === 1 ? "1 more summon" : `${got} more summons`}.`);
        } else if (k !== "focus") r.res.paid.push(el.dataset.who ? `${el.dataset.who} acts again` : R.POWERS.flatMap((p) => p.menu).find((m) => m.key === k)?.name ?? "");
        return true;
      });
    },
    "r-done"() { r = blank(); d.tab("sheet", "top"); },
  };
  const FORM = {
    "r-real"(f) {
      const n = Math.trunc(Number(f.get("n")));
      if (n < 1 || n > 20) return d.toast("A d20 comes up 1 to 20.");
      throwIt(n);
    },
  };

  return {
    view, dock, ACT, FORM,
    withBond(id) { own(); r = blank({ bond: id }); },
    // Answering a telegraph: the challenge and the pool it hits come with it.
    answer(t) { own(); r = blank({ mode: "defend", ch: t.c, tele: t, threat: t.pool ?? "stamina" }); d.tab("roll"); },
    // Words typed on the roll, which nothing's redrawn for.
    words(v) { r.words = String(v).replace(/\s+/g, " ").slice(0, 160); },
    // Something they left half way through, or landed and haven't finished with.
    going(z) {
      own();
      if (r.res) return Boolean((r.mode === "defend" && !now().ok && !r.res.taken) || later(z, now()) || (now().ok && canSpend(z, now().steps - r.res.spent)));
      return Boolean(r.words || r.push || r.fury || r.bond || r.open || r.more || Object.keys(r.add).length);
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
