// Swiping left and right between the sheet's tabs on a phone. The tab stays
// under the finger with the next one beside it, and the line under the tabs
// goes with them. It's only ever a touch: a mouse, a keyboard and a screen
// reader use the tabs themselves.
const EDGE = 24; // the phone's own Back starts here
const SLOP = 10; // how far a finger goes before it's a swipe
const SPEED = 21; // how quickly it settles, about a third of a second
const TYPES = "input, textarea, select, [contenteditable], [data-grip]";

// app is where it's drawn. tab() is the one they're on, or "" when there's
// nothing to swipe. order is the tabs, left to right. peek(tab) is what's on
// one, and how far down it was. go(tab) opens it, then arrived() is called.
export function makeSwipe(app, { tab, order, peek, go, calm }) {
  let hold = null; // the finger that's down
  let x = 0; // how far across the tab is
  let end = 0; // where it's heading once they've let go
  let speed = 0; // px a second
  let frame = 0;
  let going = null; // the tab that's opening, and where the bar was
  let beside = { key: "", el: null };
  let done = -9999; // when the last swipe stopped
  const offs = {}; // how far down the tabs sit, under the big top and the small one

  const bar = () => app.querySelector(".sh-tabs");
  const body = () => app.querySelector(".sheet > .sh-view");
  const size = (t) => (t === order[0] ? "big" : "small");
  const full = () => innerWidth;
  const next = (by, from = tab()) => { const i = order.indexOf(from); return i < 0 ? undefined : order[i + by]; };

  function measure() {
    const v = body();
    const b = bar();
    if (v && b && tab()) offs[size(tab())] = v.getBoundingClientRect().top + scrollY - b.offsetHeight;
  }
  // The tab next door, drawn just off the side at the height it'll open at.
  function show(by) {
    const t = next(by);
    const key = t ? `${tab()} ${t}` : "";
    if (beside.key === key) return;
    beside.el?.remove();
    beside = { key, el: null };
    if (!t) return;
    const b = bar().getBoundingClientRect();
    const v = app.querySelector(".sheet").getBoundingClientRect();
    const dock = app.querySelector(".sh-dock")?.getBoundingClientRect().top ?? innerHeight;
    const { html, y } = peek(t);
    const off = offs[size(t)] ?? 0;
    const el = document.createElement("div");
    el.className = "sheet sh-beside";
    el.setAttribute("aria-hidden", "true");
    el.inert = true;
    el.innerHTML = `<div class="sh-view is-${t}">${html}</div>`;
    for (const n of el.querySelectorAll("[id], [name]")) { n.removeAttribute("id"); n.removeAttribute("name"); }
    Object.assign(el.style, { top: `${b.bottom}px`, height: `${Math.max(0, Math.min(innerHeight, dock) - b.bottom)}px` });
    Object.assign(el.firstChild.style, { marginLeft: `${v.left}px`, width: `${v.width}px`, marginTop: `${y > off ? off - y : 0}px` });
    beside.el = el;
    beside.by = by;
    app.parentElement.append(el);
  }
  // The live table can draw the sheet again halfway, so this starts from
  // whatever's on the screen now.
  function put() {
    const v = body();
    const i = order.indexOf(tab());
    if (!v || i < 0) return clear();
    if (x) show(x < 0 ? 1 : -1);
    v.style.transform = x ? `translate3d(${x}px, 0, 0)` : "";
    if (beside.el) beside.el.style.transform = `translate3d(${x + beside.by * full()}px, 0, 0)`;
    bar().style.setProperty("--at", String(Math.max(-0.15, Math.min(order.length - 0.85, i - x / full()))));
    document.documentElement.classList.toggle("is-swiping", Boolean(x));
  }
  function clear() {
    cancelAnimationFrame(frame);
    frame = x = end = speed = 0;
    going = null;
    beside.el?.remove();
    beside = { key: "", el: null };
    const v = body();
    if (v) v.style.transform = "";
    const i = order.indexOf(tab());
    if (i >= 0) bar()?.style.setProperty("--at", String(i));
    document.documentElement.classList.remove("is-swiping");
  }
  // It carries on at the finger's speed and slows into place.
  function settle() {
    cancelAnimationFrame(frame);
    let was = performance.now();
    const step = (now) => {
      const s = Math.min(0.05, Math.max(0, (now - was) / 1000));
      was = now;
      const a = x - end;
      const b = speed + SPEED * a;
      const e = Math.exp(-SPEED * s);
      const to = (a + b * s) * e;
      speed = (b - SPEED * (a + b * s)) * e;
      const there = (Math.abs(to) < 0.5 && Math.abs(speed) < 20) || to * a < 0;
      x = end + (there ? 0 : to);
      if (there && !going) return clear();
      put();
      if (there) speed = 0;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  // Going from Play's big top to a small one, or back, moves the bar, so it
  // glides there with the tab under it.
  function glide(from) {
    const b = bar();
    const v = body();
    const band = app.querySelector(".sh-band");
    const d = from - b.getBoundingClientRect().top;
    if (Math.abs(d) < 1 || !b.animate) return;
    const how = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
    for (const el of [b, v, beside.el]) el?.animate([{ translate: `0 ${d}px` }, { translate: "0 0" }], how);
    const top = band?.getBoundingClientRect().bottom > 0 ? band : null;
    if (top) top.animate([{ clipPath: `inset(0 -100vmax ${-d}px)` }, { clipPath: "inset(0 -100vmax 0px)" }], how);
    else if (d > 0) b.animate([{ clipPath: `inset(${-d}px -100vmax 0px)` }, { clipPath: "inset(0px -100vmax 0px)" }], how);
  }

  // What a swipe can't start on: somewhere to type, or something that goes
  // sideways itself.
  function taken(el) {
    if (!el.closest?.(".sheet > :is(.sh-view, .sh-band, .sh-tabs)") || el.closest(TYPES)) return true;
    for (let n = el; n && n !== app; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
    return false;
  }
  app.addEventListener("pointerdown", (e) => {
    done = -9999;
    if (hold) return void drop(false);
    if (e.pointerType !== "touch" || !e.isPrimary || !tab() || going) return;
    if (e.clientX < EDGE || e.clientX > innerWidth - EDGE || taken(e.target)) return;
    // One that's still settling is caught where it is.
    cancelAnimationFrame(frame);
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, from: x, on: false, last: [] };
  });
  addEventListener("pointermove", (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const dx = e.clientX - hold.x;
    const dy = e.clientY - hold.y;
    if (!hold.on) {
      if (Math.hypot(dx, dy) < SLOP) return;
      // Up and down's a scroll, and so's anything that might be one.
      if (Math.abs(dx) < Math.abs(dy) * 1.5) return void drop(false);
      hold.on = true;
      hold.x = e.clientX;
      if (!x) measure();
    }
    hold.last.push({ x: e.clientX, at: e.timeStamp });
    while (hold.last.length > 2 && e.timeStamp - hold.last[0].at > 90) hold.last.shift();
    const to = hold.from + e.clientX - hold.x;
    const w = full();
    hold.to = Math.max(-w, Math.min(w, to));
    // There's nothing past the first tab or the last, so it drags.
    if (!next(to < 0 ? 1 : -1)) hold.to = Math.sign(to) * (Math.abs(to) * w * 0.4) / (w + 0.4 * Math.abs(to));
    if (calm()) return;
    x = hold.to;
    put();
  });
  function drop(ok) {
    const h = hold;
    hold = null;
    if (!h) return;
    if (h.on) done = performance.now();
    const [a] = h.last;
    const z = h.last.at(-1);
    speed = h.on && z && z.at > a.at ? ((z.x - a.x) / (z.at - a.at)) * 1000 : 0;
    // Where a flick would get to, not only where the finger stopped.
    const far = (h.to ?? 0) + speed * 0.2;
    const by = far < 0 ? 1 : -1;
    const t = ok && h.on && Math.abs(far) > full() / 3 && (h.to ?? 0) * far > 0 ? next(by) : undefined;
    end = 0;
    if (t) {
      going = { by, top: bar().getBoundingClientRect().top, at: performance.now() };
      end = -by * full();
      setTimeout((g) => { if (going === g) clear(); }, 900, going);
    }
    if (x || t) { if (calm()) x = 0; else settle(); }
    if (t) go(t, going.top <= 0.5);
  }
  addEventListener("pointerup", (e) => {
    if (e.pointerId !== hold?.id) return;
    // A finger that stopped before it lifted isn't a flick.
    if (hold.on && e.timeStamp - hold.last.at(-1).at > 80) hold.last = hold.last.slice(-1);
    drop(true);
  });
  addEventListener("pointercancel", (e) => { if (e.pointerId === hold?.id) drop(false); });
  // Letting go over a button isn't a tap on it.
  addEventListener("click", (e) => {
    if (performance.now() - done > 350 || !e.detail) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  return {
    // The tab's on the screen. One that was swiped to picks up where the
    // finger left it, and any other's just there.
    arrived() {
      const g = going;
      hold = null;
      if (!g || calm() || !tab()) return clear();
      going = null;
      x += g.by * full();
      end = 0;
      measure();
      put();
      glide(g.top);
    },
  };
}
