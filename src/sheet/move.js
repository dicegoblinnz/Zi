// Moving a character from the old rules onto the new sheet (24 Dec 2026).
//
// Every character saved before then has the old rules' build and state, or,
// for one of the crew, just its state (old-crew.json is the sheet it was read
// from), or it's a December sheet from /fresh/ (zi-fresh). moved() reads any
// of them and gives back a new sheet, and never changes what it's given: the
// old build and state stay on the character for good, so nothing can be lost
// and it can always be done again. What has no place on the new sheet is kept
// under `old`, word for word, for the player to read.
//
// It reads leniently: a save can be from before Roots, from stacking or from
// the last version, and some fields only exist in some of them.
import { POOL_KEYS, SKILL_KEYS, START_PERMS, normal, permCount, poolMax, text } from "./rules.js";
import { ROOT_SKILLS, firstPlace, place } from "./place.js";
import OLD_CREW from "./old-crew.json" with { type: "json" };

const list = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
// Words that were a string in one version and { text } or { name } in another.
const said = (v, max = 1000) => text(typeof v === "string" ? v : v?.text ?? v?.name, max);
const lines = (v) => String(typeof v === "string" ? v : "").split("\n").map((x) => text(x, 300)).filter(Boolean);

// The archetypes that are the same idea in the new rules.
export const SAME_POWER = { Summoner: "summoner", Oracle: "oracle", Seer: "oracle", Shifter: "shifter" };

// A set action from before Roots, and the Root it was mostly used with.
const ACTION_ROOT = { Fight: "Body", Move: "Body", Sneak: "Body", Endure: "Body", Study: "Mind", Notice: "Mind", Make: "Mind", Talk: "Soul", Command: "Soul", Channel: "Soul" };

// ---------------------------------------------------------------- reading them

