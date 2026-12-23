// The Roll tab: pick a skill and the challenge, pay for what you're adding,
// and throw the d20 (or type in your own die). Then what it came to, what you
// can still do about it, and the hit if it's one you take. A roll's costs are
// paid the moment it's thrown, since a miss still costs them.
import * as R from "./rules.js";

const D20 = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2.5 43 13.2v21.6L24 45.5 5 34.8V13.2z"/><path d="M24 11.5 35.5 31h-23z" fill="none"/><path d="M24 2.5v9M43 13.2 35.5 31M5 13.2 12.5 31M24 45.5 12.5 31h23zM5 34.8 12.5 31M43 34.8 35.5 31M24 11.5 5 13.2M24 11.5l19 1.7" fill="none" stroke-width="1"/></svg>';
// The berserker's own that go on a roll, paid in Stamina or Fury.
const ON_ROLL = ["ground-slam", "hurl", "charge", "execute"];

export function makeRoll(X) {
  const { d, tipOf, act, btn, step, named, plural, esc } = X;
  const blank = (o = {}) => ({ skill: "", mode: "act", ch: 0, push: 0, add: {}, from: "", more: 0, open: false, bond: "", res: null, tele: null, ...o });
  let r = blank();
  let of = null;
  const own = () => {
    const id = d.id();
    if (of !== id) { of = id; r = blank(); }
    return r;
  };

  // What's been added to this roll, and what each pool pays for it. Steps
  // bought with the skill's pool can come from another at double.
  function costs(z) {
    const pool = R.poolFor(r.skill);
    const n = { off: 0, fury: 0, stamina: 0, focus: 0, resolve: 0, base: r.push };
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
    ...(R.picksIn(z, "berserker") && R.poolFor(r.skill) === "stamina" ? R.powerOf("berserker").menu.filter((x) => ON_ROLL.includes(x.key) && R.hasPick(z, "berserker", x.key)).map((x) => ({ ...x, n: x.pay.either, ways: ["fury", "stamina"], power: true })) : []),
  ];
  const more = () => r.more + (r.open ? 1 : 0) + (r.bond ? 1 : 0);
  const count = (z) => { const c = costs(z); return { ...c, roll: R.rollOf(z, { skill: r.skill, ch: r.ch, push: r.push, off: c.n.off, more: more(), power: c.power, defend: r.mode === "defend" }) }; };

  // ------------------------------------------------------------ drawing it

  function view(ch, z) {
    own();
    if (r.res) return result(z);
    const bond = z.bonds.find((b) => b.id === r.bond);
    if (r.bond && (!bond || !R.callsLeft(bond))) r.bond = "";
    const skills = `<div class="sh-pick" role="group" aria-label="Your skill">${R.GROUPS.flatMap((g) => g.skills.map((s) => `<button type="button" class="is-${g.key}" ${act("r-skill", { s })} aria-pressed="${r.skill === s}">${R.SKILLS[s].name}<small>+${R.bonusOf(z, s)}</small></button>`)).join("")}</div>`;
    const top = `${d.live.pointer(ch, z, { small: true })}<h2 class="sr-only">Your roll</h2><section class="sh-card"><div class="sh-seg" role="group" aria-label="What you’re doing"><button type="button" ${act("r-mode", { m: "act" })} aria-pressed="${r.mode === "act"}">Do something</button><button type="button" ${act("r-mode", { m: "defend" })} aria-pressed="${r.mode === "defend"}">Defend</button></div>
      ${r.tele ? `<div class="sh-warn sh-row"><p><b>${esc(r.tele.who)}</b> ${esc(r.tele.what)}</p></div>` : ""}
      ${r.mode === "defend" ? '<p class="sh-hint sh-row">Defending doesn’t use your action. Use whatever skill fits, like Agility to dodge, Endure to take it or Presence to stare it down.</p>' : ""}${skills}
      <div class="sh-h sh-row"><div><h3>Challenge</h3>${tipOf("challenge")}</div>${r.ch ? `<small class="sh-hint">Target ${R.targetOf(r.ch)}</small>` : ""}</div>
      <div class="sh-chs" role="group" aria-label="Challenge">${Array.from({ length: R.MAX_CHALLENGE }, (_, i) => `<button type="button" ${act("r-ch", { n: i + 1 })} aria-pressed="${r.ch === i + 1}">${i + 1}</button>`).join("")}</div>${foesFor(ch)}</section>`;
    if (!r.skill) return top;
    const { n, pool, from, short, roll } = count(z);
    const can = R.canPush(z, r.skill);
    const list = adds(z);
    const says = [r.push ? `+${r.push * R.STEP}` : "", ...list.filter((x) => r.add[x.key]).map((x) => z.names[x.key] || x.name), bond ? `${bond.who}` : "", r.open ? "Opened up" : "", r.more ? `${r.more > 0 ? "+" : "−"}${Math.abs(r.more) * R.STEP}` : ""].filter(Boolean).join(", ");
    const calls = z.bonds.filter((b) => R.callsLeft(b) > 0);
    const extra = `<section class="sh-card is-fold"><details data-open="r-add"${d.isOpen("r-add") ? " open" : ""}><summary>Add to it <small>${esc(says) || "Push it up, hit harder, call on a bond"}</small></summary>
      <div class="sh-line"><div>Push it up ${tipOf("push")}</div>${step(r.push, "r-push", {}, { hi: can ? 20 : 0, name: "Steps pushed" })}</div>
      ${can ? "" : '<p class="sh-hint">Your Stamina’s on 0, so you can’t push a physical action.</p>'}
      <h3 class="sh-row">Abilities ${tipOf("paying")}</h3><ul class="sh-list">${list.map((x) => `<li class="sh-abil"><h3>${named(z, x)}</h3><p>${esc(x.text)}</p><div class="sh-seg" role="group" aria-label="${esc(x.name)}">${x.ways.map((w) => `<button type="button" ${act("r-add", { k: x.key, w })} aria-pressed="${r.add[x.key] === w}"${w !== "fury" && !can ? " disabled" : ""}>${{ pool: `${x.n} ${R.POOLS[pool].name}`, off: `−${x.n * R.STEP} on the roll`, fury: `${x.n} Fury`, stamina: `${x.n} Stamina` }[w]}</button>`).join("")}</div></li>`).join("")}</ul>
      ${n.base ? `<h3 class="sh-row">Pay from ${tipOf("will")}</h3><div class="sh-seg" role="group" aria-label="Which pool pays">${R.POOL_KEYS.map((k) => `<button type="button" ${act("r-from", { k })} aria-pressed="${from === k}">${n.base * (k === pool ? 1 : 2)} ${R.POOLS[k].name}</button>`).join("")}</div>` : ""}
      ${calls.length ? `<h3 class="sh-row">Call on a bond ${tipOf("level", "level-r")}</h3><label class="sr-only" for="r-bond">Which bond</label><select id="r-bond" data-in="r-bond"><option value="">No</option>${calls.map((b) => `<option value="${esc(b.id)}"${r.bond === b.id ? " selected" : ""}>${esc(b.who)}, ${R.callsLeft(b)} left</option>`).join("")}</select>` : ""}
      <div class="sh-row"><button type="button" class="button is-wide" ${act("r-open")} aria-pressed="${r.open}">${r.open ? "✓ " : ""}A friend opened them up, +3</button></div>
      <div class="sh-line"><div>Steps from anywhere else ${tipOf("help")}</div>${step(r.more, "r-more", {}, { lo: -9, hi: 20, name: "Steps from anywhere else" })}</div></details></section>`;
    const spend = [n.fury ? `${n.fury} Fury` : "", ...R.POOL_KEYS.map((k) => (n[k] ? `${n[k]} ${R.POOLS[k].name}` : ""))].filter(Boolean).join(" and ");
    const need = roll.need;
    const sum = !r.ch ? `<div class="sh-sum"><b>${R.SKILLS[r.skill].name} at ${sign(roll.bonus)}</b><small>Now pick the challenge.</small></div>`
      : `<div class="sh-sum"><b>${R.SKILLS[r.skill].name} at ${sign(roll.bonus)} against ${roll.target}</b><small>${roll.parts.map(([a, x]) => `${esc(a)} ${sign(x)}`).join(" · ")}</small><small>${roll.sure ? "You’re already there, so you don’t roll." : need > 20 ? "Even a 20 won’t get there. Add something, or find another way." : `You need ${need === 20 ? "a 20" : `${need === 8 || need === 11 || need === 18 ? "an" : "a"} ${need} or more`}.`}${spend ? ` It costs ${spend}, hit or miss.` : ""}</small></div>`;
    const bad = short ? `<div class="sh-warn"><p>You haven’t got the ${short === "fury" ? "Fury" : R.POOLS[short].name} for that. Pay from another pool, or take something off.</p></div>` : "";
    const go = !r.ch ? "" : roll.sure ? `<div class="sh-row">${btn("You just do it", "r-sure", {}, "primary is-wide", Boolean(short))}</div>`
      : `<div class="sh-row">${btn("Roll the d20", "r-go", {}, "primary is-wide", Boolean(short))}</div><form class="sh-add" data-form="r-real"><input name="n" type="number" inputmode="numeric" min="1" max="20" aria-label="What your own d20 came up" placeholder="Or type in your own d20"${short ? " disabled" : ""}><button class="button"${short ? " disabled" : ""}>Use it</button></form>`;
    return `${top}${extra}<section class="sh-card">${sum}${bad}${go}</section>`;
  }
  // The foes the GM's put up, a tap each to roll against.
  function foesFor(ch) {
    const list = d.live.foes(ch);
    return list.length ? `<div class="sh-row sh-foepick" role="group" aria-label="Against">${list.map((f) => btn(`${esc(f.name)} <small>${f.c}</small>`, "r-ch", { n: f.c })).join("")}</div>` : "";
  }
  const sign = (n) => (n < 0 ? `−${-n}` : `+${n}`);

  // The roll as it stands now, with every step bought after the die landed.
  const now = () => R.resultOf({ die: r.res.die == null ? null : Math.min(20, r.res.die + r.res.summons), bonus: r.res.bonus + r.res.after * R.STEP, target: r.res.target });

  function result(z) {
    const x = r.res;
    const v = now();
    const left = v.steps - x.spent;
    const nat = x.die === 20 && !x.summons;
    const face = x.die == null ? "" : `<div class="sh-d20${x.spin ? " is-rolling" : ""}${nat ? " is-nat" : ""}">${D20}<span>${Math.min(20, x.die + x.summons)}</span></div>`;
    x.spin = false;
    const line = x.die == null ? `${R.SKILLS[r.skill].name} at ${sign(x.bonus)} is already enough for ${x.target}.`
      : `${Math.min(20, x.die + x.summons)} and ${sign(x.bonus + x.after * R.STEP)} is ${v.total}, against ${x.target}. ${v.over === 0 ? "Exactly on it." : `${v.over > 0 ? "Over" : "Under"} by ${Math.abs(v.over)}.`}`;
    const verdict = v.ok ? (v.steps ? `It works, with ${plural(v.steps, "step")}` : "It works") : v.theirs ? `It doesn’t work, and the GM gets ${plural(v.theirs, "step")}` : "It doesn’t work";
    const gains = x.aura ? `<div class="sh-warn"><p><b>${x.aura === "20" ? "A natural 20" : "That’s your number"}.</b> ${x.held ? "You’re already holding an Aura, so use it now or give it to a friend." : "You’ve got an Aura."}</p>${x.held ? `<div class="sh-row">${btn("Use it or give it", "aura")}</div>` : ""}</div>` : "";
    const defend = r.mode === "defend";
    const extra = x.harder ? 1 : 0;
    const dmg = R.damageOf(v, extra) - x.spent;
    const cost = R.costOf(v);
    let what = "";
    if (defend) {
      what = v.ok ? `<p>Nothing gets through.${left ? ` You’ve got ${plural(left, "step")} to spend on them.` : ""}</p>`
        : x.taken ? "<p>You’ve taken it.</p>" : `<p>That’s <span class="sh-dmg">${cost}</span> off ${r.tele?.pool ? `your ${R.POOLS[r.tele.pool].name}` : "the pool the threat fits"}. ${tipOf("hit", "hit-r")}</p><div class="sh-row">${btn(`Take ${cost}`, "hit", { n: cost, k: r.tele?.pool ?? "stamina" }, "primary")}</div>`;
    } else if (v.ok) {
      what = `<p>In a fight that’s <span class="sh-dmg">${Math.max(0, dmg)}</span> damage${extra ? ", Harder and all" : ""}. ${tipOf("damage", "damage-r")}</p>`;
    } else if (v.theirs) {
      what = `<p>Your GM spends ${v.theirs === 1 ? "it" : "them"} against you.</p>${x.taken ? "" : `<div class="sh-row">${btn("It’s coming off a pool", "hit", { n: v.theirs, k: R.poolFor(r.skill) })}</div>`}`;
    }
    const used = x.paid.length ? `<p class="sh-hint">${v.ok ? "Paid for: " : "Paid and gone: "}${x.paid.map(esc).join(", ")}.</p>` : "";
    return `<section class="sh-card sh-roll"><h2 class="sr-only">How it went</h2>${face}<p class="sh-verdict${v.ok ? "" : " is-bad"}">${verdict}</p><p class="sh-hint">${line}</p>${gains}${what}${used}${nudges(z, v)}${v.ok ? spends(z, left) : ""}
      <div class="sh-row is-even">${btn("Done", "r-done", {}, defend && !v.ok && !x.taken ? "" : "primary")}</div></section>`;
  }

  // What this character can still do once the die's landed.
  function nudges(z, v) {
    const x = r.res;
    if (x.die == null || x.taken) return "";
    const body = R.poolFor(r.skill) === "stamina";
    const out = [];
    const per = R.furyStep(z);
    // Foresight's once a roll, and Deeper sight's a second Focus on top of it.
    if (R.unlocked(z, "oracle", 1) && !x.seen) out.push(["Foresight", "2 steps for 1 Focus, once a roll", btn("1 Focus, +6", "r-foresight", {}, "", !R.canPay(z, "focus", 1))]);
    if (x.seen === 1 && R.hasPick(z, "oracle", "deeper-sight")) out.push(["Deeper sight", "1 more step for a 2nd Focus", btn("1 Focus, +3", "r-foresight", {}, "", !R.canPay(z, "focus", 1))]);
    if (R.unlocked(z, "berserker", 1) && body) {
      out.push(["Fury", `${plural(per, "step")} for each 1`, btn(`1 Fury, +${per * 3}`, "r-fury", {}, "", z.play.fury < 1)]);
      out.push(["Push", "1 step, and it’s 1 Fury back", btn("1 Stamina, +3", "r-stam", {}, "", !R.canPay(z, "stamina", 1) || !R.canPush(z, r.skill))]);
    }
    const room = R.summonRoom(x.die + x.summons);
    if (z.play.summons && room > 0) {
      const next = v.over < 0 ? -v.over : R.STEP - (v.over % R.STEP);
      const can = Math.min(room, z.play.summons);
      out.push(["Summons", `You’ve got ${z.play.summons}. Each one’s 1 on the die, up to 20.`, `${next <= can ? btn(`Spend ${next}`, "r-summon", { n: next }) : ""}${btn("Spend 1", "r-summon", { n: 1 })}`]);
    }
    if (R.unlocked(z, "oracle", 5)) out.push(["Roll it again", "1 from each pool", btn("Reroll", "r-again", {}, "", !R.POOL_KEYS.every((k) => R.canPay(z, k, 1)))]);
    if (!out.length) return "";
    return `<div class="sh-do"><h3>Before it’s settled</h3><ul class="sh-list">${out.map(([a, b, c]) => `<li><div><b>${a}</b><small>${b}</small></div><div class="sh-row">${c}</div></li>`).join("")}</ul></div>`;
  }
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
    if (short || !r.ch) return;
    const paid = adds(z0).filter((x) => r.add[x.key]).map((x) => z0.names[x.key] || x.name);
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
      r.res = { die, summons: 0, after: 0, seen: 0, spent: 0, bonus: roll.bonus, target: roll.target, paid, harder: Boolean(r.add.harder), aura, held, taken: false, spin: die != null };
      note(z);
    }, { say: false });
    d.live.report(r, now());
    scrollTo({ top: 0 });
  }
  const note = (z) => {
    const v = now();
    const t = `${R.SKILLS[r.skill].name}${r.res.die == null ? "" : `, rolled ${r.res.die}`}: ${v.total} against ${r.res.target}, ${v.ok ? (v.steps ? `${plural(v.steps, "step")} over` : "made it") : v.theirs ? `${plural(v.theirs, "step")} under` : "just missed"}`;
    if (r.res.logged) z.play.log[0] = { t, n: "" };
    else z.play.log = [{ t, n: "" }, ...z.play.log].slice(0, R.MOST.log);
    r.res.logged = true;
  };
  // Something bought after the die landed.
  const after = (label, fn) => {
    d.change(label, (z) => {
      if (fn(z) === false) return "";
      note(z);
      return null;
    }, { say: "own" });
    d.live.report(r, now());
  };

  const ACT = {
    "roll-skill"(el) { own(); r = blank({ skill: el.dataset.s, ch: r.ch }); d.tab("roll"); },
    "r-skill"(el) { own(); if (R.poolFor(el.dataset.s) !== R.poolFor(r.skill || el.dataset.s)) Object.assign(r, { from: "", push: 0, add: {} }); r.skill = el.dataset.s; d.draw(); },
    "r-mode"(el) { own(); r.mode = el.dataset.m; if (r.mode === "act") r.tele = null; d.draw(); },
    "r-ch"(el) { r.ch = Number(el.dataset.n); d.draw(); },
    "r-push"(el) { r.push = Math.max(0, r.push + Number(el.dataset.by)); d.draw(); },
    "r-more"(el) { r.more = R.clamp(r.more + Number(el.dataset.by), -9, 20); d.draw(); },
    "r-add"(el) { const { k, w } = el.dataset; if (r.add[k] === w) delete r.add[k]; else r.add[k] = w; d.draw(); },
    "r-from"(el) { r.from = el.dataset.k; d.draw(); },
    "r-open"() { r.open = !r.open; d.draw(); },
    "r-go"() { throwIt(1 + Math.floor(d.random() * 20)); },
    "r-sure"() { throwIt(null); },
    "r-foresight": () => after("Foresight", (z) => {
      const n = r.res.seen;
      if (n > 1 || (n && !R.hasPick(z, "oracle", "deeper-sight")) || !R.pay(z, "focus", 1)) return false;
      r.res.after += n ? 1 : 2;
      r.res.seen = n + 1;
      return true;
    }),
    "r-fury": () => after("spending Fury", (z) => { if (!R.spendFury(z, 1)) return false; r.res.after += R.furyStep(z); return true; }),
    "r-stam": () => after("pushing it", (z) => { if (!R.pay(z, "stamina", 1)) return false; r.res.after += 1; return true; }),
    "r-summon": (el) => after("spending summons", (z) => { const n = Math.min(Number(el.dataset.n), z.play.summons, R.summonRoom(r.res.die + r.res.summons)); if (n < 1) return false; z.play.summons -= n; r.res.summons += n; return true; }),
    "r-again"() {
      after("rolling it again", (z) => {
        if (!R.POOL_KEYS.every((k) => R.canPay(z, k, 1))) return false;
        for (const k of R.POOL_KEYS) R.pay(z, k, 1);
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
    "r-done"() { r = blank(); d.draw(); scrollTo({ top: 0 }); },
  };
  const FORM = {
    "r-real"(f) {
      const n = Math.trunc(Number(f.get("n")));
      if (n < 1 || n > 20) return d.toast("A d20 comes up 1 to 20.");
      throwIt(n);
    },
  };

  return {
    view, ACT, FORM,
    withBond(id) { own(); r = blank({ bond: id, skill: r.skill, ch: r.ch }); d.open_("r-add"); },
    // Answering a telegraph: the challenge comes with it.
    answer(t) { own(); r = blank({ mode: "defend", ch: t.c, tele: t }); d.tab("roll"); },
    setBond(id) { r.bond = id; d.draw(); },
    hitTaken() { if (r.res) r.res.taken = true; },
    // What Undo puts back, since a roll's on the screen and not on the sheet.
    keep: () => structuredClone(r),
    now: () => now(),
    put(was) { r = was ?? blank(); },
    clear() { r = blank(); },
  };
}
