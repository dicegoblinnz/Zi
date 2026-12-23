// A campaign's world on every phone in it: the faction board (stage 1 of
// notes/worlds-plan.md), then its places and people (stage 3, places.js), and
// its maps (stage 4, mapsui.js).
//
// The World screen's off a campaign's page (/characters/?camp=<id>&world, and
// &f=<faction> for one faction's page, &p=<page> for a place's or a
// person's, or &m=<map> for a map). Every faction's a card on the board, and
// only the GM changes it. Her changes go to the Worker (src/worker/world.js)
// as soon as there's a signal, numbered, so nothing's lost with no signal and
// nothing counts twice. Everything starts hidden from the crew: she shows them
// a faction in a tap, then each part of it in its own tap, and a player's
// phone only ever gets what's been shown. Players' phones check for anything
// new every 15 seconds while it's open.
//
// These are the GM's notes on her world. Nothing here rolls or counts towards
// a roll: the new rules (24 Dec 2026) have no factions of their own, so what a
// board had from before (its Power, the dice its agendas climbed) is kept as
// it was and shown as plain words, an agenda's die as how many steps of six
// it's taken.
//
//   zi-world  for the account signed in on this phone: this phone's own id
//             (dev), the number of its last change, and for each campaign
//             its board as the Worker last sent it and any changes still to go
//             up. Each campaign's kept apart, and it all goes when the
//             account's characters leave the phone (sync.js).
import { BONDS, MAX, PARTS, ago, apply, blank, find, forPlayer, minisOf, readable, sealsFor, standingOf, undoOf } from "./board.js";
import { rngOf } from "./rng.js";
import { seal as kitSeal } from "../kit/kit.js";
import { makeReveal } from "./reveal.js";
import { makeSealPick } from "./seal-pick.js";
import { makePlaces } from "./places.js";
import { makeMaps } from "./mapsui.js";
import { makeStory } from "./world-story.js";
import { busiestOf, drawWeb, keyOf as webKey, tiesOf, webOf } from "./world-web.js";
import { tip } from "./tip.js";
import { forgetMapsOf, keepMapsOf } from "./mapcache.js";