// The old sheet as plain lists, whichever version it was saved by.
function readOld(ch) {
  const b = obj(ch.build);
  const s = obj(ch.state);
  const own = Object.keys(b).length > 0;
  const crew = !own && Object.hasOwn(OLD_CREW, ch.crew) ? OLD_CREW[ch.crew] : null;
  const from = crew ?? b;
  const out = { titles: [], archs: [], items: [], carried: [], attuned: [], threads: [], kept: [], keepsake: said(from.keepsake, 300), trouble: list(from.trouble).map((t) => said(t, 300)).filter(Boolean), about: said(from.blurb, 300), pronoun: said(b.pronoun, 20), aspiration: said(s.aspText, 300) || said(from.aspiration, 300) };

  // The archetypes, by name, with the abilities they had.
  const names = list(from.archs).map((a) => said(a, 40));
  names.forEach((name, i) => {
    const have = crew ? from.archs[i].have : list(from.have)[i] ?? from.archs[i]?.have;
    if (name) out.archs.push({ name, have: list(have).map((x) => said(x, 80)).filter(Boolean) });
  });
  for (const t of list(from.titles)) {
    const perms = list(t?.perms ?? t?.permissions).map((p) => {
      const on = list(p?.on).map((a) => ACTION_ROOT[a]).find(Boolean);
      return { text: said(p, 200), root: ROOT_SKILLS[p?.root] ? p.root : on ?? "" };
    }).filter((p) => p.text);
    if (said(t) || perms.length) out.titles.push({ text: said(t, 200), perms });
    // Before Roots, an archetype sat on a Title.
    const arch = said(t?.arch, 40);
    if (arch) out.archs.push({ name: arch, have: [] });
  }
  for (const x of list(from.items)) if (said(x)) out.items.push({ t: said(x, 120), note: "" });
  for (const x of [...list(from.equipment), ...list(from.utility)]) if (said(x)) out.items.push({ t: said(x, 120), note: "" });
  out.carried.push(...lines(from.bag));
  // Where the old builder put those when it moved a build on, and clothes from
  // before it had armour.
  const extra = [...list(obj(from.carried).utility), ...list(obj(from.carried).bag), from.clothes].map((x) => said(x, 200)).filter(Boolean);
  out.carried.push(...extra);
  for (const a of list(from.attuned)) {
    if (!said(a)) continue;
    const awk = list(a?.awk ?? a?.awakenings ?? a?.perms).map((w) => (w?.name && w?.text ? `${text(w.name, 120)}: ${text(w.text, 400)}` : said(w, 400))).filter(Boolean);
    out.attuned.push({ name: said(a, 120), stage: said(a?.stage, 20), catch: said(a?.catch, 200), burden: said(a?.burden, 200), awk });
  }
  // One that's snapped isn't between them any more, so it's kept and not a bond.
  const snapped = new Set(Object.entries(obj(s.threads)).filter(([, v]) => v === "snapped").map(([k]) => plain(k)));
  const thread = (person, words, kind) => {
    if (snapped.has(plain(`${person}|${words}`))) out.kept.push(["Snapped threads", [person, words].filter(Boolean).join(": ")]);
    else out.threads.push({ person, text: words, kind: kind === "hostile" ? "hostile" : "bond" });
  };
  for (const t of list(from.threads)) if (said(t?.person) || said(t)) thread(said(t?.person, 80), said(t, 300), t?.kind);
  for (const x of list(from.traits)) if (said(x)) out.kept.push(["Traits", [said(x), said(x?.own)].filter(Boolean).join(" ")]);
  for (const q of list(from.connect)) if (said(q, 400)) out.kept.push(["Connections", said(q, 400)]);

  // What they grew in downtime, in order, the way the old sheet added it.
  for (const x of list(s.grown)) {
    if (!x || typeof x !== "object") continue;
    const t = out.titles[Number(x.t)];
    const words = said(x.text, 200);
    const root = ROOT_SKILLS[x.root] ? x.root : "";
    if (x.k === "perm" && words) {
      if (t) t.perms.push({ text: words, root });
      else out.titles.push({ text: "", perms: [{ text: words, root }] });
    } else if (x.k === "swap" && words) {
      if (t?.perms[Number(x.j)]) t.perms[Number(x.j)] = { text: words, root };
      else if (t) t.perms.push({ text: words, root });
    } else if (x.k === "title" && words) {
      const p = said(x.perm, 200);
      out.titles.push({ text: words, perms: p ? [{ text: p, root: ROOT_SKILLS[x.perm.root] ? x.perm.root : "" }] : [] });
    } else if (x.k === "arch" && said(x.arch, 40)) out.archs.push({ name: said(x.arch, 40), have: list(x.have).map((y) => said(y, 80)).filter(Boolean) });
    else if (x.k === "ability" && said(x.name, 80)) (out.archs[Number(x.a)]?.have ?? []).push(said(x.name, 80));
    else if (x.k === "thread" && words) thread(said(x.person, 80), words, x.kind);
    else if (x.k === "item" && said(x.name, 120)) out.items.push({ t: said(x.name, 120), note: "" });
    else if (x.k === "attune" && said(x.name, 120)) out.attuned.push({ name: said(x.name, 120), stage: "Awakened", catch: "", burden: "", awk: x.awk ? [[said(x.awk.name, 120), text(x.awk.text, 400)].filter(Boolean).join(": ")].filter(Boolean) : [] });
    else if (x.k === "awk" && said(x.name, 120)) {
      const a = out.attuned[Number(x.a) || 0];
      const w = [said(x.name, 120), text(x.text, 400)].filter(Boolean).join(": ");
      if (a) a.awk.push(w);
      else out.kept.push(["Awakenings", w]);
    } else if (x.k === "stage" && out.attuned[Number(x.a) || 0]) {
      const a = out.attuned[Number(x.a) || 0];
      a.stage = said(x.to, 20) || a.stage;
      a.catch = said(x.catch, 200) || a.catch;
      a.burden = said(x.burden, 200) || a.burden;
    } else if (words || said(x.name, 200)) out.kept.push(["Grown in downtime", words || said(x.name, 200)]);
  }
  // What they'd grown before the Roots change and hadn't put back yet. Which
  // Title it was on may have moved since, so it's only ever added.
  for (const x of list(s.before)) {
    const words = said(x?.text, 200) || said(x?.name, 200);
    if (!words) continue;
    extra.push(words, said(x.perm, 200));
    if (x.k === "perm" || x.k === "swap") out.titles.push({ text: "", perms: [{ text: words, root: "" }] });
    else if (x.k === "title") {
      out.titles.push({ text: words, perms: said(x.perm, 200) ? [{ text: said(x.perm, 200), root: "" }] : [] });
      if (said(x.arch, 40)) out.archs.push({ name: said(x.arch, 40), have: [] });
    } else out.kept.push(["Grown in downtime", words]);
  }
  for (const x of list(s.picked)) if (said(x, 200)) out.carried.push(said(x, 200));
  for (const x of list(s.res)) if (said(x, 200)) out.carried.push(said(x, 200));
  const scars = Array.isArray(s.scars) ? s.scars : Object.values(obj(s.scars)).flatMap(list);
  for (const x of scars) if (said(x, 300)) out.kept.push(["Scars", said(x, 300)]);
  for (const x of list(s.catches)) if (said(x, 200)) out.kept.push(["From the old Hurt track", said(x, 200)]);
  // Broken things aren't on them any more. The second of two with the same
  // name was saved as "name|2".
  const met = {};
  const broken = new Set(Object.entries(obj(s.crossed)).filter(([, v]) => v).map(([k]) => plain(k.slice(k.indexOf("|") + 1))));
  for (const key of ["items", "carried"]) {
    const name = (x) => (typeof x === "string" ? x : x.t);
    out[key] = out[key].filter((x) => {
      const k = plain(name(x));
      met[k] = (met[k] ?? 0) + 1;
      if (!broken.has(met[k] > 1 ? `${k}|${met[k]}` : k)) return true;
      out.kept.push(["Broken things", name(x)]);
      return false;
    });
  }
  for (const x of list(s.conditions)) if (said(x, 80)) out.kept.push(["Conditions", said(x, 80)]);
  // Before Roots, what crossed out threads and trouble changed in play.
  for (const x of list(s.trouble)) if (said(x, 300)) out.trouble.push(said(x, 300));
  // What a sheet saved in the first few hours of 24 Dec hasn't got.
  const late = ["Grown in downtime", "From the old Hurt track"];
  return { ...out, extra: [...extra, ...out.kept.filter(([h]) => late.includes(h)).map(([, t]) => t)].filter(Boolean), notes: typeof s.notes === "string" ? s.notes : "", dead: s.dead ? (s.retired ? "retired" : "died") : "" };
}

