// The live round on phones. The GM puts up foes and sends telegraphs from her
// campaign's page, each one lands on the sheet of whoever it's at, and how
// they answered it is back on her page a moment later. The round lives on the
// server (src/worker/table.js, with the rules for it in round.js). While a
// campaign, or a character playing in one, is open, the phone keeps a
// WebSocket to it. Changes go up over plain HTTPS, numbered, so one sent
// twice counts once, and with no signal they wait here till it's back.
//
//   zi-round  for the account signed in on this phone: this phone's own id
//             (dev), the number of its last change, and for each campaign the
//             round as the server last sent it and the changes still to go up.
//             It goes when the account's characters leave the phone (sync.js).
import { POOLS as R_POOLS, clamp } from "../sheet/rules.js";
import { POOLS, apply, fresh, gotSaid, keyOf } from "./round.js";
import { tip } from "../companion/tip.js";

const KEY = "zi-round";
const BEAT = 25000;
const QUIET = 10000;
const MAX_OUT = 60;
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
};
const online = () => navigator.onLine !== false;
const random = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => (x % 36).toString(36)).join("");
const time = (ms) => new Date(ms).toLocaleTimeString("en-NZ", { hour: "numeric", minute: "2-digit" }).replace(/\s/g, "").toLowerCase();