const KEY = "zi-world";
const POLL = 15000;
// Past this many factions the web goes a faction's ties at a time.
const WALK = 16;
const SIZES = [2, 4, 6, 8, 10, 12];

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};
const online = () => navigator.onLine !== false;
const time = (ms) => new Date(ms).toLocaleTimeString("en-NZ", { hour: "numeric", minute: "2-digit" }).replace(/\s/g, "").toLowerCase();
const first = (name) => String(name || "").trim().split(/\s+/)[0] || "";
const random = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => (x % 36).toString(36)).join("");
const newId = () => `${random(6)}${Date.now().toString(36).slice(-3)}`;
// Words someone wrote, put inside a sentence, without a full stop of their own.
const bare = (t) => String(t ?? "").replace(/[.!?…]+$/, "");
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const keyOf = (t) => String(t ?? "").normalize("NFKD").toLowerCase().replace(/['’‘`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
// A faction's name in the middle of a sentence: "the Tithe Fleet", not "The".
const midName = (n) => String(n ?? "").replace(/^The (?=\p{Lu})/u, "the ");
const cap = (s) => String(s ?? "").charAt(0).toUpperCase() + String(s ?? "").slice(1);
// A name list in a sentence, the first as it is and the rest lowered.
const names = (xs) => xs.map((x, i) => (i ? midName(x) : x)).join(", ").replace(/, ([^,]*)$/, " and $1");

// What each part of a card's called, and the lists in it.
const PART_NAMES = { card: "it", power: "who it can call on", res: "its resources", assets: "what else it’s got", agenda: "its agendas", bonds: "how it’s doing", threads: "its ties", secret: "its secret" };
const STANDING = { friendly: "Friendly to the crew", business: "Does business with the crew", hostile: "Hostile to the crew" };

export function makeWorld(d) {
  const { esc, sync } = d;
  // Whose a fan-made whole world was, for a campaign that brought one in
  // before they came off the site (content/worlds/retired.yaml).
  const wholeIn = (from) => (d.wholes ?? []).find((x) => x.id === from) ?? null;
  let st = null;
  let ui = { editing: "", sure: "", note: "" };
  const undos = [];
  const notices = [];
  let watching = null;
  let onCamp = null;
  let timer = 0;
  const soonTimers = {};
  const busy = {};
  const again = {};
  // What's just been shown to a player, lit for one redraw.
  const lit = {};

  // ------------------------------------------------------------ kept on the phone

  function load() {
    const me = sync.me?.id ?? null;
    if (st && st.user === me) return st;
    const kept = read(KEY);
    st = kept && kept.user === me && me && kept.k && typeof kept.dev === "string" && Number.isInteger(kept.n) ? kept : { user: me, dev: random(16), n: 0, k: {} };
    return st;
  }
  const keep = () => {
    if (st?.user) write(KEY, st);
  };
  const camp = (id) => {
    load();
    st.k[id] ??= { doc: null, v: "", at: 0, role: null, out: [] };
    lit[id] ??= [];
    return st.k[id];
  };
  const item = (id) => d.list()?.find((x) => x.id === id) ?? null;
  const roleIn = (id) => item(id)?.role ?? d.campaign(id)?.campaign?.role ?? (st?.k[id]?.role || null);
  const isGm = (id) => roleIn(id) === "gm";
  const nameOf = (id) => item(id)?.name ?? d.campaign(id)?.campaign?.name ?? "the campaign";
  const gmName = (id) => first(item(id)?.gm ?? d.campaign(id)?.campaign?.gm ?? "") || "Your GM";

  // The board as everyone will see it once this phone's changes are in.
  function docOf(id) {
    const k = camp(id);
    const doc = k.doc ? readable(structuredClone(k.doc)) : blank();
    for (const o of k.out) apply(doc, o);
    return doc;
  }

  // What a player's phone last looked at, for Since you last played: the board
  // as it was (k.seen, { doc, at }), kept
  // whenever the board's on the screen. Each time the app opens, the first
  // look at a campaign's world takes the one kept before as what to compare
  // with, and keeps it for as long as the app's open, so the summary doesn't
  // vanish on the next redraw.
  const bases = new Map();
  function markSeen(id) {
    const k = camp(id);
    if (roleIn(id) === "gm" || !k.doc) return;
    k.seen = { doc: structuredClone(k.doc), at: Date.now() };
  }
  function baseOf(id) {
    if (!bases.has(id)) bases.set(id, camp(id).seen ?? null);
    return bases.get(id);
  }
  // Which parts of each faction this phone's opened, so what's just been
  // shown says New till its page is opened. A phone that's never kept it
  // starts with everything it's got opened.
  function openedOf(id) {
    const k = camp(id);
    if (!k.opened || typeof k.opened !== "object") {
      k.opened = {};
      for (const f of (k.doc?.factions ?? [])) k.opened[f.id] = shownOf(f);
      keep();
    }
    return k.opened;
  }
  const shownOf = (f) => ["card", ...PARTS].filter((p) => f.shown?.[p]);
  const newOf = (id, f) => {
    const had = openedOf(id)[f.id] ?? [];
    return shownOf(f).filter((p) => !had.includes(p));
  };
  // How much the crew knows of a faction: its card and its seven parts.
  const knownOf = (f) => (f.shown.card ? 1 + PARTS.filter((p) => f.shown[p]).length : 0);

  // ------------------------------------------------------------ in step with the Worker

  async function call(method, path, body) {
    const ctl = new AbortController();
    const stop = setTimeout(() => ctl.abort(), 12000);
    try {
      const res = await fetch(path, { method, cache: "no-store", credentials: "same-origin", signal: ctl.signal, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
      return { ok: res.ok, status: res.status, got: await res.json().catch(() => ({})) };
    } finally {
      clearTimeout(stop);
    }
  }

  // What's new for a player: a faction they've just been shown, or a part of one.
  function newsOf(id, was, now) {
    const said = [];
    const keys = [];
    const before = new Map(was.factions.map((f) => [f.id, f]));
    for (const f of now.factions) {
      const b = before.get(f.id);
      if (!b) {
        said.push(`${gmName(id)} showed you ${midName(bare(f.name))}.`);
        keys.push(f.id);
        continue;
      }
      const parts = PARTS.filter((p) => f.shown[p] && !b.shown[p]);
      if (parts.length) {
        said.push(parts.length === 1 ? `You’ve found out about ${midName(bare(f.name))}: ${PART_NAMES[parts[0]]}.` : `You’ve found out more about ${midName(bare(f.name))}.`);
        keys.push(f.id);
      }
    }
    const pages = P.news(id, was, now);
    const maps = M.news(id, was, now);
    const told = S.news(id, was, now);
    // facs: the faction each of the first lines is about, so the ones the
    // reveal's sheet says can come out of the notice.
    return { said: [...said, ...pages.said, ...maps.said, ...told.said], keys: [...keys, ...pages.keys, ...maps.keys, ...told.keys], facs: keys.slice() };
  }

  function take(id, k, got) {
    const was = k.doc ? readable(structuredClone(k.doc)) : null;
    k.doc = got.world ?? null;
    k.v = typeof got.v === "string" ? got.v : "";
    k.role = got.role === "gm" || got.role === "player" ? got.role : k.role;
    k.at = Date.now();
    if (k.role !== "gm" && was && k.doc) {
      const now = readable(structuredClone(k.doc));
      const news = newsOf(id, was, now);
      // A moment on the phone for what's just been shown (reveal.js), and the
      // notice keeps only what its sheet doesn't say.
      const sheet = R.news(id, was, now, news) ?? new Set();
      const said = news.said.filter((_, i) => !(i < news.facs.length && sheet.has(news.facs[i])));
      if (news.said.length) lit[id] = news.keys;
      if (said.length) notices.push({ id, text: said.slice(-2).join(" ") });
    }
    // On the screen now, so it's what this phone's last looked at.
    if (k.role !== "gm" && watching === id) {
      baseOf(id);
      openedOf(id);
      markSeen(id);
    }
  }

  // One campaign's board, sent and fetched. Only one at a time for each
  // campaign, and one asked for while it's going runs after.
  async function syncNow(id) {
    if (!id || !sync.me || sync.out || !online()) return;
    if (busy[id]) {
      again[id] = true;
      return;
    }
    busy[id] = true;
    try {
      const k = camp(id);
      const sending = k.out.length > 0;
      const path = `/api/campaigns/${encodeURIComponent(id)}/world`;
      // Changes go up in batches the Worker takes, and after one it couldn't,
      // one at a time, so only that one's lost.
      const batch = [];
      let size = 0;
      for (const o of k.out) {
        size += JSON.stringify(o).length;
        if (batch.length && (size > 100000 || batch.length >= 200 || k.solo)) break;
        batch.push(o);
      }
      const r = await call(sending ? "POST" : "GET", sending ? path : `${path}${k.v ? `?v=${encodeURIComponent(k.v)}` : ""}`, sending ? { dev: st.dev, ops: batch } : null).catch(() => ({ ok: false, status: 0, got: {} }));
      if (r.status === 401) return d.signedOut();
      if (r.status === 404) {
        delete st.k[id];
        keep();
        return d.gone(id);
      }
      // A change the Worker can't take (the board's full) comes off this
      // phone, with why, so it doesn't hold up the rest. In a batch it's found
      // by sending them one at a time. If the board's not hers to change any
      // more, none of them can go.
      if (sending && (r.status === 400 || r.status === 403 || r.status === 413)) {
        if (r.status !== 403 && batch.length > 1) {
          k.solo = true;
          again[id] = true;
          return;
        }
        k.out = r.status === 403 ? [] : k.out.filter((o) => o !== batch[0]);
        keep();
        d.toast(r.got.error || "The board didn’t take that.", false);
        if (k.out.length) again[id] = true;
        return d.render();
      }
      if (!r.ok) return;
      if (sending && !k.out.some((o) => o.n > batch[batch.length - 1].n)) delete k.solo;
      if (Number.isInteger(r.got.seq)) k.out = k.out.filter((o) => o.n > r.got.seq);
      if (k.out.length) again[id] = true;
      if (r.got.same) {
        k.at = Date.now();
        keep();
        return;
      }
      take(id, k, r.got);
      keep();
      if (k.role === "gm") quietSeals(id);
      M.got(id);
      show(id);
    } finally {
      busy[id] = false;
      if (again[id]) {
        again[id] = false;
        setTimeout(() => syncNow(id), 50);
      }
    }
  }
  function soon(id, ms = 600) {
    if (!id) return;
    clearTimeout(soonTimers[id]);
    soonTimers[id] = setTimeout(() => syncNow(id), ms);
  }
  function show(id) {
    const say = notices.splice(0).filter((x) => x.id === id && watching === id).map((x) => x.text);
    d.quietRender();
    if (say.length) d.toast(say.slice(-2).join(" "), false);
  }

  // The campaign a view's about: the World screen's, or the campaign page's
  // (fetched once there, for its glance).
  let started = false;
  function route(view) {
    load();
    // Changes left waiting on this phone go up as soon as any page of the
    // companion opens, not only that campaign's.
    if (!started && sync.me) {
      started = true;
      for (const id of Object.keys(st.k)) if (st.k[id].out.length) soon(id, 800);
    }
    const id = view.name === "world" ? view.id : null;
    const campId = view.name === "camp" ? view.id : null;
    if (campId && campId !== onCamp) soon(campId, 300);
    onCamp = campId;
    if (id === watching) return;
    clearInterval(timer);
    timer = 0;
    watching = id;
    ui = { editing: "", sure: "", note: "" };
    if (!id) return;
    if (!isGm(id)) {
      baseOf(id);
      openedOf(id);
      markSeen(id);
      keep();
    }
    syncNow(id);
    M.got(id);
    if (isGm(id)) quietSeals(id);
    timer = setInterval(() => {
      if (document.visibilityState === "visible") syncNow(id);
    }, POLL);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && watching) syncNow(watching);
  });
  // The live table says the crew's maps have changed (fog she's lifted, a
  // pin she's shown), so it's on this phone in a moment, not at the next look.
  addEventListener("zi-world", (e) => {
    if (e.detail && e.detail === watching) soon(e.detail, 150);
  });
  addEventListener("storage", (e) => {
    if (e.key === KEY) st = null;
  });
  // Whose ties a big web's showing, picked from its list.
  document.addEventListener("change", (e) => {
    const pick = e.target.closest?.("select[data-wwpick]");
    if (!pick) return;
    webOf$(pick.dataset.wwpick).sel = pick.value || null;
    d.render();
    requestAnimationFrame(() => document.querySelector(`#app select[data-wwpick]`)?.focus({ preventScroll: true }));
  });
  // Back online, everything that's waiting goes up, from any campaign.
  addEventListener("online", () => {
    load();
    for (const id of Object.keys(st.k)) if (st.k[id].out.length || id === watching) syncNow(id);
  });

  // ------------------------------------------------------------ changing it

  function edit(id, ops, say, { undoable = true, quiet = false } = {}) {
    const k = camp(id);
    let doc = docOf(id);
    const did = [];
    const back = [];
    for (const op of ops) {
      const before = undoable ? undoOf(doc, op) : [];
      if (!apply(doc, op)) continue;
      did.push(op);
      back.unshift(...before);
    }
    if (!did.length) return false;
    for (const op of did) k.out.push({ ...op, n: ++st.n });
    keep();
    if (undoable && back.length) {
      undos.push({ id, ops: back });
      if (undos.length > 30) undos.shift();
    }
    if (!quiet) {
      ui.sure = "";
      d.render();
      if (say) d.toast(say, back.length && undoable ? "wundo" : false);
    }
    soon(id);
    return true;
  }
  function undo() {
    const u = undos.pop();
    if (!u) return;
    ui.editing = "";
    if (edit(u.id, u.ops, "", { undoable: false })) d.toast("Put back.", false);
  }

  // A faction from before seals gets one, dealt from the campaign and its id,
  // so two of her phones deal the same.
  function quietSeals(id) {
    if (!isGm(id)) return;
    const doc = docOf(id);
    const ops = sealsFor(doc, { book: () => null, rand: (f) => rngOf(id, f.id, "seal") });
    if (ops.length) edit(id, ops, "", { undoable: false, quiet: true });
  }

  // ------------------------------------------------------------ taps

  const ACT = {
    // Every link here: back where it came from if that's where it goes, or on
    // to it, remembering where it came from.
    nav(el) {
      const href = el.getAttribute("href");
      if (!href) return;
      if (history.state?.from === href) return history.back();
      d.go(href, { from: location.pathname + location.search });
    },
    edit(el) {
      ui.editing = el.dataset.k;
      ui.sure = "";
      d.render();
      requestAnimationFrame(() => document.querySelector("#app .wb-editing input:not([type=checkbox]):not([type=radio]), #app .wb-editing textarea")?.focus());
    },
    cancel() {
      ui.editing = "";
      d.render();
    },
    show(el, id) {
      const f = find(docOf(id), el.dataset.f);
      if (!f) return;
      const p = el.dataset.p;
      const v = !f.shown[p];
      // The Secret takes a second tap to show.
      if (v && p === "secret" && ui.sure !== `secret-${f.id}`) {
        ui.sure = `secret-${f.id}`;
        return d.render();
      }
      ui.flip = `${f.id}:${p}`;
      const say = p === "card" ? (v ? `The crew can see ${midName(bare(f.name))} now: its name, what it is, what it wants and its face.` : `${bare(f.name)}’s hidden from the crew again.`)
        : v ? `The crew can see ${PART_NAMES[p]} now.` : `${cap(PART_NAMES[p])}: hidden from the crew again.`;
      edit(id, [{ o: "show", id: f.id, p, v }], say);
    },
    tick(el, id) {
      const f = find(docOf(id), el.dataset.f);
      const x = f?.[el.dataset.l]?.find((y) => y.id === el.dataset.lid);
      if (!x) return;
      const by = Number(el.dataset.by) === -1 ? -1 : 1;
      const say = by === -1 ? `One back on ${bare(x.text)}.` : x.left <= 1 ? `${bare(x.text)}’s gone from ${midName(bare(f.name))}’s card.` : `${bare(x.text)} has ${x.left - 1} of ${x.x} left.`;
      edit(id, [{ o: "tick", id: f.id, l: el.dataset.l, lid: x.id, by }], say);
    },
    paid(el, id) {
      const f = find(docOf(id), el.dataset.f);
      const a = f?.assets.find((y) => y.id === el.dataset.lid);
      if (!a) return;
      edit(id, [{ o: "edit", id: f.id, l: "assets", lid: a.id, f: "off", v: !a.off }], a.off ? `${bare(a.text)} is back.` : `${bare(a.text)} is out of action.`);
    },
    climb(el, id) {
      const f = find(docOf(id), el.dataset.f);
      const a = f?.agendas.find((y) => y.id === el.dataset.lid);
      if (!a) return;
      const by = Number(el.dataset.by) === -1 ? -1 : 1;
      const say = by === 1 ? (a.die >= 12 ? `${bare(a.text)}: it’s happened.` : `${bare(a.text)} is a step closer, ${ago(a.die + 2)}.`) : a.done ? `${bare(a.text)} hasn’t happened yet.` : `${bare(a.text)} is set back a step, ${ago(Math.max(2, a.die - 2))}.`;
      edit(id, [{ o: "climb", id: f.id, lid: a.id, by }], say);
    },
    strain(el, id) {
      const f = find(docOf(id), el.dataset.f);
      const t = f?.[el.dataset.l]?.find((y) => y.id === el.dataset.lid);
      if (!t) return;
      const to = el.dataset.to === "mend" ? "whole" : t.s === "strained" ? "snapped" : "strained";
      edit(id, [{ o: "edit", id: f.id, l: el.dataset.l, lid: t.id, f: "s", v: to }], to === "whole" ? `Mended: ${bare(t.text)}.` : to === "snapped" ? `Snapped: ${bare(t.text)}.` : `Strained: ${bare(t.text)}.`);
    },
    drop(el, id) {
      const f = find(docOf(id), el.dataset.f);
      const x = f?.[el.dataset.l]?.find((y) => y.id === el.dataset.lid);
      if (!x) return;
      if (ui.sure !== `drop-${x.id}`) {
        ui.sure = `drop-${x.id}`;
        return d.render();
      }
      ui.editing = "";
      edit(id, [{ o: "drop", id: f.id, l: el.dataset.l, lid: x.id }], `${bare(x.text)}’s off ${midName(bare(f.name))}’s card.`);
    },
    gone(el, id) {
      const doc = docOf(id);
      const f = find(doc, el.dataset.f);
      if (!f) return;
      if (ui.sure !== `gone-${f.id}`) {
        ui.sure = `gone-${f.id}`;
        return d.render();
      }
      ui.editing = "";
      if (edit(id, [{ o: "gone", id: f.id }], `${bare(f.name)}’s off the board.${minisOf(doc, f.id).length ? " The smaller factions it made stay, on their own now." : ""}`)) d.go(`/characters/?camp=${encodeURIComponent(id)}&world`, { replace: true });
    },
    top() {
      scrollTo({ top: 0, behavior: "smooth" });
    },
    // The web: a faction (or the crew) tapped for its threads, again to let it go.
    web(el, id) {
      const w = webOf$(id);
      // Walking a big web, a tap always walks to that faction's ties.
      w.sel = w.sel === el.dataset.n && !w.walking ? null : el.dataset.n;
      d.render();
    },
    // The GM's web, all of it or just what the crew's been shown.
    "web-crew"(el, id) {
      const w = webOf$(id);
      w.crew = el.dataset.v === "1";
      w.sel = null;
      d.render();
    },
    // The web as a picture, or as a list to read.
    "web-list"(el, id) {
      webOf$(id).list = el.dataset.v === "1";
      d.render();
    },
    // A faction's own web: a tap on another faction opens its page, and on
    // this one or the crew, the whole web with it picked.
    fweb(el, id) {
      const n = el.dataset.n;
      const here = new URLSearchParams(location.search).get("f");
      if (n !== "crew" && n !== here) return d.go(`/characters/?camp=${encodeURIComponent(id)}&world&f=${encodeURIComponent(n)}`, { from: location.pathname + location.search });
      const w = webOf$(id);
      w.sel = n;
      w.list = false;
      d.go(`/characters/?camp=${encodeURIComponent(id)}&world`, { from: location.pathname + location.search });
      requestAnimationFrame(() => document.getElementById("ww-h")?.scrollIntoView({ block: "start" }));
    },
    // Her board, in another order.
    wbsort(el, id) {
      boardUi(id).sort = ["board", "close", "after"].includes(el.dataset.v) ? el.dataset.v : "board";
      d.render();
    },
    // How a faction sees the crew, and why: a tap opens it, another shuts it.
    why(el) {
      ui.why = ui.why === el.dataset.f ? "" : el.dataset.f;
      d.render();
      requestAnimationFrame(() => document.querySelector(`#app [data-do="why"][data-f="${CSS.escape(el.dataset.f)}"]`)?.focus({ preventScroll: true }));
    },
    // Her faction's page as the crew sees it, and back.
    ascrew(el) {
      ui.asCrew = el.dataset.v === "0" ? "" : el.dataset.f;
      ui.why = "";
      d.render();
      requestAnimationFrame(() => document.querySelector(`#app [data-do="ascrew"]`)?.focus({ preventScroll: true }));
    },
  };

  function act(el, e) {
    if (el.dataset.do === "undo") return undo();
    const id = el.closest("[data-wb]")?.dataset.wb ?? el.dataset.c;
    if (!ACT[el.dataset.do]) return;
    if (el.tagName === "A") {
      if (e?.metaKey || e?.ctrlKey || e?.shiftKey) return;
      e?.preventDefault?.();
    }
    ACT[el.dataset.do](el, id, e);
  }

  function submit(kind, form, f) {
    const id = form.closest("[data-wb]")?.dataset.wb;
    if (!id) return;
    if (kind.startsWith("w-pg-")) return P.submit(kind, form, f, id);
    if (kind.startsWith("w-map-")) return M.submit(kind, form, f, id);
    if (kind === "w-hist") return S.submit(kind, form, f, id);
    const doc = docOf(id);
    const fac = form.dataset.f ? find(doc, form.dataset.f) : null;
    const text = (name, max = MAX.line) => String(f.get(name) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
    const has = (name) => f.get(name) === "on";
    ui.editing = "";
    if (kind === "w-new") {
      const name = text("name", MAX.name);
      if (!name) return d.toast("Give it a name first.", false);
      if (doc.factions.length >= MAX.factions) return d.toast(`That’s ${MAX.factions} factions, which is as many as a board holds.`, false);
      const about = text("is", MAX.words);
      const agenda = text("agenda");
      const secret = text("secret", MAX.words);
      const tag = secret.match(/^(.+?[.?])\s+(.*)$/);
      const fid = newId();
      const ok = edit(id, [{ o: "new", f: {
        id: fid, name, about, want: text("want", MAX.words), face: text("face", MAX.words),
        secret: tag ? bare(tag[1]) : bare(secret), more: tag ? tag[2] : "",
        agendas: agenda ? [{ id: newId(), text: bare(agenda), die: 2, done: false, then: "" }] : [],
        res: [], assets: [], pub: [], mor: [], loy: [], threads: [], shown: {},
      } }], `${bare(name)}’s on the board. Nothing’s shown to the crew yet.`);
      if (ok) d.go(`/characters/?camp=${encodeURIComponent(id)}&world&f=${encodeURIComponent(fid)}`);
      return;
    }
    if (!fac) return d.render();
    if (kind === "w-words") {
      const name = text("name", MAX.name);
      if (!name) return d.toast("It needs a name.", false);
      const ops = [];
      for (const [k, max] of [["name", MAX.name], ["about", MAX.words], ["want", MAX.words], ["face", MAX.words]]) {
        const v = text(k, max);
        if (v !== fac[k]) ops.push({ o: "set", id: fac.id, f: k, v });
      }
      if (!ops.length || !edit(id, ops, `${bare(name)}’s card is changed.`)) d.render();
      return;
    }
    if (kind === "w-secret" || kind === "w-note") {
      const ops = kind === "w-note" ? [{ o: "set", id: fac.id, f: "note", v: text("note", MAX.note) }] : [{ o: "set", id: fac.id, f: "secret", v: bare(text("secret")) }, { o: "set", id: fac.id, f: "more", v: text("more", MAX.words) }];
      if (!edit(id, ops.filter((op) => op.v !== fac[op.f]), kind === "w-note" ? "Your note’s saved. Only you see it." : `${bare(fac.name)}’s secret is changed.`)) d.render();
      return;
    }
    if (kind === "w-mini") {
      const name = text("name", MAX.name);
      if (!name) return d.toast("Give it a name first.", false);
      const loy = text("loy");
      const mid = newId();
      const ok = edit(id, [{ o: "mini", id: fac.id, res: String(f.get("res") ?? ""), asset: String(f.get("asset") ?? ""), f: {
        id: mid, name, about: "", want: "", face: "", secret: "", more: "", outs: [],
        loy: loy ? [{ id: newId(), text: bare(loy), kind: f.get("kind") === "hostile" ? "hostile" : "bond", s: "whole" }] : [],
        res: [], assets: [], agendas: [], pub: [], mor: [], threads: [], shown: {},
      } }], `${bare(name)}’s on the board, under ${midName(bare(fac.name))}.`);
      if (ok) d.go(`/characters/?camp=${encodeURIComponent(id)}&world&f=${encodeURIComponent(mid)}`);
      return;
    }
    const l = form.dataset.l;
    if (!["res", "assets", "agendas", "pub", "mor", "loy", "threads"].includes(l)) return d.render();
    const max = l === "res" || l === "assets" ? MAX.name : MAX.line;
    if (kind === "w-add") {
      const words = bare(text("text", max));
      if (!words) return d.toast("Write it in first.", false);
      if (fac[l].length >= (l === "agendas" ? MAX.agendas : MAX.list)) return d.toast(l === "agendas" ? `That’s ${MAX.agendas} agendas already, which is as many as a card holds.` : `That’s ${MAX.list} already, which is as many as a card holds.`, false);
      const times = Math.min(MAX.x, Math.max(1, Number(f.get("x")) || 1));
      const it = { id: newId(), text: words };
      if (l === "res") Object.assign(it, { x: times, left: times });
      if (l === "assets") Object.assign(it, { x: times, left: times, does: text("does", MAX.words), power: has("power"), off: false });
      if (l === "agendas") Object.assign(it, { die: Number(f.get("die")) || 2, done: false, then: "" });
      if (["pub", "mor", "loy", "threads"].includes(l)) Object.assign(it, { kind: f.get("kind") === "hostile" ? "hostile" : "bond", s: "whole" });
      if (l === "threads") it.to = String(f.get("to") || "crew");
      const said = { res: `${bare(fac.name)} has ${bare(words)} now.`, assets: `${bare(fac.name)} has ${bare(words)} now.`, agendas: `${bare(fac.name)}’s working on ${bare(words)}.`, threads: `${bare(fac.name)} has a new tie.` }[l] ?? `On ${bare(fac.name)}’s card.`;
      if (edit(id, [{ o: "add", id: fac.id, l, item: it }], said)) form.reset();
      return;
    }
    if (kind === "w-line") {
      const x = fac[l].find((y) => y.id === form.dataset.lid);
      if (!x) return d.render();
      const ops = [];
      const put = (fld, v) => {
        if (v !== x[fld]) ops.push({ o: "edit", id: fac.id, l, lid: x.id, f: fld, v });
      };
      const words = bare(text("text", max));
      if (!words) return d.toast("It needs its words. Take it off the card instead, if it’s gone.", false);
      put("text", words);
      if (l === "res" || l === "assets") put("x", Math.min(MAX.x, Math.max(1, Number(f.get("x")) || 1)));
      if (l === "assets") {
        put("does", text("does", MAX.words));
        put("power", has("power"));
        put("off", has("off"));
      }
      if (l === "agendas") put("then", text("then", MAX.words));
      if (["pub", "mor", "loy", "threads"].includes(l)) put("kind", f.get("kind") === "hostile" ? "hostile" : "bond");
      if (l === "threads") put("to", String(f.get("to") || "crew"));
      const give = String(f.get("give") ?? "");
      if ((l === "res" || l === "assets") && give && give !== fac.id) ops.push({ o: "move", id: fac.id, l, lid: x.id, to: give });
      if (l === "agendas") {
        const v = Number(f.get("die"));
        if (v && v !== x.die) ops.push({ o: "die", id: fac.id, lid: x.id, v });
      }
      const to = give ? find(doc, give) : null;
      if (!ops.length || !edit(id, ops, to ? `${bare(x.text)}’s ${bare(to.name)}’s now.` : `Changed on ${bare(fac.name)}’s card.`)) d.render();
    }
  }

  // ------------------------------------------------------------ drawing it

  // A fold that reads at a glance while it's shut. On a faction's page its
  // parts sit straight under the faction's name, so their headings are h2s.
  // What a part's for is behind a ? in its row while it's open (help is
  // [what the card's called, what it says]), since a ? can't go in a summary.
  const fold = (key, title, glance, body, badge = "", h = 3, help = null) => {
    const k = `wb-${key}`;
    const ask = help ? `<span class="cc-fold-ask">${tip(`${k}-how`, help[1], help[0])}</span>` : "";
    return `<details class="cc-fold wb-fold" data-open="${k}"${d.isOpen(k) ? " open" : ""}><summary><h${h} class="cc-fold-t">${title}${badge}</h${h}><span class="cc-fold-g">${glance}</span></summary><div class="cc-fold-b">${ask}${body}</div></details>`;
  };
  const part = (key, title, glance, body, badge = "", help = null) => fold(key, title, glance, body, badge, 2, help);
  const few = (items, n) => (items.length > n ? `${items.slice(0, n).join(" · ")} <small>and ${items.length - n} more</small>` : items.join(" · "));
  const topbar = (href, label) => `<div class="cc-topbar"><a class="cc-back" href="${esc(href)}" data-act="w" data-do="nav">${d.icon.back}${esc(label)}</a><div class="cc-tools">${d.tools()}</div></div>`;
  const sure = (key, yes, no) => (ui.sure === key ? yes : no);
  const editingKey = (f, k) => `${f.id}:${k}`;

  // Maps (mapsui.js), under places and people and full screen, with their
  // taps and forms going through here too.
  const M = makeMaps({
    d, esc, edit, docOf, isGm, camp, gmName, status, online, newId, bare, plural, fold, topbar,
    // A whole world's name, for a drawn map's list of pins.
    wholeIn,
    ui: () => ui,
    setSure: (k) => {
      ui.sure = k;
    },
    lit: (id) => lit[id] ?? [],
    unlit: (id) => unlit(id),
  });

  // Places and people (places.js), drawn under the board and on pages of
  // their own, with their taps and forms going through here.
  const P = makePlaces({
    d, esc, edit, docOf, isGm, camp, gmName, status, online, newId, bare, plural, keyOf, fold, part, topbar,
    ui: () => ui,
    setSure: (k) => {
      ui.sure = k;
    },
    setEditing: (k) => {
      ui.editing = k;
    },
    lit: (id) => lit[id] ?? [],
    unlit: (id) => unlit(id),
    onMaps: (id, to) => M.onMaps(id, to),
  });
  // How it came to be (world-story.js), under the web.
  const S = makeStory({
    d, esc, edit, docOf, isGm, gmName, plural, fold,
    richFor: (id, doc) => P.richFor(id, doc),
    ui: () => ui,
    setEditing: (k) => {
      ui.editing = k;
    },
    lit: (id) => lit[id] ?? [],
  });
  // A faction's seal on her phone (seal-pick.js), and the moment a player's
  // phone has when she shows them something (reveal.js).
  const SP = makeSealPick({ d, esc, edit, fold });
  const R = makeReveal({ d, esc });
  Object.assign(ACT, P.ACT, M.ACT, S.ACT, SP.ACT, R.ACT);

  const facHref = (id, f) => `/characters/?camp=${encodeURIComponent(id)}&amp;world&amp;f=${encodeURIComponent(f.id)}`;
  // How much the crew knows of a faction, as eight small pips: its card and
  // its seven parts.
  const pips = (n, label) => `<span class="wb-know" role="img" aria-label="${esc(label)}">${Array.from({ length: 8 }, (_, i) => `<i${i < n ? ' class="is-on"' : ""}></i>`).join("")}</span>`;
  const NEW = '<span class="wb-new">New</span>';
  // Every faction on the board, each mini faction under the faction that made it.
  function boardOrder(doc) {
    const order = [];
    for (const f of doc.factions) {
      if (f.mini && f.parent && f.parent !== "crew" && find(doc, f.parent)) continue;
      order.push(f);
      if (!f.mini) order.push(...minisOf(doc, f.id));
    }
    return order;
  }
  // Its nearest agenda: one that's happened, then the highest die.
  const nearOf = (f) => Math.max(0, ...f.agendas.map((a) => (a.done ? 14 : a.die)));

  // How far an agenda's got, as six pips and the mark for when it happens.
  // What's saved is still the die it was at before the new rules: d2 is the
  // first step of six, and past d12 it happens.
  const stepOf = (a) => a.die / 2;
  function ladder(a) {
    return `<span class="wb-ladder" role="img" aria-label="${a.done ? "It’s happened" : `Step ${stepOf(a)} of 6, ${ago(a.die)}`}">${SIZES.map((x) => `<i class="wb-rung${a.done || x <= a.die ? " is-on" : ""}"></i>`).join("")}</span>`;
  }
  const whenOf = (a) => (a.done ? "It’s happened" : ago(a.die));

  // Since you last played (a player's): what's changed and what the crew's
  // found out since this phone last looked, kept on the phone.
  const STAND_NOW = { friendly: "is friendly to the crew now", business: "does business with the crew now", hostile: "is hostile to the crew now" };
  function sinceSection(id) {
    const base = baseOf(id);
    if (!base?.doc) return "";
    const was = readable(structuredClone(base.doc));
    const now = docOf(id);
    const lines = [];
    lines.push(...newsOf(id, was, now).said.map((x) => esc(x)));
    const before = new Map(was.factions.map((f) => [f.id, f]));
    for (const f of now.factions) {
      const b = before.get(f.id);
      if (!b || !b.shown.card) continue;
      const name = esc(bare(f.name));
      if (f.shown.agenda && b.shown.agenda) {
        for (const a of f.agendas) {
          const o = b.agendas.find((x) => x.id === a.id);
          if (!o) lines.push(`${name} has a new agenda: ${esc(bare(a.text))}.`);
          else if (a.done && !o.done) lines.push(`${esc(bare(a.text))} has happened.`);
          else if (!a.done && a.die > o.die) lines.push(`${esc(bare(a.text))} is closer: ${ago(a.die)}.`);
          else if (!a.done && a.die < o.die) lines.push(`${esc(bare(a.text))} was set back: ${ago(a.die)}.`);
        }
      }
      if (f.shown.threads && b.shown.threads && standingOf(f) !== standingOf(b)) lines.push(`${name} ${STAND_NOW[standingOf(f)]}.`);
    }
    const max = 5;
    const list = lines.length
      ? `<ul class="wb-since-l">${lines.slice(0, max).map((x) => `<li>${x}</li>`).join("")}${lines.length > max ? `<li class="wb-since-more">And ${plural(lines.length - max, "more", "more")} since then.</li>` : ""}</ul>`
      : '<p class="wb-since-none">Nothing’s changed since you last looked.</p>';
    return `<section class="cc-sec wb-since${lines.length ? "" : " is-quiet"}" data-wb="${esc(id)}" aria-labelledby="wb-since-h"><h2 id="wb-since-h">Since you last played</h2>${list}</section>`;
  }

  // Closing in (a player's): every agenda the crew's been shown, nearest first.
  function closingSection(id, doc) {
    const rows = [];
    for (const f of doc.factions) if (f.shown.agenda) for (const a of f.agendas) rows.push({ f, a });
    rows.sort((x, y) => Number(y.a.done) - Number(x.a.done) || y.a.die - x.a.die);
    const body = rows.length
      ? `<ul class="wb-close">${rows.map(({ f, a }) => `<li><a class="wb-ag${a.done || a.die >= 10 ? " is-hot" : ""}" href="${facHref(id, f)}" data-act="w" data-do="nav">${kitSeal(f.seal, { size: "sm" })}<span class="wb-ag-in"><b class="wb-ag-n">${esc(a.text)}</b><span class="wb-ag-w">${esc(f.name)} · <span class="wb-ag-when">${whenOf(a)}</span></span></span>${ladder(a)}</a></li>`).join("")}</ul>`
      : `<p class="cc-small">You haven’t found out what any faction’s working on yet. ${tip("wb-closing", "When you do, it shows up here, nearest first.", "What shows up here")}</p>`;
    return `<section class="cc-sec wb-closing" data-wb="${esc(id)}" aria-labelledby="wb-close-h"><h2 id="wb-close-h">Closing in</h2>${body}</section>`;
  }

  // A faction on the board as a seal card: its standing as the card's top
  // edge, and how much the crew knows of it. A tap opens its page. Her cards say what's shown and carry
  // its nearest agenda, for sorting by what's closing in.
  const findWords = (f) => [f.name, f.about, f.want, f.face].join(" ").toLowerCase().replace(/[’‘]/g, "'");
  function token(id, f, doc, gm, { hide = false } = {}) {
    const maker = f.mini ? (f.parent === "crew" ? "the crew" : find(doc, f.parent)?.name ?? "") : "";
    const standing = gm || f.shown.threads ? standingOf(f) : null;
    const known = knownOf(f);
    const fresh = !gm && newOf(id, f).length > 0;
    const glow = lit[id]?.includes(f.id) ? " is-lit" : "";
    const ag = gm && f.agendas.length ? [...f.agendas].sort((x, y) => (y.done ? 14 : y.die) - (x.done ? 14 : x.die))[0] : null;
    const shown = gm ? `<span class="wb-badge${f.shown.card ? " is-on" : ""}">${f.shown.card ? "Shown" : "Hidden"}</span>` : "";
    const kicker = f.mini || shown ? `<span class="wb-k">${f.mini ? `Part of ${maker ? esc(midName(maker)) : "a bigger one"}` : ""}${shown}</span>` : "";
    const stand = standing ? STANDING[standing] : "You don’t know how it sees you";
    return `<li class="wb-tok${f.mini ? " is-mini" : ""}${standing ? ` is-${standing}` : ""}${fresh ? " is-new" : ""}${glow}" data-find="${esc(findWords(f))}"${hide ? " hidden" : ""}><a class="card wb-tok-a" href="${facHref(id, f)}" data-act="w" data-do="nav">
      ${fresh ? NEW : ""}<span class="wb-tok-seal">${kitSeal(f.seal, { size: f.mini ? "sm" : "md" })}</span>
      <span class="wb-tok-in">${kicker}<b class="wb-tok-n">${esc(f.name)}</b><span class="wb-tok-s">${stand}</span>${ag ? `<span class="cc-gl wb-tok-ag"><span>${esc(ag.text)} <small>${ag.done ? "happened" : ago(ag.die)}</small></span></span>` : ""}</span>
      <span class="wb-tok-f">${pips(known, gm ? (f.shown.card ? `The crew knows ${known} of 8` : "Hidden from the crew") : `${known} of 8 found out`)}</span></a></li>`;
  }

  function status(id) {
    const k = camp(id);
    const waiting = k.out.length;
    return [
      !online() ? (k.at ? `No signal, so this is the board as it was at ${time(k.at)}.` : "No signal, and this phone hasn’t seen this board yet.") : "",
      waiting ? (online() ? "Sending your changes…" : `${waiting === 1 ? "Your change goes" : "Your changes go"} up when you’ve got a signal.`) : "",
    ].filter(Boolean).join(" ");
  }

  // ------------------------------------------------------------ the web

  // The faction web, under the board on the World screen and tab: what this
  // phone has of the board, which for a player is only what the crew's been
  // shown. The GM sees all of it, or what the crew sees, and a faction the
  // crew hasn't been shown is drawn faint on hers.
  const webs = {};
  const webOf$ = (id) => (webs[id] ??= { sel: null, crew: false, list: false });
  function webSection(id) {
    const gm = isGm(id);
    const w = webOf$(id);
    const whole = docOf(id);
    const doc = gm && w.crew ? forPlayer(whole) : whole;
    const all = gm && !w.crew;
    const facs = doc.factions;
    const toCrew = (f) => f.threads.some((t) => t.to === "crew");
    if (facs.length < 2 && !facs.some(toCrew)) return gm && whole.factions.length > 1 ? webShell(id, gm, w, `<p class="cc-small">The crew hasn’t been shown enough of the world for a web yet.</p>`) : "";
    if (w.sel && w.sel !== "crew" && !find(doc, w.sel)) w.sel = null;
    // Each faction's seal goes with it, so the web can draw it (a player's
    // phone only ever has the seals of factions the crew's been shown).
    const nodes = facs.map((f) => ({ id: f.id, name: f.name, mini: f.mini, parent: f.parent, hidden: all && !f.shown.card, seal: f.seal ?? null }));
    const threads = facs.flatMap((f) => f.threads.map((t) => ({ from: f.id, to: t.to, kind: t.kind, s: t.s, text: t.text })));
    // Past sixteen factions (a whole city's, brought in) one ring's too much
    // for a phone, so it goes a faction's ties at a time, the way /worlds/
    // draws it: the busiest first, then whichever's picked or tapped.
    const walking = nodes.length > WALK;
    w.walking = walking;
    if (walking && !w.sel) w.sel = busiestOf({ nodes, threads });
    const L = walking ? (({ nodes: n, threads: t }) => webOf(n, t))(tiesOf({ nodes, threads }, w.sel, { crew: true })) : webOf(nodes, threads);
    const crewName = "The crew";
    // The list, for anyone who'd rather read the web than tap round it.
    if (w.list) return webShell(id, gm, w, webList(id, doc, all, crewName));
    const count = (fid) => L.threads.filter((t) => t.from === fid || t.to === fid).length;
    const pic = drawWeb(L, {
      esc,
      sel: w.sel,
      uid: "wb",
      attrs: (n) => `data-act="w" data-do="web" data-n="${esc(n)}"`,
      label: (nd) => `${nd.name}${nd.hidden ? ", hidden from the crew" : ""}, ${plural(count(nd.id), "tie", "ties")}`,
      crew: { name: crewName, label: `${crewName}, ${plural(count("crew"), "tie toward it", "ties toward it")}` },
    });
    const pick = walking ? `<label class="cc-field ww-pick">Whose ties <select data-wwpick="${esc(id)}"><option value="crew"${w.sel === "crew" ? " selected" : ""}>${esc(crewName)}</option>${[...facs].sort((a, b) => a.name.replace(/^The /, "").localeCompare(b.name.replace(/^The /, ""))).map((f) => `<option value="${esc(f.id)}"${w.sel === f.id ? " selected" : ""}>${esc(f.name)}${all && !f.shown.card ? " (hidden)" : ""}</option>`).join("")}</select></label>` : "";
    return webShell(id, gm, w, `${pick}${pic}${webPanel(id, doc, w.sel, all, crewName, nodes.some((x) => x.hidden))}`);
  }
  function webShell(id, gm, w, body) {
    const seg = gm ? `<div class="ww-seg" role="group" aria-label="Whose web"><button type="button" class="ww-seg-b" data-act="w" data-do="web-crew" data-v="0" aria-pressed="${!w.crew}">Everything</button><button type="button" class="ww-seg-b" data-act="w" data-do="web-crew" data-v="1" aria-pressed="${w.crew}">What the crew sees</button></div>` : "";
    const how = `<div class="ww-seg ww-how" role="group" aria-label="How to show the web"><button type="button" class="ww-seg-b" data-act="w" data-do="web-list" data-v="0" aria-pressed="${!w.list}">Picture</button><button type="button" class="ww-seg-b" data-act="w" data-do="web-list" data-v="1" aria-pressed="${Boolean(w.list)}">List</button></div>`;
    return `<section class="cc-sec ww-sec" data-wb="${esc(id)}" aria-labelledby="ww-h"><h2 id="ww-h">The web</h2><div class="ww-bar">${seg}${how}</div><div class="ww">${body}</div></section>`;
  }
  // A thread in a list, and how a faction sees the crew, under the web.
  const wwLine = (t, small = "") => `<li class="ww-t is-${t.kind === "hostile" ? "hostile" : "bond"}${t.s === "snapped" ? " is-snapped" : ""}"><span class="ww-k">${t.kind === "hostile" ? "Hostile" : "Friendly"}${t.s === "whole" ? "" : `, ${t.s}`}</span> <em>${esc(t.text)}</em>${small ? ` <small>${small}</small>` : ""}</li>`;
  const wwStand = (f, all) => (all || f.shown.threads ? `<span class="wb-stand is-${standingOf(f)}">${STANDING[standingOf(f)]}</span>` : "");
  const wwPage = (id, f) => `<a class="ww-go" href="${facHref(id, f)}" data-act="w" data-do="nav">${esc(f.name)}</a>`;
  // The whole web as a list: every faction with a thread, each of its threads
  // toward the crew or another faction once, under it.
  function webList(id, doc, all, crewName) {
    const crew = crewName === "The crew" ? "the crew" : crewName;
    const rows = boardOrder(doc).map((f) => {
      const ts = f.threads.filter((t) => t.to === "crew" || find(doc, t.to));
      if (!ts.length) return "";
      const hid = all && !f.shown.card;
      return `<li class="ww-f${hid ? " is-hidden" : ""}"><p class="ww-f-h">${wwPage(id, f)} ${wwStand(f, all)}${hid ? ' <span class="wb-badge">Hidden</span>' : ""}</p><ul class="ww-ts">${ts.map((t) => wwLine(t, t.to === "crew" ? `toward ${esc(crew)}` : `toward ${esc(midName(find(doc, t.to).name))}`)).join("")}</ul></li>`;
    }).join("");
    return `<div class="ww-panel ww-list">${rows ? `<ul class="ww-fs">${rows}</ul>` : '<p class="cc-small">No ties yet, either way.</p>'}</div>`;
  }
  // Under the web: a key, or the threads of whatever's been tapped, each way.
  function webPanel(id, doc, sel, all, crewName, faint) {
    const page = (f) => wwPage(id, f);
    const stand = (f) => wwStand(f, all);
    const line = wwLine;
    const say = (body) => `<div class="ww-panel" aria-live="polite">${body}</div>`;
    if (!sel) return say(`${webKey()}<p class="cc-small ww-hint">Tap a faction for its ties, or ${esc(crewName === "The crew" ? "the crew" : crewName)} for how the factions see ${isGm(id) ? "them" : "you"}.${faint ? " The faint ones are hidden from the crew." : ""}</p>`);
    if (sel === "crew") {
      const rows = doc.factions.filter((f) => f.threads.some((t) => t.to === "crew"));
      return say(`<h3 class="ww-h">How the factions see ${esc(crewName === "The crew" ? "the crew" : crewName)}</h3>${rows.length ? `<ul class="ww-fs">${rows.map((f) => `<li class="ww-f"><p class="ww-f-h">${page(f)} ${stand(f)}</p><ul class="ww-ts">${f.threads.filter((t) => t.to === "crew").map((t) => line(t)).join("")}</ul></li>`).join("")}</ul>` : '<p class="cc-small">No faction’s got a tie toward the crew yet.</p>'}`);
    }
    const f = find(doc, sel);
    if (!f) return say("");
    const toCrew = f.threads.filter((t) => t.to === "crew");
    const out = f.threads.filter((t) => t.to !== "crew" && find(doc, t.to));
    const back = doc.factions.flatMap((x) => (x.id === f.id ? [] : x.threads.filter((t) => t.to === f.id).map((t) => ({ t, x }))));
    const group = (h, items) => (items ? `<h4 class="ww-sub">${h}</h4><ul class="ww-ts">${items}</ul>` : "");
    const none = !toCrew.length && !out.length && !back.length;
    return say(`<h3 class="ww-h">${page(f)}</h3>${stand(f) ? `<p class="ww-f-h">${stand(f)}</p>` : ""}
      ${group("Toward the crew", toCrew.map((t) => line(t)).join(""))}
      ${group("Toward other factions", out.map((t) => line(t, `toward ${esc(midName(find(doc, t.to).name))}`)).join(""))}
      ${group("Other factions toward it", back.map(({ t, x }) => line(t, `from ${esc(midName(x.name))}`)).join(""))}
      ${none ? `<p class="cc-small">${all || f.shown.threads ? "No ties yet, either way." : "The crew hasn’t been shown its ties."}</p>` : ""}`);
  }

  // The board: the crew's card, then every faction (each mini faction under
  // the faction that made it), and for the GM, what she can bring in or add.
  // The GM's board past about eight factions: Find, the kinds of faction a
  // whole world has, and sorting by what's closing in or who's after the crew.
  const TOOLS_FROM = 9;
  const boards = {};
  const boardUi = (id) => (boards[id] ??= { sort: "board", find: "" });
  const words = (s) => String(s ?? "").toLowerCase().replace(/[’‘]/g, "'").split(/\s+/).filter(Boolean);
  const matches = (b, f) => words(b.find).every((w) => findWords(f).includes(w));
  // How much a faction's after the crew: its whole hostile threads toward
  // them, less its whole bond ones.
  const afterOf = (f) => f.threads.filter((t) => t.to === "crew" && t.s === "whole").reduce((n, t) => n + (t.kind === "hostile" ? 1 : -1), 0);
  function sortedFor(b, order) {
    if (b.sort === "board") return order;
    const at = new Map(order.map((f, i) => [f.id, i]));
    const key = b.sort === "close" ? (f) => [nearOf(f), 0] : (f) => [afterOf(f), nearOf(f)];
    return [...order].sort((x, y) => {
      const [a1, a2] = key(x);
      const [b1, b2] = key(y);
      return b1 - a1 || b2 - a2 || at.get(x.id) - at.get(y.id);
    });
  }
  const foundSay = (n, all) => (n === all ? "" : n ? `${plural(n, "faction", "factions")} of ${all}.` : "No faction on the board matches that.");
  function boardTools(id, order, shownN) {
    const b = boardUi(id);
    const chip = (doit, v, on, label) => `<button type="button" class="wb-chip-b" data-act="w" data-do="${doit}" data-v="${esc(v)}" aria-pressed="${on}">${label}</button>`;
    const sorts = `<div class="wb-chips" role="group" aria-label="Put them in order">${[["board", "Board order"], ["close", "Closing in"], ["after", "After the crew"]].map(([v, label]) => chip("wbsort", v, b.sort === v, label)).join("")}</div>`;
    return `<div class="wb-tools"><label class="cc-field wb-find"><span class="sr-only">Find a faction</span><input type="search" data-wbfind="${esc(id)}" value="${esc(b.find)}" placeholder="Find a faction, what it wants or its face" autocomplete="off" enterkeyhint="search"></label>
      ${sorts}<p class="cc-small wb-found" aria-live="polite">${foundSay(shownN, order.length)}</p></div>`;
  }
  // Find, as she types: the cards that don't match hide, without a redraw.
  document.addEventListener("input", (e) => {
    const box = e.target.closest?.("input[data-wbfind]");
    if (!box) return;
    const id = box.dataset.wbfind;
    const b = boardUi(id);
    b.find = box.value;
    const sec = box.closest(".wb-sec");
    if (!sec) return;
    const ws = words(b.find);
    let n = 0;
    const cards = [...sec.querySelectorAll(".wb-toks > .wb-tok")];
    for (const li of cards) {
      const on = ws.every((w) => li.dataset.find.includes(w));
      li.hidden = !on;
      if (on) n++;
    }
    const say = sec.querySelector(".wb-found");
    if (say) say.textContent = foundSay(n, cards.length);
  });

  function boardBody(id) {
    const gm = isGm(id);
    const doc = docOf(id);
    const k = camp(id);
    const order = boardOrder(doc);
    const say = status(id);
    if (!gm) {
      const list = order.length ? `<ul class="wb-toks wb-seals">${order.map((f) => token(id, f, doc, false)).join("")}</ul>` : "";
      const none = !k.at && online() ? '<p class="cc-lead">Opening the board…</p>' : !order.length ? `<p class="cc-lead">${esc(gmName(id))} hasn’t shown you any of the ${doc.build?.history?.length ? "factions" : "world"} yet. ${tip("wb-none", "The factions you find out about show up here, with whatever you’ve found out about each one.", "What shows up here")}</p>` : "";
      return `${say ? `<p class="cc-small pt-status">${say}</p>` : ""}${list}${none}`;
    }
    const tools = order.length >= TOOLS_FROM;
    const b = boardUi(id);
    const seen = sortedFor(tools ? b : { sort: "board" }, order);
    const on = (f) => !tools || matches(b, f);
    const list = order.length ? `<ul class="wb-toks wb-seals">${seen.map((f) => token(id, f, doc, true, { hide: !on(f) })).join("")}</ul>` : "";
    const shownCount = doc.factions.filter((f) => f.shown.card).length;
    const lead = order.length
      ? `<p class="cc-small wb-sum">${plural(doc.factions.length, "faction", "factions")} on the board, ${shownCount ? `${shownCount} shown to the crew` : "none of them shown to the crew yet"}.</p>`
      : `<p class="cc-lead">Nothing on the board yet. ${tip("wb-none", "Put up anyone with an agenda: a gang, a guild, a court. Nothing on it shows on your players’ phones till you show it to them.", "Starting the board")}</p>`;
    return `${say ? `<p class="cc-small pt-status">${say}</p>` : ""}${lead}${tools ? boardTools(id, order, order.filter(on).length) : ""}${list}
      <div class="cc-folds wb-adds">${newFold()}</div>`;
  }

  // The line saying whose a fan-made world is, and the companies' notices, at
  // the foot of its World screen and tab. A player gets the world's id once
  // they've been shown any of it (buildForPlayer()).
  function whoseFoot(id) {
    const x = wholeIn(docOf(id).build?.world);
    if (!x || x.own || !x.whose) return "";
    return `<footer class="wb-whose"><p>${esc(x.whose)}</p>${(x.notices ?? []).map((n) => `<p class="wb-notice">${esc(n)}</p>`).join("")}</footer>`;
  }

  function newFold() {
    return fold("new", "Add a faction", "Anyone with an agenda", `<form class="cc-form pt-form wb-add" data-form="w-new">
      <label class="cc-field">Its name <input name="name" maxlength="${MAX.name}" autocomplete="off" required></label>
      <label class="cc-field">What it is <input name="is" maxlength="${MAX.words}" autocomplete="off"></label>
      <label class="cc-field">What it wants <input name="want" maxlength="${MAX.words}" autocomplete="off"></label>
      <label class="cc-field">What it’s doing about it now, its agenda <input name="agenda" maxlength="${MAX.line}" autocomplete="off"></label>
      <label class="cc-field">Its face, the person the crew deals with <input name="face" maxlength="${MAX.words}" autocomplete="off"></label>
      <label class="cc-field">Its secret <input name="secret" maxlength="${MAX.words}" autocomplete="off"></label>
      <div class="cc-row"><button type="submit" class="button primary">Put it on the board</button></div></form>`);
  }

  // ------------------------------------------------------------ one faction's page

  // A line on a resource or asset list: its words, its ticks, and what's
  // tapped most (ticking one off), with Change for the rest.
  function lineView(id, f, l, x, gm, doc) {
    const key = editingKey(f, `${l}:${x.id}`);
    if (gm && ui.editing === key) return `<li class="pt-line wb-editing">${lineForm(f, l, x, doc)}</li>`;
    const ticks = x.x > 1 ? `<span class="wb-ticks" role="img" aria-label="${x.left} of ${x.x} left">${Array.from({ length: x.x }, (_, i) => `<i class="${i < x.left ? "is-on" : ""}"></i>`).join("")}</span>` : "";
    const chips = l === "assets" ? `${x.off ? ' <span class="chip sm pt-chip is-off">Out of action</span>' : ""}` : "";
    const body = `<p><b>${esc(x.text)}</b>${x.x > 1 ? ` <small>×${x.x}</small>` : ""}${chips}</p>${ticks}${l === "assets" && x.does ? `<p class="pt-does">${esc(x.does)}</p>` : ""}`;
    if (!gm) return `<li class="pt-line${x.off ? " is-off" : ""}"><div class="pt-line-in">${body}</div></li>`;
    return `<li class="pt-line${x.off ? " is-off" : ""}"><div class="pt-line-in">${body}</div>
      <div class="cc-row wb-line-row"><button type="button" class="button sm" data-act="w" data-do="tick" data-f="${esc(f.id)}" data-l="${l}" data-lid="${esc(x.id)}">${x.left <= 1 ? "It’s gone" : "Tick one off"}</button>${x.left < x.x ? `<button type="button" class="button sm" data-act="w" data-do="tick" data-f="${esc(f.id)}" data-l="${l}" data-lid="${esc(x.id)}" data-by="-1">One back</button>` : ""}
      ${l === "assets" ? `<button type="button" class="button sm" data-act="w" data-do="paid" data-f="${esc(f.id)}" data-lid="${esc(x.id)}">${x.off ? "It’s back" : "Out of action"}</button>` : ""}
      <button type="button" class="button sm" data-act="w" data-do="edit" data-k="${esc(key)}" aria-label="Change ${esc(x.text)}">Change</button></div></li>`;
  }
  function giveTo(f, doc) {
    const others = doc.factions.filter((y) => y.id !== f.id);
    return others.length ? `<label class="cc-field">Give it to another faction <select name="give"><option value="">No, it stays with ${esc(midName(f.name))}</option>${others.map((y) => `<option value="${esc(y.id)}">${esc(y.name)}</option>`).join("")}</select></label>` : "";
  }
  const timesField = (x) => `<label class="cc-field">How many it’s got <select name="x">${Array.from({ length: MAX.x }, (_, i) => i + 1).map((n) => `<option value="${n}"${n === (x?.x ?? 1) ? " selected" : ""}>×${n}</option>`).join("")}</select></label>`;
  function lineForm(f, l, x, doc) {
    const del = `<button type="button" class="button danger" data-act="w" data-do="drop" data-f="${esc(f.id)}" data-l="${l}" data-lid="${esc(x.id)}">${sure(`drop-${x.id}`, "Tap again to take it off", "Take it off the card")}</button>`;
    const extra = l === "res" ? `${timesField(x)}${giveTo(f, doc)}`
      : l === "assets" ? `<label class="cc-field">What it does <input name="does" maxlength="${MAX.words}" autocomplete="off" value="${esc(x.does)}"></label>
        <label class="pt-check"><input type="checkbox" name="power"${x.power ? " checked" : ""}> It’s people who turn up when it calls</label>
        <label class="pt-check"><input type="checkbox" name="off"${x.off ? " checked" : ""}> Out of action</label>${timesField(x)}${giveTo(f, doc)}`
      : l === "agendas" ? `<label class="cc-field">How close it is <select name="die">${SIZES.map((s) => `<option value="${s}"${s === x.die ? " selected" : ""}>${s / 2} of 6, ${ago(s)}</option>`).join("")}</select></label>
        <label class="cc-field">What happens when it does <input name="then" maxlength="${MAX.words}" autocomplete="off" value="${esc(x.then)}"></label>`
      : `${kindField(x.kind)}${l === "threads" ? toField(f, doc, x.to) : ""}`;
    return `<form class="cc-form pt-form" data-form="w-line" data-f="${esc(f.id)}" data-l="${l}" data-lid="${esc(x.id)}">
      <label class="cc-field">Its words <input name="text" maxlength="${l === "res" || l === "assets" ? MAX.name : MAX.line}" autocomplete="off" required value="${esc(x.text)}"></label>${extra}
      <div class="cc-row"><button type="submit" class="button primary">Save</button><button type="button" class="button" data-act="w" data-do="cancel">Cancel</button>${del}</div></form>`;
  }
  const kindField = (kind = "bond") => `<fieldset class="wb-kind"><legend>Which kind</legend><label class="pt-check"><input type="radio" name="kind" value="bond"${kind !== "hostile" ? " checked" : ""}> Friendly</label><label class="pt-check"><input type="radio" name="kind" value="hostile"${kind === "hostile" ? " checked" : ""}> Hostile</label></fieldset>`;
  const toField = (f, doc, to = "crew") => `<label class="cc-field">Toward <select name="to"><option value="crew"${to === "crew" ? " selected" : ""}>The crew</option>${doc.factions.filter((y) => y.id !== f.id).map((y) => `<option value="${esc(y.id)}"${to === y.id ? " selected" : ""}>${esc(y.name)}</option>`).join("")}</select></label>`;
  function addForm(f, l, label, doc) {
    const extra = l === "res" ? timesField()
      : l === "assets" ? `<label class="cc-field">What it does <input name="does" maxlength="${MAX.words}" autocomplete="off"></label>
        <label class="pt-check"><input type="checkbox" name="power"> It’s people who turn up when it calls</label>${timesField()}`
      : l === "agendas" ? `<label class="cc-field">How close it is <select name="die">${SIZES.map((s) => `<option value="${s}">${s / 2} of 6, ${ago(s)}</option>`).join("")}</select></label>`
      : `${kindField()}${l === "threads" ? toField(f, doc) : ""}`;
    return `<form class="cc-form pt-form pt-add" data-form="w-add" data-f="${esc(f.id)}" data-l="${l}">
      <label class="cc-field">${label} <input name="text" maxlength="${l === "res" || l === "assets" ? MAX.name : MAX.line}" autocomplete="off"></label>${extra}
      <div class="cc-row"><button type="submit" class="button">Add it</button></div></form>`;
  }
  // Show it to the crew, or hide it again: a small switch in each part's
  // header, the GM's. A part waits till the crew's been shown the faction,
  // and the secret takes a second tap.
  function switchFor(f, p) {
    const on = Boolean(f.shown.card && f.shown[p]);
    const sure = p === "secret" && !on && ui.sure === `secret-${f.id}`;
    const state = sure ? "Tap again" : on ? "Shown" : "Hidden";
    const flip = ui.flip === `${f.id}:${p}` ? " is-flip" : "";
    const name = sure ? "Tap again to show the crew its secret" : `Show the crew ${PART_NAMES[p]}`;
    return `<button type="button" class="wb-sw${on ? " is-on" : ""}${sure ? " is-sure" : ""}${flip}" role="switch" aria-checked="${on}" aria-label="${name}" data-act="w" data-do="show" data-f="${esc(f.id)}" data-p="${p}"${f.shown.card ? "" : " disabled"}><span class="wb-sw-t" aria-hidden="true"><i></i></span><span class="wb-sw-w" aria-hidden="true">${state}</span></button>`;
  }

  function threadLine(id, f, l, t, gm, doc) {
    const key = editingKey(f, `${l}:${t.id}`);
    if (gm && ui.editing === key) return `<li class="pt-line wb-editing">${lineForm(f, l, t, doc)}</li>`;
    const toward = l === "threads" ? (t.to === "crew" ? "toward the crew" : `toward ${esc(midName(find(doc, t.to)?.name ?? "a faction that’s gone"))}`) : "";
    const state = t.s === "whole" ? "" : ` <span class="chip sm wb-chip is-${t.s}">${t.s === "strained" ? "Strained" : "Snapped"}</span>`;
    const words = `<p class="wb-thread is-${t.kind}${t.s === "snapped" ? " is-snapped" : ""}"><span class="wb-kind-mark">${t.kind === "hostile" ? "Hostile" : "Friendly"}</span> <em>${esc(t.text)}</em>${state}${toward ? ` <small>${toward}</small>` : ""}</p>`;
    if (!gm) return `<li class="pt-line"><div class="pt-line-in">${words}</div></li>`;
    const moves = t.s === "snapped" ? `<button type="button" class="button sm" data-act="w" data-do="drop" data-f="${esc(f.id)}" data-l="${l}" data-lid="${esc(t.id)}">${sure(`drop-${t.id}`, "Tap again to take it off", "Take it off")}</button>`
      : `<button type="button" class="button sm" data-act="w" data-do="strain" data-f="${esc(f.id)}" data-l="${l}" data-lid="${esc(t.id)}">${t.s === "strained" ? "Strain it again, it snaps" : "Strain it"}</button>${t.s === "strained" ? `<button type="button" class="button sm" data-act="w" data-do="strain" data-to="mend" data-f="${esc(f.id)}" data-l="${l}" data-lid="${esc(t.id)}">Mend it</button>` : ""}`;
    return `<li class="pt-line"><div class="pt-line-in">${words}</div><div class="cc-row wb-line-row">${moves}<button type="button" class="button sm" data-act="w" data-do="edit" data-k="${esc(key)}" aria-label="Change ${esc(t.text)}">Change</button></div></li>`;
  }

  // How a faction sees the crew, and why: its threads toward them, which of
  // them count (only whole ones, so a strained one doesn't), by standingOf().
  function whyPanel(f, gm) {
    const you = gm ? "the crew" : "you";
    const toCrew = f.threads.filter((t) => t.to === "crew");
    const whole = toCrew.filter((t) => t.s === "whole");
    const b = whole.filter((t) => t.kind === "bond").length;
    const h = whole.length - b;
    const s = standingOf(f);
    const lead = !toCrew.length ? `It hasn’t got a tie toward ${you} yet.`
      : s === "friendly" ? `More of its ties toward ${you} are friendly than hostile.`
      : s === "hostile" ? `More of its ties toward ${you} are hostile than friendly.`
      : `Its friendly and hostile ties toward ${you} even out.`;
    const said = (t) => (t.s === "whole" ? "" : t.s === "strained" ? "strained, so it doesn’t count for now" : "snapped, so it doesn’t count");
    const list = toCrew.length ? `<ul class="wb-why-l">${toCrew.map((t) => `<li class="ww-t is-${t.kind === "hostile" ? "hostile" : "bond"}${t.s === "snapped" ? " is-snapped" : ""}"><span class="ww-k">${t.kind === "hostile" ? "Hostile" : "Friendly"}</span> <em>${esc(t.text)}</em> <small>${said(t)}</small></li>`).join("")}</ul>` : "";
    return `<div class="wb-why" id="wb-why-${esc(f.id)}"><p>${lead}</p>${list}</div>`;
  }

  // What's new on a faction's page for a player: worked out when the page
  // opens, and kept while it's open. Opening it marks the lot opened, so it
  // isn't New the next time, and what's shown while it's open is New too.
  function newOnPage(id, f) {
    const add = newOf(id, f);
    if (ui.newOn?.f !== f.id) ui.newOn = { f: f.id, parts: [] };
    if (add.length) {
      ui.newOn.parts = [...new Set([...ui.newOn.parts, ...add])];
      openedOf(id)[f.id] = shownOf(f);
      keep();
    }
    return ui.newOn.parts;
  }

  // A faction's own small web: just its ties, with it lit in the middle of
  // them. A tap on another faction opens that one's page.
  function ownWeb(id, f, doc, gm) {
    const nodes = doc.factions.map((x) => ({ id: x.id, name: x.name, mini: x.mini, parent: x.parent, hidden: gm && !x.shown.card, seal: x.seal ?? null }));
    const threads = doc.factions.flatMap((x) => x.threads.map((t) => ({ from: x.id, to: t.to, kind: t.kind, s: t.s, text: t.text })));
    if (!threads.some((t) => (t.from === f.id && (t.to === "crew" || find(doc, t.to))) || t.to === f.id)) return "";
    const T = tiesOf({ nodes, threads }, f.id, { crew: true });
    const L = webOf(T.nodes, T.threads);
    const crewName = "The crew";
    const pic = drawWeb(L, {
      esc,
      sel: f.id,
      uid: "wf",
      attrs: (n) => `data-act="w" data-do="fweb" data-n="${esc(n)}"`,
      label: (nd) => (nd.id === f.id ? `${nd.name}, in the whole web` : `${nd.name}${nd.hidden ? ", hidden from the crew" : ""}, its page`),
      crew: { name: crewName, label: `${crewName}, how every faction sees ${gm ? "them" : "you"}` },
    });
    const back = doc.factions.flatMap((x) => (x.id === f.id ? [] : x.threads.filter((t) => t.to === f.id).map((t) => ({ t, x }))));
    const list = back.length ? `<div class="ww-panel"><h3 class="ww-sub">Other factions toward it</h3><ul class="ww-ts">${back.map(({ t, x }) => wwLine(t, `from ${esc(midName(x.name))}`)).join("")}</ul></div>` : "";
    return `<section class="cc-sec ww-sec ww-own" data-wb="${esc(id)}" aria-labelledby="ww-own-h"><h2 id="ww-own-h">Its ties</h2><div class="ww">${pic}${list}</div></section>`;
  }

  // The board with one faction's card shown, for her look at what the crew
  // will see before she's shown it.
  function withCard(doc, fid) {
    const out = structuredClone(doc);
    const f = find(out, fid);
    if (f) f.shown = { ...f.shown, card: true };
    return out;
  }

  function factionView(id, fid) {
    const isHers = isGm(id);
    const whole = docOf(id);
    // Her look at what the crew sees: the crew's page, from forPlayer() on
    // her own board, with nothing she can change.
    const preview = isHers && ui.asCrew === fid && Boolean(find(whole, fid));
    const gm = isHers && !preview;
    const doc = preview ? forPlayer(withCard(whole, fid)) : whole;
    const f = find(doc, fid);
    // Back to the World tab or the page she came from, or the board.
    const [back, backLabel] = P.backOf(id, isHers ? "The board" : "The world");
    const top = topbar(back, backLabel);
    if (!f) {
      return `${top}<header class="cc-camp-head"><p class="kicker">Faction</p><h1>Not on the board</h1></header>
        <div class="cc-note is-warn"><p>${camp(id).at || !online() ? "That faction isn’t on the board any more, or the crew hasn’t been shown it." : "Opening the board…"}</p></div>`;
    }
    const maker = f.mini ? (f.parent === "crew" ? "the crew" : find(doc, f.parent)?.name ?? "") : "";
    // Names on the card link to the pages and factions they name.
    const rich = P.richFor(id, doc);
    const standing = gm || f.shown.threads ? standingOf(f) : null;
    const say = status(id);
    const fresh = !isHers ? newOnPage(id, f) : [];
    const nb = (p) => (fresh.includes(p) ? NEW : "");
    const known = knownOf(f);

    // Its words: name, what it is, Want and Face.
    const wordsKey = editingKey(f, "words");
    const words = gm && ui.editing === wordsKey
      ? `<form class="cc-form pt-form wb-editing" data-form="w-words" data-f="${esc(f.id)}">
        <label class="cc-field">Its name <input name="name" maxlength="${MAX.name}" autocomplete="off" required value="${esc(f.name)}"></label>
        <label class="cc-field">What it is <input name="about" maxlength="${MAX.words}" autocomplete="off" value="${esc(f.about)}" ></label>
        <label class="cc-field">What it always wants <input name="want" maxlength="${MAX.words}" autocomplete="off" value="${esc(f.want)}"></label>
        <label class="cc-field">Its face, the person the crew deals with <input name="face" maxlength="${MAX.words}" autocomplete="off" value="${esc(f.face)}"></label>
        <div class="cc-row"><button type="submit" class="button primary">Save</button><button type="button" class="button" data-act="w" data-do="cancel">Cancel</button></div></form>`
      : `<dl class="wb-words">${f.want ? `<div><dt>Wants</dt><dd><em>${rich(f.want, f.id)}</em></dd></div>` : ""}${f.face ? `<div><dt>Face</dt><dd>${rich(f.face, f.id)}${gm ? P.faceOf(id, f, doc) : ""}</dd></div>` : ""}</dl>
        ${gm ? `<button type="button" class="pt-reword" data-act="w" data-do="edit" data-k="${esc(wordsKey)}">Change its name, what it wants and its face</button>` : ""}`;
    const kicker = `${f.mini ? `Part of ${maker ? esc(midName(maker)) : "a bigger one"}` : "Faction"}${nb("card") ? ` ${NEW}` : ""}`;
    const stand = standing ? `<button type="button" class="wb-stand wb-stand-b is-${standing}" data-act="w" data-do="why" data-f="${esc(f.id)}" aria-expanded="${ui.why === f.id}"${ui.why === f.id ? ` aria-controls="wb-why-${esc(f.id)}"` : ""}>${STANDING[standing]}<span class="wb-stand-q" aria-hidden="true">${ui.why === f.id ? "−" : "?"}</span></button>`
      : `<p class="wb-stand is-unknown">You don’t know how it sees you</p>`;
    const head = `<header class="cc-camp-head wb-head wb-fhead"><span class="wb-head-seal">${kitSeal(f.seal, { size: "lg" })}</span><div class="wb-head-in"><p class="kicker is-gm">${kicker}</p><h1>${esc(f.name)}</h1>${stand}</div></header>
      ${ui.why === f.id && standing ? whyPanel(f, gm) : ""}${f.about ? `<p class="cc-small wb-about">${rich(f.about, f.id)}</p>` : ""}`;
    // How much the crew knows: the pips on a player's phone, and one line at
    // the top of hers, with the card's own switch and her look at their page.
    const told = PARTS.filter((p) => f.shown[p]).map((p) => PART_NAMES[p]);
    const knows = isHers && !preview
      ? `<div class="wb-crewline${f.shown.card ? " is-on" : ""}"><p>${pips(known, f.shown.card ? `The crew knows ${known} of 8` : "Hidden from the crew")}<span>${f.shown.card ? `The crew knows ${known} of 8: its name, what it wants and its face${told.length ? `, ${told.join(", ").replace(/, ([^,]*)$/, " and $1")}` : ""}.` : "The crew hasn’t been shown it yet. Its parts wait till they have."}</span></p>
        <div class="cc-row"><button type="button" class="button sm${f.shown.card ? "" : " primary"}" data-act="w" data-do="show" data-f="${esc(f.id)}" data-p="card" aria-pressed="${f.shown.card}">${f.shown.card ? "Hide it from the crew" : `Show the crew ${esc(midName(f.name))}`}</button><button type="button" class="button sm" data-act="w" data-do="ascrew" data-f="${esc(f.id)}">What the crew sees</button></div></div>`
      : `<p class="wb-knows">${pips(known, `${known} of 8 found out`)}<span>${known} of 8 found out</span></p>`;
    const previewBar = preview ? `<div class="wb-preview" role="status"><p>${find(whole, fid).shown.card ? "This is what the crew sees of it now." : "The crew can’t see it yet. Once you show it, this is what they get."}</p><button type="button" class="button sm" data-act="w" data-do="ascrew" data-f="${esc(f.id)}" data-v="0">Back to yours</button></div>` : "";
    const card = `<div class="wb-card card" data-glow="${!isHers && lit[id]?.includes(f.id) ? "1" : ""}">
        ${words}</div>`;

    // Its parts, each a fold that reads at a glance. Hers carry a switch in
    // the header, and a player's say New on what's just been shown.
    // In the same order on every faction.
    const parts = [];
    const byPart = {};
    const put = (p, html) => (byPart[p] = gm ? `<div class="wb-part" data-p="${p}">${html}${switchFor(f, p)}</div>` : html);
    const powerAssets = f.assets.filter((a) => a.power);
    const otherAssets = f.assets.filter((a) => !a.power);
    const list = (l, items) => (items.length ? `<ul class="pt-lines">${items.map((x) => lineView(id, f, l, x, gm, doc)).join("")}</ul>` : "");
    if (gm || f.shown.power) {
      put("power", part(`power-${f.id}`, "Who it can call on", powerAssets.length ? few(powerAssets.map((x) => (x.off ? `<s>${esc(x.text)}</s>` : esc(x.text))), 4) : "Nobody yet",
        `${list("assets", powerAssets)}${gm ? addForm(f, "assets", "Someone who turns up when it calls", doc).replace('name="power">', 'name="power" checked>') : ""}`, nb("power")));
    }
    if (gm || f.shown.agenda) {
      const agendas = f.agendas.map((a) => {
        const key = editingKey(f, `agendas:${a.id}`);
        if (gm && ui.editing === key) return `<li class="pt-line wb-editing">${lineForm(f, "agendas", a, doc)}</li>`;
        return `<li class="pt-project wb-agenda${a.done ? " is-done" : ""}"><div class="wb-agenda-in"><p><b>${esc(a.text)}</b>${a.done ? ' <span class="chip sm pt-chip">It’s happened</span>' : ""}</p>${ladder(a)}<p class="pt-does">${a.done ? "" : `Step ${stepOf(a)} of 6, ${ago(a.die)}.`}${a.then ? ` ${esc(a.then)}` : ""}</p></div>
          ${gm ? `<div class="cc-row">${a.done ? `<button type="button" class="button sm" data-act="w" data-do="climb" data-f="${esc(f.id)}" data-lid="${esc(a.id)}" data-by="-1">Not yet</button><button type="button" class="button sm" data-act="w" data-do="drop" data-f="${esc(f.id)}" data-l="agendas" data-lid="${esc(a.id)}">${sure(`drop-${a.id}`, "Tap again to take it off", "It’s done with, take it off")}</button>`
            : `<button type="button" class="button sm" data-act="w" data-do="climb" data-f="${esc(f.id)}" data-lid="${esc(a.id)}" data-by="-1"${a.die <= 2 ? " disabled" : ""}>Set back</button><button type="button" class="button sm primary" data-act="w" data-do="climb" data-f="${esc(f.id)}" data-lid="${esc(a.id)}" data-by="1">${a.die >= 12 ? "It happens" : "A step closer"}</button>`}
            <button type="button" class="button sm" data-act="w" data-do="edit" data-k="${esc(key)}" aria-label="Change ${esc(a.text)}">Change</button></div>` : ""}</li>`;
      }).join("");
      put("agenda", part(`agenda-${f.id}`, "Agendas", f.agendas.length ? `<span class="cc-gl-wrap">${f.agendas.map((a) => `<span class="cc-gl">${esc(a.text)} <small>${a.done ? "happened" : ago(a.die)}</small></span>`).join("")}</span>` : "None on the go",
        `${agendas ? `<ul class="pt-lines">${agendas}</ul>` : ""}${gm && f.agendas.length < MAX.agendas ? addForm(f, "agendas", "A new agenda", doc) : ""}`,
        nb("agenda"), ["About agendas", "What it’s doing right now. Move it a step closer whenever you think it’s got somewhere, and set it back when the crew gets in the way. After the sixth step it happens."]));
    }
    if (gm || f.shown.threads) {
      const crewT = f.threads.filter((t) => t.to === "crew");
      const others = f.threads.filter((t) => t.to !== "crew" && find(doc, t.to));
      put("threads", part(`threads-${f.id}`, "Ties", `${STANDING[standingOf(f)]}${others.length ? ` <small>· ${plural(others.length, "toward another faction", "toward other factions")}</small>` : ""}`,
        `${crewT.length || others.length ? `<ul class="pt-lines">${[...crewT, ...others].map((t) => threadLine(id, f, "threads", t, gm, doc)).join("")}</ul>` : '<p class="cc-small">None yet.</p>'}${gm ? addForm(f, "threads", "A new tie", doc) : ""}`,
        nb("threads"), ["About its ties", "How it sees the crew and the other factions, a line for each thing that’s happened between them. Mostly friendly ones toward the crew and it’s friendly, mostly hostile and it’s hostile."]));
    }
    if (gm || f.shown.bonds) {
      const groups = BONDS.map(([l, label]) => `<div class="wb-bond"><h3>${label}</h3>${f[l].length ? `<ul class="pt-lines">${f[l].map((t) => threadLine(id, f, l, t, gm, doc)).join("")}</ul>` : '<p class="cc-small">None yet.</p>'}${gm ? addForm(f, l, `Something about its ${label}`, doc) : ""}</div>`).join("");
      const count = f.pub.length + f.mor.length + f.loy.length;
      put("bonds", part(`bonds-${f.id}`, "How it’s doing", count ? BONDS.filter(([l]) => f[l].length).map(([l, label]) => `${label} <small>${f[l].length}</small>`).join(" · ") : "Nothing yet",
        groups,
        nb("bonds"), ["How it’s doing", "What people think of it, how its own people feel, and who’s loyal to it."]));
    }
    if (gm || f.shown.res) {
      put("res", part(`res-${f.id}`, "Resources", f.res.length ? `${few(f.res.map((x) => `${esc(x.text)}${x.x > 1 ? ` ×${x.x}` : ""}`), 4)}` : "None",
        `${list("res", f.res)}${gm ? addForm(f, "res", "A new resource", doc) : ""}`,
        nb("res"), ["About its resources", "Where its money and supplies come from, a line each."]));
    }
    if (gm || f.shown.assets) {
      put("assets", part(`assets-${f.id}`, "What else it’s got", otherAssets.length ? few(otherAssets.map((x) => (x.off ? `<s>${esc(x.text)}</s>` : esc(x.text))), 4) : "None",
        `${list("assets", otherAssets)}${gm ? addForm(f, "assets", "Something it’s got", doc) : ""}`,
        nb("assets")));
    }
    if (gm || f.shown.secret) {
      const key = editingKey(f, "secret");
      const body = gm && ui.editing === key
        ? `<form class="cc-form pt-form wb-editing" data-form="w-secret" data-f="${esc(f.id)}"><label class="cc-field">Its secret <input name="secret" maxlength="${MAX.line}" autocomplete="off" value="${esc(f.secret)}"></label>
          <label class="cc-field">The rest of it <input name="more" maxlength="${MAX.words}" autocomplete="off" value="${esc(f.more)}"></label>
          <div class="cc-row"><button type="submit" class="button primary">Save</button><button type="button" class="button" data-act="w" data-do="cancel">Cancel</button></div></form>`
        : `${f.secret ? `<p class="wb-secret"><em>${esc(bare(f.secret))}.</em> ${esc(f.more)}</p>` : '<p class="cc-small">No secret written yet.</p>'}${gm ? `<button type="button" class="pt-reword" data-act="w" data-do="edit" data-k="${esc(key)}">Change its secret</button>` : ""}`;
      put("secret", part(`secret-${f.id}`, "Secret", f.secret ? `<em>${esc(f.secret)}</em>` : "Not written yet", body, nb("secret")));
    }
    for (const p of PARTS) if (byPart[p]) parts.push(byPart[p]);
    if (!f.mini && gm) {
      const kids = minisOf(doc, f.id);
      const can = kids.length < MAX.minis;
      const form = can ? `<form class="cc-form pt-form pt-add" data-form="w-mini" data-f="${esc(f.id)}">
        <label class="cc-field">Its name <input name="name" maxlength="${MAX.name}" autocomplete="off"></label>
        <label class="cc-field">A resource it takes with it <select name="res"><option value="">None</option>${f.res.map((x) => `<option value="${esc(x.id)}">${esc(x.text)}</option>`).join("")}</select></label>
        <label class="cc-field">Something else it takes with it <select name="asset"><option value="">None</option>${f.assets.map((x) => `<option value="${esc(x.id)}">${esc(x.text)}</option>`).join("")}</select></label>
        <label class="cc-field">How it feels about ${esc(midName(f.name))} <input name="loy" maxlength="${MAX.line}" autocomplete="off"></label>${kindField()}
        <div class="cc-row"><button type="submit" class="button">Make it</button></div></form>` : `<p class="cc-small">That’s three, which is as many as fit under one.</p>`;
      parts.push(part(`minis-${f.id}`, "Smaller factions under it", kids.length ? few(kids.map((x) => esc(x.name)), 3) : "None yet",
        `${kids.length ? `<ul class="wb-toks wb-seals">${kids.map((x) => token(id, x, doc, gm)).join("")}</ul>` : ""}${form}`));
    }
    if (gm) {
      const key = editingKey(f, "note");
      const body = ui.editing === key
        ? `<form class="cc-form pt-form wb-editing" data-form="w-note" data-f="${esc(f.id)}"><label class="cc-field">Your note <textarea name="note" maxlength="${MAX.note}" rows="4">${esc(f.note)}</textarea></label>
          <div class="cc-row"><button type="submit" class="button primary">Save</button><button type="button" class="button" data-act="w" data-do="cancel">Cancel</button></div></form>`
        : `${f.note ? `<p>${esc(f.note)}</p>` : '<p class="cc-small">Nothing yet.</p>'}<button type="button" class="pt-reword" data-act="w" data-do="edit" data-k="${esc(key)}">${f.note ? "Change it" : "Write one"}</button>`;
      const sealFold = SP.fold(id, f, doc);
      if (sealFold) parts.push(sealFold);
      parts.push(part(`note-${f.id}`, "Your note", f.note ? esc(f.note.slice(0, 80)) + (f.note.length > 80 ? "…" : "") : "Only you see it", body, "", ["About your note", "Anything you want to remember about it. It never goes to the crew."]));
    }
    // What the crew's still to find out, as sealed rows, the same on every faction.
    const still = gm ? [] : PARTS.filter((p) => !f.shown[p]);
    const sealed = still.length ? `<section class="wb-sealed" aria-labelledby="wb-sealed-h"><h2 id="wb-sealed-h" class="wb-sealed-h">Still to find out</h2><ul>${still.map((p) => `<li>${kitSeal(null, { size: "sm", blank: true })}<span>${cap(PART_NAMES[p])}</span></li>`).join("")}</ul></section>` : "";
    const end = gm ? `<section class="cc-sec" aria-labelledby="wb-off"><h2 id="wb-off" class="sr-only">Taking it off</h2>
      <div class="cc-row"><button type="button" class="button danger" data-act="w" data-do="gone" data-f="${esc(f.id)}">${sure(`gone-${f.id}`, "Tap again to take it off the board", "Take it off the board")}</button></div></section>` : "";
    if (!isHers) lit[id] = [];
    const more = preview ? "" : `${P.factionMentions(id, f, doc)}${M.onMaps(id, { k: "f", id: f.id })}`;
    return `${top}<div class="wb${preview ? " is-preview" : ""}" data-wb="${esc(id)}">${previewBar}${head}${knows}${say ? `<p class="cc-small pt-status">${say}</p>` : ""}${card}<div class="cc-folds wb-parts">${parts.join("")}</div>${sealed}${ownWeb(id, f, doc, gm)}${more}${end}</div>`;
  }

  // ------------------------------------------------------------ the screens

  function view(v) {
    load();
    if (!sync.me) {
      return `${topbar("/characters/", "Characters")}<header class="cc-camp-head"><p class="kicker">The world</p><h1>${esc(nameOf(v.id))}</h1></header><div class="cc-note is-warn"><p>Sign in to see your campaigns. <a href="/account/">Sign in</a></p></div>`;
    }
    // What's New on a faction's page lasts while it's open.
    if (!v.f) ui.newOn = null;
    if (v.f) return factionView(v.id, v.f);
    if (v.p) return P.pageView(v.id, v.p);
    if (v.m) return M.mapView(v.id, v.m, v.pin);
    const gm = isGm(v.id);
    return `${topbar(`/characters/?camp=${encodeURIComponent(v.id)}`, nameOf(v.id))}
      <header class="cc-camp-head wb-head"><p class="kicker${gm ? " is-gm" : ""}">The world</p><h1>${esc(nameOf(v.id))}</h1>${gm ? "" : `<p class="cc-small">What ${esc(gmName(v.id))}’s shown the crew so far.</p>`}</header>
      ${worldBody(v.id, gm)}
      ${webSection(v.id)}${S.section(v.id)}${P.sections(v.id)}${M.section(v.id)}${whoseFoot(v.id)}${gm ? "" : unlit(v.id)}`;
  }
  // The top of the World screen. A player's opens on what's changed since they
  // last looked, then what's closing in and who's who. Hers is her board.
  function worldBody(id, gm) {
    const board = `<section class="cc-sec wb-sec" data-wb="${esc(id)}" aria-labelledby="wb-h"><h2 id="wb-h">${gm ? "The board" : "Who’s who"}</h2>${boardBody(id)}</section>`;
    return gm ? board : `${sinceSection(id)}${closingSection(id, docOf(id))}${board}`;
  }
  // What's just been shown lights up once, then it's like the rest.
  function unlit(id) {
    lit[id] = [];
    return "";
  }

  // The way in from the campaign's page, with a glance at the board.
  function tile(id) {
    load();
    const k = camp(id);
    const doc = docOf(id);
    const gm = isGm(id);
    const n = doc.factions.length;
    const { places, people } = P.count(doc);
    const maps = doc.maps.length;
    const shown = doc.factions.filter((f) => f.shown.card).length + doc.pages.filter((p) => p.shown.page).length + doc.maps.filter((m) => m.shown).length;
    const all = [n ? plural(n, "faction", "factions") : "", places.length ? plural(places.length, "place", "places") : "", people.length ? plural(people.length, "person", "people") : "", maps ? plural(maps, "map", "maps") : ""].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " and $1");
    const glance = gm
      ? all ? `${all} in the world, ${shown ? `${shown} shown to the crew` : "none shown to the crew yet"}.` : "Nothing in the world yet. Add places, people, factions and maps, and show the crew what they find out."
      : all ? `${esc(gmName(id))}’s shown the crew ${all}.` : k.at ? `${esc(gmName(id))} hasn’t shown the crew any of the world yet.` : "Whatever the crew’s been shown of the world.";
    return `<section class="cc-sec wb-tile" aria-labelledby="wb-tile-${esc(id)}"><a class="card wb-tile-a" href="/characters/?camp=${encodeURIComponent(id)}&amp;world" data-act="w" data-do="nav">
      <span class="wb-tile-mark" aria-hidden="true">${d.icon.world}</span><span class="wb-tile-in"><h2 id="wb-tile-${esc(id)}">The world</h2><span class="cc-small">${glance}</span></span></a></section>`;
  }

  // What's just been shown to a player lights up for a moment.
  function after(app) {
    ui.flip = "";
    M.after(app);
    SP.after(app);
    R.after(app);
    // A big board's web slides sideways in its box: it starts at the middle,
    // and stays where it's been slid to when a tap draws it again.
    for (const box of app.querySelectorAll(".ww-sec[data-wb]:not(.ww-own) .ww-wrap")) {
      if (box.scrollWidth <= box.clientWidth + 1) continue;
      const w = webOf$(box.closest("[data-wb]").dataset.wb);
      box.scrollLeft = w.x ?? (box.scrollWidth - box.clientWidth) / 2;
      box.addEventListener("scroll", () => (w.x = box.scrollLeft), { passive: true });
    }
    const el = app.querySelector(".wb-card");
    if (!el) return;
    if (el.dataset.glow) el.classList.add("is-new");
  }

  return {
    view,
    tile,
    after,
    act,
    submit,
    route,
    undo,
    title(v) {
      if (v.f) return find(docOf(v.id), v.f)?.name ?? "A faction";
      if (v.p) return P.title(v.id, v.p);
      if (v.m) return M.title(v.id, v.m);
      return `The world · ${nameOf(v.id)}`;
    },
    // A campaign that's gone (ended, or they're not in it now) takes its
    // maps' pictures off the phone too.
    drop(id) {
      load();
      delete st.k[id];
      keep();
      forgetMapsOf(id);
    },
    keepOnly(ids) {
      load();
      for (const id of Object.keys(st.k)) if (!ids.includes(id)) delete st.k[id];
      keep();
      keepMapsOf(ids);
    },
  };
}