const plain = (t) => t.toLowerCase().replace(/'/g, "’").replace(/[.]$/, "");
const same = (a, b) => plain(a) === plain(b);
const uniq = (xs, by = (x) => x) => xs.filter((x, i) => xs.findIndex((y) => same(by(y), by(x))) === i);

// FNV-1a over what was read, so a change made on a phone still running the
// old page can be told apart and moved again.
function sigOf(v) {
  const s = JSON.stringify(v ?? null);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
export const sigFor = (ch) => sigOf([ch.crew, ch.build ?? null, obj(ch.state).grown ?? null, obj(ch.state).notes ?? null, obj(ch.state).aspText ?? null, obj(ch.state).picked ?? null, obj(ch.state).scars ?? null, obj(ch.state).before ?? null, obj(ch.state).threads ?? null, obj(ch.state).crossed ?? null]);

// ---------------------------------------------------------------- the move

// The new sheet for a character from the old rules.
export function moved(ch, put = place) {
  const o = readOld(ch);
  const z = { v: 1, power: 1, perms: Object.fromEntries(SKILL_KEYS.map((k) => [k, []])), powers: [], bonds: [], items: [], old: [], play: {} };
  const old = new Map();
  const keep = (head, ...ls) => {
    const got = ls.flat().map((x) => text(x, 1000)).filter(Boolean);
    if (got.length) old.set(head, [...(old.get(head) ?? []), ...got]);
  };

  // The first Title's the concept, and any others are kept.
  const titles = o.titles.map((t) => t.text).filter(Boolean);
  z.concept = titles[0] || o.about || "";
  z.about = [o.pronoun, o.about && !same(o.about, z.concept) ? o.about : ""].filter(Boolean).join(". ");
  if (titles.length > 1) keep("Other Titles", titles.slice(1));

  const counts = {};
  for (const p of uniq(o.titles.flatMap((t) => t.perms), (x) => x.text)) {
    const s = put(p.text, p.root, counts);
    counts[s] = (counts[s] ?? 0) + 1;
    z.perms[s].push(p.text);
  }

  const archs = [];
  for (const a of o.archs) {
    const had = archs.find((x) => x.name === a.name);
    if (had) had.have = uniq([...had.have, ...a.have]);
    else archs.push({ name: a.name, have: [...a.have] });
  }
  for (const a of archs) {
    const key = SAME_POWER[a.name];
    if (key && !z.powers.some((p) => p.key === key)) z.powers.push({ key, picks: [] });
    keep("Archetypes", a.have.length ? `${a.name}: ${a.have.join(", ")}` : a.name);
  }

  for (const x of uniq(o.items, (i) => i.t)) z.items.push(x);
  for (const a of o.attuned) {
    // Its awakenings by name. What they did was in the old rules' numbers, so
    // that's kept with the old sheet and not on the item.
    const note = a.awk.map((w) => w.split(": ")[0]).join(", ").slice(0, 600);
    const bare = (t) => plain(t).replace(/^(an?|the|her|his|their|my) /, "");
    const had = z.items.find((x) => bare(x.t) === bare(a.name));
    if (had) had.note = note;
    else z.items.push({ t: a.name, note });
    keep("Attuned things", [[a.name, a.stage].filter(Boolean).join(", "), ...a.awk].join(". "), a.catch ? `${a.name}’s Catch: ${a.catch}` : "", a.burden ? `${a.name}’s Burden: ${a.burden}` : "");
  }
  if (o.keepsake) z.items.push({ t: o.keepsake, note: "Keepsake" });
  for (const t of uniq(o.carried)) if (!z.items.some((x) => same(x.t, t))) z.items.push({ t, note: "" });
  // More than the sheet lists goes with the rest, never over the side.
  if (z.items.length > 60) keep("More things", z.items.splice(60).map((x) => [x.t, x.note].filter(Boolean).join(": ")));

  // Threads are bonds: a bond's a line of yours, a hostile one's theirs.
  for (const t of o.threads) {
    const who = t.person || "Someone";
    let b = z.bonds.find((x) => same(x.who, who));
    if (!b) z.bonds.push((b = { id: `b${z.bonds.length + 1}`, who, yours: [], theirs: [], used: 0 }));
    const side = t.kind === "hostile" ? b.theirs : b.yours;
    if (t.text && !side.some((x) => same(x, t.text))) side.push(t.text);
  }

  z.aspiration = o.aspiration;
  keep("Trouble", uniq(o.trouble));
  for (const [head, line] of o.kept) keep(head, line);
  if (o.dead) keep("In play", `${o.dead === "died" ? "Died" : "Retired"} in play.`);
  z.notes = o.notes;
  z.old = [...old].map(([head, ls]) => ({ head, lines: ls }));

  const todo = [];
  const n = SKILL_KEYS.reduce((k, s) => k + z.perms[s].length, 0);
  if (n) todo.push({ k: "skills" });
  if (n > START_PERMS) todo.push({ k: "many" });
  if (!z.powers.length && archs.length) todo.push({ k: "power", say: archs.map((a) => a.name).join(" and ") });
  if (z.powers.length) todo.push({ k: "picks" });
  todo.push({ k: "vice" });
  if (z.bonds.length) todo.push({ k: "bonds" });
  z.moved = { sig: sigFor(ch), from: "old", todo, placed: 2 };
  return normal(z);
}

// A December sheet from /fresh/. Its nine skills had other names.
const FRESH_SKILL = { Fight: "might", Move: "agility", Endure: "endure", Know: "reason", Notice: "perceive", Make: "reason", Sway: "presence", Command: "presence", Guile: "insight" };
const FRESH_POWER = { summoner: "summoner", shifter: "shifter", seer: "oracle" };
export function movedFresh(f) {
  const c = obj(f);
  const p = obj(c.play);
  const perms = Object.fromEntries(SKILL_KEYS.map((k) => [k, []]));
  for (const [s, to] of Object.entries(FRESH_SKILL)) for (const t of list(obj(c.perms)[s])) if (said(t)) perms[to].push(said(t, 200));
  const old = [];
  const keep = (head, ls) => {
    const got = ls.map((x) => text(x, 1000)).filter(Boolean);
    if (got.length) old.push({ head, lines: got });
  };
  const arch = said(c.arch, 40);
  const key = FRESH_POWER[arch];
  if (arch) keep("Archetype", [arch.charAt(0).toUpperCase() + arch.slice(1)]);
  keep("Secrets and hidden wants", list(c.wants).map((x) => said(x, 400)));
  keep("Forms", list(c.forms).map((x) => (said(x) ? [said(x), list(x?.perms).map((y) => said(y?.t)).filter(Boolean).join(", ")].filter(Boolean).join(": ") : "")));
  if (said(obj(c.rig).name)) keep("Rig", [[said(c.rig.name), said(c.rig.does, 400)].filter(Boolean).join(": ")]);
  for (const [head, k] of [["Secrets", "secrets"], ["Debts", "debts"], ["Rumours", "rumours"], ["Traps", "traps"], ["Studies", "studies"]]) keep(head, list(p[k]).map((x) => (typeof x === "string" ? x : ["who", "name", "t", "text", "what", "about"].map((y) => said(x?.[y], 300)).filter(Boolean).join(": "))));
  const todo = [{ k: "skills" }, ...(key ? [{ k: "picks" }] : arch ? [{ k: "power", say: old[0].lines[0] }] : []), { k: "drives" }];
  return normal({
    concept: said(c.concept, 200), about: said(c.player, 60) ? `Played by ${said(c.player, 60)}` : "", power: 1, perms,
    powers: key ? [{ key, picks: [] }] : [],
    items: list(c.items).map((x) => ({ t: said(x, 120), note: "" })),
    notes: typeof p.notes === "string" ? p.notes : "",
    old, moved: { sig: "", from: "fresh", todo }, play: {},
  });
}
// December's sheets were in a list of their own, only ever on the phone. Each
// one joins the others once, under an id worked out from its own, and the old
// list's left where it was.
export function takeFresh(raw, have, took = []) {
  const out = [];
  for (const f of list(obj(raw).list)) {
    const from = said(f?.id, 60);
    if (!from || took.includes(from)) continue;
    const id = `own-f${sigOf(from)}`;
    if (have.has(id)) continue;
    const z = movedFresh(f);
    const empty = !said(f.name) && !z.concept && !permCount(z) && !z.items.length && !z.notes;
    if (!empty) out.push({ from, ch: { id, crew: "own", name: said(f.name, 80), made: new Date(Number(f.at) || Date.now()).toISOString(), hash: "own", z, fresh: f } });
  }
  return out;
}

// The sheet a saved character plays from: its own new one, or the old one
// moved across. A character that's been moved but never touched since is moved
// again if a phone on the old page changed it. It's always a fresh copy, so
// whoever asked can change it without changing what the next one gets.
const seen = new WeakMap();
// For a few hours on 24 Dec permissions were placed by a plainer guess. A
// sheet saved then gets the better places, but only where every permission's
// still exactly where that guess put it and they haven't been ticked off as
// checked. Anything the player's moved, added or taken off stays theirs.
function placedAgain(ch, z) {
  if (z.moved?.from !== "old" || z.moved.placed === 2) return z;
  z.moved.placed = 2;
  // The first go also left out a few things only some old saves have, so
  // they're added to what's kept.
  const all = plain(JSON.stringify(z));
  const missed = uniq(readOld(ch).extra).filter((x) => !all.includes(plain(JSON.stringify(x).slice(1, -1))));
  if (missed.length) z.old.push({ head: "Also on the old sheet", lines: missed });
  if (!z.moved.todo.some((x) => x.k === "skills")) return z;
  const was = moved(ch, firstPlace);
  if (JSON.stringify(was.perms) !== JSON.stringify(z.perms)) return z;
  const full = POOL_KEYS.filter((k) => z.play.pools[k] === poolMax(z, k));
  z.perms = moved(ch).perms;
  for (const k of full) z.play.pools[k] = poolMax(z, k);
  return normal(z);
}
// The first characters moved across lost their pronouns, so one that's nowhere
// on the sheet goes with the rest of what's kept from the old one.
function withPronouns(ch, z) {
  const p = z.moved ? said(obj(ch.build).pronoun, 20) : "";
  if (p && !z.about.includes(p) && !z.old.some((x) => x.head === "Pronouns")) z.old.push({ head: "Pronouns", lines: [p] });
  return z;
}
export function sheetFor(ch) {
  if (!ch || typeof ch !== "object") return null;
  if (ch.z && typeof ch.z === "object") return withPronouns(ch, placedAgain(ch, normal(ch.z)));
  const sig = sigFor(ch);
  const hit = seen.get(ch);
  if (hit?.sig === sig) return normal(hit.z);
  const z = moved(ch);
  seen.set(ch, { sig, z });
  return normal(z);
}
export const powerLine = (z) => z.powers.map((p) => p.key.charAt(0).toUpperCase() + p.key.slice(1)).join(" and ");