export function makeLive(d) {
  const { esc, sync } = d;
  let st = null;
  let sure = "";
  const net = { id: null, ws: null, open: false, tries: 0, timer: 0, steady: 0, beat: 0, wait: 0, failed: 0, why: "", hold: false, parked: false };
  const busy = {};
  const again = {};
  const retry = {};

  // ------------------------------------------------------------ kept on the phone

  function load() {
    const me = sync.me?.id ?? null;
    if (st && st.user === me) return st;
    const kept = read();
    st = kept && me && kept.user === me && kept.k && typeof kept.dev === "string" && Number.isInteger(kept.n) ? kept : { user: me, dev: random(16), n: 0, k: {} };
    return st;
  }
  const keep = () => {
    if (!st?.user) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {}
  };
  function camp(id) {
    load();
    st.k[id] ??= { view: null, at: 0, out: [] };
    if (!Array.isArray(st.k[id].out)) st.k[id].out = [];
    return st.k[id];
  }
  const roleIn = (id) => d.campaign(id)?.campaign?.role ?? d.list()?.find((x) => x.id === id)?.role ?? null;
  const rosterOf = (id) => (d.campaign(id)?.players ?? []).filter((p) => p.character?.id).map((p) => ({ user: p.id, name: p.name, ch: p.character.id, cname: String(p.character.name ?? "") }));
  // The campaign this character's playing in, if any.
  const campOf = (ch) => (sync.me && !sync.out ? d.list()?.find((k) => k.role === "player" && k.character?.id === ch?.id) ?? null : null);
  const who = (id) => {
    const user = sync.me?.id;
    if (roleIn(id) === "gm") return { user, role: "gm" };
    return { user, role: "player", ch: d.list()?.find((x) => x.id === id)?.character?.id ?? null };
  };
  // The round with whatever's still to go up from here on top.
  function local(id) {
    const k = camp(id);
    const doc = fresh(structuredClone(k.view ?? {}));
    for (const op of k.out) apply(doc, op, who(id), rosterOf(id), op.at);
    return doc;
  }

  // ------------------------------------------------------------ the server

  async function call(method, id, body) {
    const res = await fetch(`/api/campaigns/${encodeURIComponent(id)}/table`, { method, cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout?.(12000), headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    return { ok: res.ok, status: res.status, got: await res.json().catch(() => ({})) };
  }
  const tryCall = (...x) => call(...x).catch(() => ({ ok: false, status: 0, got: {} }));

  function push(id, op) {
    camp(id).out.push({ ...op, n: ++st.n, at: Date.now() });
    keep();
    flush(id);
  }
  async function flush(id) {
    if (!id || !sync.me || sync.out || !online() || !camp(id).out.length) return;
    if (busy[id]) {
      again[id] = true;
      return;
    }
    busy[id] = true;
    let ok = false;
    try {
      const batch = camp(id).out.slice(0, MAX_OUT);
      const last = batch.at(-1).n;
      const r = await tryCall("POST", id, { dev: st.dev, ops: batch.map(({ at, ...op }) => op) });
      if (r.status === 401) return d.signedOut();
      if (r.status === 404) return d.gone(id);
      if (r.status === 400 || r.status === 413) {
        // Nothing the server can't read holds up the rest.
        camp(id).out = camp(id).out.filter((o) => o.n > last);
        keep();
        d.toast(r.got.error || "The round didn’t take that.");
        return d.quietRender();
      }
      if (r.status === 503) {
        net.why = r.got.error || "";
        return d.quietRender();
      }
      if (!r.ok) return;
      ok = true;
      if (Number.isInteger(r.got.seq)) camp(id).out = camp(id).out.filter((o) => o.n > r.got.seq);
      const said = (r.got.no ?? []).map((x) => x.why).filter(Boolean);
      if (said.length) d.toast(said.at(-1));
      take(id, r.got);
    } finally {
      busy[id] = false;
      retry[id] = ok ? 0 : Math.min(60000, (retry[id] || 2500) * 2);
      if (again[id] || (ok && camp(id).out.length)) {
        again[id] = false;
        setTimeout(() => flush(id), 50);
      } else if (!ok && camp(id).out.length && online()) setTimeout(() => flush(id), retry[id]);
    }
  }
  async function pull(id) {
    if (!id || !sync.me || sync.out || !online()) return;
    const r = await tryCall("GET", id);
    if (r.status === 401) return d.signedOut();
    if (r.status === 404) return d.gone(id);
    if (r.status === 503) {
      net.why = r.got.error || "";
      return d.quietRender();
    }
    if (r.ok) take(id, r.got);
  }
  // The round from the server. A telegraph that's just turned up at this
  // phone's character is said, wherever they are on their sheet.
  function take(id, got) {
    if (!got || !Array.isArray(got.tele)) return;
    const k = camp(id);
    const was = k.view;
    k.view = { v: Number(got.v) || 0, scene: got.scene, foes: got.foes, tele: got.tele };
    k.at = Date.now();
    net.why = "";
    keep();
    const me = who(id);
    if (was && me.role === "player" && me.ch) {
      const t = got.tele.find((x) => !was.tele?.some((y) => y.id === x.id) && x.to.some((m) => keyOf(m) === keyOf(me)));
      if (t) d.toast(`${t.who ? `${t.who}: ` : ""}${t.what}`);
    }
    d.quietRender();
  }

  // hold: waiting out the backoff before the next try. parked: the same person
  // opened the table on too many phones, so this one waits to be looked at
  // again rather than knocking another off.
  function watch(id) {
    if (net.id === id) return ensure();
    shut();
    Object.assign(net, { id, tries: 0, failed: 0, why: "", hold: false, parked: false });
    if (!id) return;
    ensure();
    flush(id);
  }
  function shut() {
    clearTimeout(net.timer);
    clearTimeout(net.steady);
    clearInterval(net.beat);
    clearTimeout(net.wait);
    const ws = net.ws;
    Object.assign(net, { ws: null, open: false, hold: false });
    try {
      ws?.close(1000, "Done");
    } catch {}
  }
  function ensure() {
    if (!net.id || net.ws || net.hold || net.parked || net.why || !sync.me || sync.out || !online() || document.visibilityState === "hidden") return;
    connect(net.id);
  }
  function connect(id) {
    let ws;
    try {
      ws = new WebSocket(`${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/api/campaigns/${encodeURIComponent(id)}/table`);
    } catch {
      return later();
    }
    net.ws = ws;
    net.open = false;
    let opened = false;
    ws.addEventListener("open", () => {
      if (net.ws !== ws) return;
      opened = true;
      Object.assign(net, { open: true, failed: 0 });
      clearTimeout(net.steady);
      net.steady = setTimeout(() => {
        if (net.ws === ws) net.tries = 0;
      }, 10000);
      clearInterval(net.beat);
      net.beat = setInterval(() => {
        if (net.ws === ws && net.open) ping(ws);
      }, BEAT);
      flush(id);
      d.quietRender();
    });
    ws.addEventListener("message", (e) => {
      if (net.ws !== ws) return;
      if (e.data === "pong") return clearTimeout(net.wait);
      let m = null;
      try {
        m = JSON.parse(e.data);
      } catch {}
      if (m?.t === "view") take(id, m);
      // What the crew sees of the world's changed, so the World looks again (world.js).
      if (m?.t === "world") dispatchEvent(new CustomEvent("zi-world", { detail: id }));
      if (m?.t === "out") {
        shut();
        d.gone(id);
      }
    });
    ws.addEventListener("close", (e) => {
      if (net.ws !== ws) return;
      Object.assign(net, { ws: null, open: false });
      clearTimeout(net.steady);
      clearInterval(net.beat);
      clearTimeout(net.wait);
      if (e.code === 4000) net.parked = true;
      if (!opened) {
        net.failed += 1;
        pull(id);
      }
      later();
      d.quietRender();
    });
  }
  function later() {
    clearTimeout(net.timer);
    const ms = Math.min(30000, 1000 * 2 ** Math.min(5, net.tries));
    net.tries += 1;
    net.hold = true;
    net.timer = setTimeout(() => {
      net.hold = false;
      ensure();
    }, ms);
  }
  function ping(ws) {
    try {
      ws.send("ping");
    } catch {}
    clearTimeout(net.wait);
    net.wait = setTimeout(() => {
      if (net.ws === ws) ws.close();
    }, QUIET);
  }
  const flushAll = () => {
    load();
    for (const id of Object.keys(st.k)) if (st.k[id].out?.length) flush(id);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    net.parked = false;
    ensure();
    if (net.ws && net.open) {
      ping(net.ws);
      try {
        net.ws.send("view");
      } catch {}
    }
    flushAll();
  });
  addEventListener("online", () => {
    clearTimeout(net.timer);
    Object.assign(net, { tries: 0, hold: false, parked: false });
    ensure();
    flushAll();
    d.quietRender();
  });
  addEventListener("offline", () => {
    shut();
    d.quietRender();
  });
  addEventListener("storage", (e) => {
    if (e.key === KEY) st = null;
  });

  // ------------------------------------------------------------ drawing it

  const act = (a, more = {}) => `data-act="tg" data-do="${a}"${Object.entries(more).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("")}`;
  const btn = (label, a, more = {}, cls = "") => `<button type="button" class="button${cls ? ` ${cls}` : ""}" ${act(a, more)}>${label}</button>`;
  const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
  const names = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

  function netLine(id) {
    const k = camp(id);
    if (net.why) return `<p class="sh-net is-off">${esc(net.why)}</p>`;
    if (!online()) return `<p class="sh-net is-off">No signal${k.at ? `, so this is how it was at ${time(k.at)}` : ""}.</p>`;
    if (net.id === id && net.open) return '<p class="sh-net is-live">Live</p>';
    return `<p class="sh-net">${net.failed > 1 ? "Can’t reach the round right now. It’ll keep trying." : "Connecting…"}</p>`;
  }

  // The GM's round, on her campaign's page.
  function section(id) {
    const doc = local(id);
    const crew = rosterOf(id);
    const foe = (f) => `<li class="sh-foe${f.hits ? "" : " is-out"}"><div class="sh-line"><div><b>${esc(f.name)}</b><small>Challenge ${f.c}${f.hits ? "" : " · out"}${f.shown ? "" : " · hidden from the crew"}</small></div><span class="sh-step" role="group" aria-label="${esc(f.name)}’s hits"><button type="button" ${act("hits", { id: f.id, by: -1 })} aria-label="One less"${f.hits ? "" : " disabled"}>−</button><output>${f.hits}</output><button type="button" ${act("hits", { id: f.id, by: 1 })} aria-label="One more"${f.hits < f.max ? "" : " disabled"}>+</button></span></div>
      <div class="sh-row">${crew.length ? btn("Send a telegraph", "new-tele", { foe: f.id }) : ""}${btn("Change", "new-foe", { id: f.id })}</div></li>`;
    const tele = (t) => `<li class="sh-tele"><div><p>${t.who ? `<b>${esc(t.who)}.</b> ` : ""}${esc(t.what)}</p><p class="sh-hint">Challenge ${t.c}, hits ${R_POOLS[t.pool].name}</p>
      <ul>${t.to.map((m) => { const g = t.got[keyOf(m)]; return `<li class="${g ? (g.ok ? "is-ok" : "is-hit") : ""}"><b>${esc(m.name)}</b> ${g ? esc(gotSaid(g)) : "Waiting on them"}</li>`; }).join("")}</ul></div><button type="button" class="sh-link" ${act("tele-off", { id: t.id })}>Clear</button></li>`;
    const some = doc.foes.length || doc.tele.length || doc.scene;
    return `<section class="cc-sec sh-live" aria-labelledby="tg-h"><div class="sh-h"><div><h2 id="tg-h">The round</h2>${tip("tg-how", ["Put up the foes you’re running and take hits off them as they land.", "A telegraph goes straight to the phone of whoever it’s at, with its challenge on it. They answer it from their sheet and you see how it went.", "The crew sees a foe’s name and challenge. Its hits are yours."], "Running a round")}</div>${netLine(id)}</div>
      ${doc.scene ? `<p class="sh-hint">Where you are: <b>${esc(doc.scene)}</b> <button type="button" class="sh-link" ${act("scene-off")}>Clear</button></p>` : ""}
      ${doc.foes.length ? `<ul class="sh-foes">${doc.foes.map(foe).join("")}</ul>` : ""}
      ${doc.tele.length ? `<h3>Telegraphs</h3><ul class="sh-teles">${doc.tele.map(tele).join("")}</ul>` : ""}
      <div class="sh-row">${btn("Add a foe", "new-foe", {}, doc.foes.length ? "" : "primary")}${crew.length ? btn("Send a telegraph", "new-tele") : ""}${doc.tele.length ? btn("New round", "round") : ""}${some ? btn(sure === "over" ? "Tap again to clear it all" : "Clear it all", "over") : ""}</div>
      ${crew.length ? "" : '<p class="sh-hint">Telegraphs go to your players’ phones, so they can wait till someone’s joined.</p>'}</section>`;
  }

  // The telegraphs at this character, on their sheet and their roll.
  const mine = (id, ch) => local(id).tele.filter((t) => t.to.some((m) => m.ch === ch.id && m.user === sync.me?.id));
  function pointer(ch, z, { small = false } = {}) {
    const k = campOf(ch);
    if (!k) return "";
    const key = `${sync.me.id}|${ch.id}`;
    const list = mine(k.id, ch).filter((t) => !small || !t.got[key]);
    if (!list.length) return "";
    return `<section class="sh-now" aria-label="Coming at you">${list.map((t) => { const g = t.got[key]; return `<div class="sh-now-in${g ? " is-done" : ""}"><p>${t.who ? `<b>${esc(t.who)}.</b> ` : ""}${esc(t.what)}</p><p class="sh-hint">Challenge ${t.c}, hits your ${R_POOLS[t.pool].name}${t.to.length > 1 ? `. It’s at ${esc(names(t.to.filter((m) => m.ch !== ch.id).map((m) => m.name)))} too` : ""}</p>${g ? `<p><b>${esc(gotSaid(g))}.</b></p>` : `<div class="sh-row">${btn("Answer it", "answer", { id: t.id, c: k.id }, "primary")}</div>`}</div>`; }).join("")}</section>`;
  }
  // On a player's campaign page: what's waiting on them, and a way to it.
  function campPointer(id, ch) {
    if (!ch) return "";
    const n = mine(id, ch).filter((t) => !t.got[`${sync.me?.id}|${ch.id}`]).length;
    return n ? `<div class="sh-now"><p><b>${plural(n, "telegraph")} at ${esc(ch.name)}.</b></p><div class="sh-row"><a class="button primary" href="/characters/?c=${encodeURIComponent(ch.id)}" data-act="nav">Answer ${n === 1 ? "it" : "them"}</a></div></div>` : "";
  }
  // The foes the GM's showing, to set a roll's challenge with a tap.
  function foes(ch) {
    const k = campOf(ch);
    return k ? local(k.id).foes.filter((f) => !f.out && f.hits !== 0) : [];
  }

  // ------------------------------------------------------------ its cards

  const G = () => d.dlg();
  const head = (title, more = "") => `<div class="dlg-head"><h2 id="dlg-title">${title}</h2>${more}<button type="button" class="sh-x" data-act="close" aria-label="Close">✕</button></div>`;
  const pickCh = (now) => `<fieldset class="sh-f"><legend>Challenge</legend><div class="sh-chs">${Array.from({ length: 10 }, (_, i) => `<button type="button" ${act("set", { k: "c", v: i + 1 })} aria-pressed="${now === i + 1}">${i + 1}</button>`).join("")}</div></fieldset>`;
  function dialog(g) {
    if (g.what === "foe") {
      const f = g.f;
      return `<form class="sh-form" data-form="tg-foe">${head(g.id ? "Change a foe" : "Add a foe", tip("tg-foe", ["They compare their skill with its challenge. You both roll a d20, and whoever’s higher adds 3 for each level they’re ahead.", "Damage comes off its hits, and it’s out when they’re gone."], "A foe’s numbers"))}<div class="dlg-body">
        <label class="sh-f">What is it?<input name="name" maxlength="60" required autocomplete="off" value="${esc(f.name)}"></label>${pickCh(f.c)}
        <label class="sh-f">Hits<input name="max" type="number" inputmode="numeric" min="1" max="999" required value="${f.max}"></label>
        <label class="sh-check"><input type="checkbox" name="shown"${f.shown === false ? "" : " checked"}> The crew can see its name and challenge</label></div>
        <div class="dlg-foot"><button class="button primary">${g.id ? "Save" : "Add it"}</button>${g.id ? btn("Take it off", "foe-off", { id: g.id }) : ""}</div></form>`;
    }
    const crew = rosterOf(g.camp);
    return `<form class="sh-form" data-form="tg-tele">${head("Send a telegraph", tip("tg-tele", "Say what’s coming and who it’s at. They roll to defend with whatever skill fits, against its challenge.", "Telegraphs"))}<div class="dlg-body">
      <label class="sh-f">Who’s doing it?<input name="who" maxlength="60" autocomplete="off" value="${esc(g.t.who)}"></label>
      <label class="sh-f">What’s coming?<textarea name="what" maxlength="240" rows="3" required placeholder="Swings the hammer at your head">${esc(g.t.what)}</textarea></label>${pickCh(g.t.c)}
      <fieldset class="sh-f"><legend>What it hits</legend><div class="sh-seg">${POOLS.map((k) => `<button type="button" ${act("set", { k: "pool", v: k })} aria-pressed="${g.t.pool === k}">${R_POOLS[k].name}</button>`).join("")}</div></fieldset>
      <fieldset class="sh-f"><legend>Who’s it at?</legend>${crew.map((m) => `<label class="sh-check"><input type="checkbox" name="to" value="${esc(keyOf(m))}"${g.t.to.includes(keyOf(m)) || crew.length === 1 ? " checked" : ""}> ${esc(m.cname)}</label>`).join("")}</fieldset>${g.error ? `<div class="sh-warn" role="alert"><p>${esc(g.error)}</p></div>` : ""}</div>
      <div class="dlg-foot"><button class="button primary">Send it</button></div></form>`;
  }
  // What's typed in an open card lives through a redraw of it.
  function words() {
    const g = G();
    const f = document.querySelector('#cc-dialog form[data-form^="tg-"]');
    if (!f || !g) return;
    const x = new FormData(f);
    if (g.what === "foe") Object.assign(g.f, { name: String(x.get("name") ?? ""), max: Number(x.get("max")) || 1, shown: x.has("shown") });
    else Object.assign(g.t, { who: String(x.get("who") ?? ""), what: String(x.get("what") ?? ""), to: x.getAll("to").map(String) });
  }
  const composer = (id, t = {}) => d.open({ kind: "tg", what: "tele", camp: id, t: { who: "", what: "", c: 3, pool: "stamina", to: [], ...t } });

  const ACT = {
    "new-foe"(el) {
      const f = local(net.id).foes.find((x) => x.id === el.dataset.id);
      d.open({ kind: "tg", what: "foe", camp: net.id, id: f?.id ?? "", f: f ? { ...f } : { name: "", c: 3, max: 4, shown: true } });
    },
    "foe-off"(el) { push(net.id, { o: "foe-off", id: el.dataset.id }); d.close(); },
    hits(el) { push(net.id, { o: "hits", id: el.dataset.id, by: Number(el.dataset.by) }); d.render(); },
    "new-tele"(el) {
      const f = local(net.id).foes.find((x) => x.id === el.dataset.foe);
      composer(net.id, f ? { who: f.name, c: f.c } : {});
    },
    "tele-off"(el) { push(net.id, { o: "tele-off", id: el.dataset.id }); d.render(); },
    round() { push(net.id, { o: "round" }); d.render(); },
    "scene-off"() { push(net.id, { o: "scene", name: "" }); d.render(); },
    over() {
      if (sure !== "over") { sure = "over"; return d.render(); }
      sure = "";
      push(net.id, { o: "over" });
      d.render();
    },
    set(el) {
      words();
      const g = G();
      (g.f ?? g.t)[el.dataset.k] = el.dataset.k === "c" ? Number(el.dataset.v) : el.dataset.v;
      d.renderDialog();
    },
    answer(el) {
      const t = local(el.dataset.c).tele.find((x) => x.id === el.dataset.id);
      if (t) d.answer({ id: t.id, camp: el.dataset.c, who: t.who, what: t.what, c: t.c, pool: t.pool });
    },
  };
  function submit(kind) {
    words();
    const g = G();
    if (!g) return;
    if (kind === "tg-foe") push(g.camp, { o: "foe", id: g.id || random(10), name: g.f.name, c: clamp(g.f.c, 1, 10), max: clamp(g.f.max, 1, 999), shown: g.f.shown });
    else {
      if (!g.t.to.length) {
        g.error = "Pick who it’s at.";
        return d.renderDialog();
      }
      push(g.camp, { o: "tele", id: random(10), ...g.t });
      d.toast("Sent.");
    }
    d.close();
    d.render();
  }

  return {
    watch, section, pointer, campPointer, foes, dialog, submit, campOf, composer,
    act(el) { if (el.dataset.do !== "over") sure = ""; ACT[el.dataset.do]?.(el); },
    // A place off the World, as where the crew is.
    setScene(id, name) { push(id, { o: "scene", name }); },
    sceneOf: (id) => local(id).scene,
    // How an answer's going, as it's rolled and after anything's added to it,
    // or null when it's been taken back.
    report(r, v) {
      if (!r?.tele?.id) return;
      push(r.tele.camp, { o: "answer", id: r.tele.id, r: v ? { die: r.res.die == null ? null : Math.min(20, r.res.die + r.res.summons), total: v.total, target: v.target, ok: v.ok, steps: v.steps, theirs: v.theirs, skill: r.skill } : null });
    },
    keepOnly(ids) {
      load();
      for (const id of Object.keys(st.k)) if (!ids.includes(id)) delete st.k[id];
      keep();
    },
    drop(id) {
      load();
      delete st.k[id];
      keep();
      if (net.id === id) watch(null);
    },
  };
}
