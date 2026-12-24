// The live round, shared by the server that keeps it (src/worker/table.js)
// and every phone that shows it (live.js): the foes the GM's running, the
// telegraphs she's sent and how each one went. Everything here is plain data
// in, plain data out.
//
//   { v, scene, foes: [{ id, name, c, max, hits, shown }],
//     tele: [{ id, who, what, c, pool, at, to: [{ user, ch, name }],
//              got: { "<user>|<ch>": { die, total, target, ok, steps, theirs, skill } } }] }
//
// c is a challenge, 1 to 10, since n is each change's own number. A foe's
// hits are the GM's to know, so a player only gets its name and challenge,
// and only once she's shown it.

export const MOST = { foes: 24, tele: 24, to: 12, name: 60, what: 240, hits: 999 };
export const POOLS = ["stamina", "focus", "resolve"];
const ID = /^[A-Za-z0-9_-]{4,40}$/;

const line = (v, most) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, most);
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(Number(v)) ? Math.round(Number(v)) : lo));
export const keyOf = (m) => `${m.user}|${m.ch}`;

export const blank = () => ({ v: 0, scene: "", foes: [], tele: [] });
export function fresh(raw) {
  const x = raw && typeof raw === "object" ? raw : {};
  return { ...blank(), ...x, foes: Array.isArray(x.foes) ? x.foes : [], tele: Array.isArray(x.tele) ? x.tele : [], scene: typeof x.scene === "string" ? x.scene : "" };
}

const no = (why) => ({ ok: false, why });
const yes = { ok: true };

const GM = {
  scene(doc, op) {
    doc.scene = line(op.name, MOST.name);
    return yes;
  },
  foe(doc, op) {
    const name = line(op.name, MOST.name);
    if (!ID.test(String(op.id)) || !name) return no("A foe needs a name.");
    const max = int(op.max, 1, MOST.hits);
    const was = doc.foes.find((f) => f.id === op.id);
    if (!was && doc.foes.length >= MOST.foes) return no("That’s as many foes as fit. Clear some first.");
    const next = { id: op.id, name, c: int(op.c, 1, 10), max, hits: was ? int(was.hits + (max - was.max), 0, max) : max, shown: op.shown !== false };
    if (was) Object.assign(was, next);
    else doc.foes.push(next);
    return yes;
  },
  hits(doc, op) {
    const f = doc.foes.find((x) => x.id === op.id);
    if (!f) return no("");
    f.hits = int(f.hits + int(op.by, -MOST.hits, MOST.hits), 0, f.max);
    return yes;
  },
  "foe-off"(doc, op) {
    doc.foes = doc.foes.filter((f) => f.id !== op.id);
    return yes;
  },
  tele(doc, op, who, roster, now) {
    if (!ID.test(String(op.id)) || doc.tele.some((t) => t.id === op.id)) return no("");
    const what = line(op.what, MOST.what);
    if (!what) return no("Say what’s coming.");
    const want = new Set(Array.isArray(op.to) ? op.to.map(String) : []);
    const to = roster.filter((m) => m.ch && want.has(keyOf(m))).slice(0, MOST.to).map((m) => ({ user: m.user, ch: m.ch, name: line(m.cname, MOST.name) }));
    if (!to.length) return no("Nobody that telegraph’s at is in the campaign any more.");
    if (doc.tele.length >= MOST.tele) return no("That’s as many telegraphs as fit. Clear the round first.");
    doc.tele.push({ id: op.id, who: line(op.who, MOST.name), what, c: int(op.c, 1, 10), pool: POOLS.includes(op.pool) ? op.pool : "stamina", at: now, to, got: {} });
    return yes;
  },
  "tele-off"(doc, op) {
    doc.tele = doc.tele.filter((t) => t.id !== op.id);
    return yes;
  },
  round(doc) {
    doc.tele = [];
    return yes;
  },
  over(doc) {
    doc.tele = [];
    doc.foes = [];
    doc.scene = "";
    return yes;
  },
};

const PLAYER = {
  // How a telegraph went, or null to take it back (their Undo).
  answer(doc, op, who) {
    const t = doc.tele.find((x) => x.id === op.id);
    const key = keyOf(who);
    if (!t) return no(op.r ? "Your GM’s cleared that telegraph." : "");
    if (!t.to.some((m) => keyOf(m) === key)) return no("That one’s not at your character.");
    if (!op.r || typeof op.r !== "object") delete t.got[key];
    else {
      t.got[key] = {
        die: op.r.die == null ? null : int(op.r.die, 1, 20), total: int(op.r.total, -99, 999), target: int(op.r.target, 1, 99),
        ok: Boolean(op.r.ok), steps: int(op.r.steps, 0, 99), theirs: int(op.r.theirs, 0, 99), skill: line(op.r.skill, 20),
      };
    }
    return yes;
  },
};

export function apply(doc, op, who, roster, now) {
  const kind = String(op?.o ?? "");
  const own = (set) => (Object.hasOwn(set, kind) ? set[kind] : null);
  const fn = own(who.role === "gm" ? GM : PLAYER);
  if (!fn) return no(own(GM) ? "Only the GM can do that." : "This page is out of date. Refresh it and try again.");
  if (who.role !== "gm" && !who.ch) return no("You haven’t got a character in this campaign.");
  return fn(doc, op, who, roster, now);
}

// What each side gets.
const foeSeen = (f) => ({ id: f.id, name: f.name, c: f.c, out: f.hits <= 0 });
export function viewOf(doc, role) {
  if (role === "gm") return { v: doc.v, scene: doc.scene, foes: doc.foes, tele: doc.tele };
  return { v: doc.v, scene: doc.scene, foes: doc.foes.filter((f) => f.shown).map(foeSeen), tele: doc.tele };
}
// The table screen's: no account ids, only characters' names.
export function screenOf(doc, meta) {
  return {
    name: String(meta?.name ?? ""), scene: doc.scene,
    crew: (Array.isArray(meta?.crew) ? meta.crew : []).map((c) => ({ name: String(c.name ?? "") })),
    foes: doc.foes.filter((f) => f.shown).map(({ name, c, hits }) => ({ name, c, out: hits <= 0 })),
    tele: doc.tele.map((t) => ({ id: t.id, who: t.who, what: t.what, c: t.c, pool: t.pool, to: t.to.map((m) => { const g = t.got[keyOf(m)]; return { name: m.name, got: g ? { die: g.die, total: g.total, target: g.target, ok: g.ok, steps: g.steps, theirs: g.theirs } : null }; }) })),
  };
}

// Someone's left: nothing's aimed at them any more.
export function leave(doc, user) {
  const before = JSON.stringify(doc.tele);
  for (const t of doc.tele) {
    for (const m of t.to) if (m.user === user) delete t.got[keyOf(m)];
    t.to = t.to.filter((m) => m.user !== user);
  }
  doc.tele = doc.tele.filter((t) => t.to.length);
  return JSON.stringify(doc.tele) !== before;
}

// How an answer reads, for a card.
const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
export const gotSaid = (g) => (g.ok ? `Stopped it${g.steps ? `, ${plural(g.steps, "step")} over` : ""}` : `It got through, ${1 + g.theirs} off their pool, before any armour`);
