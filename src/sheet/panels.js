// The sheet's panels on a computer, where every tab's on the screen at once.
// Which ones are showing and the order they're in is this browser's own
// (zi-panels), and it's the same for every character. A panel's moved by
// dragging the handle beside its name, or with the arrow keys on it.
const KEY = "zi-panels";

export function makePanels(app, { keys, draw, say }) {
  // You's only for setting them up, so it stays off till it's wanted.
  let st = { order: [], off: ["me"] };
  try {
    const was = JSON.parse(localStorage.getItem(KEY) || "null");
    const ok = (l) => (Array.isArray(l) ? l.filter((k, i) => keys.includes(k) && l.indexOf(k) === i) : []);
    if (was) st = { order: ok(was.order), off: ok(was.off) };
  } catch {}
  const keep = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {}
  };
  const order = () => [...st.order, ...keys.filter((k) => !st.order.includes(k))];
  const isOn = (k) => !st.off.includes(k);
  function move(k, to) {
    const list = order().filter((x) => x !== k);
    list.splice(Math.max(0, Math.min(list.length, to)), 0, k);
    st.order = list;
    keep();
  }
  // Past the ones that are switched off, so one press always moves it.
  function nudge(k, by) {
    const on = order().filter(isOn);
    const next = on[on.indexOf(k) + by];
    if (!next) return;
    move(k, order().indexOf(next));
    draw();
    app.querySelector(`[data-grip="${k}"]`)?.focus();
    say(`Moved to ${order().filter(isOn).indexOf(k) + 1} of ${on.length}.`);
  }

  let drag = null;
  app.addEventListener("pointerdown", (e) => {
    const grip = e.target.closest?.("[data-grip]");
    if (!grip || e.button) return;
    e.preventDefault();
    grip.focus();
    const el = grip.closest("[data-panel]");
    drag = { k: grip.dataset.grip, el };
    el.classList.add("is-held");
    app.setPointerCapture?.(e.pointerId);
  });
  app.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const on = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches?.("[data-panel]") && x !== drag.el && app.contains(x));
    if (!on) return;
    const box = on.getBoundingClientRect();
    const after = e.clientY > box.top + box.height / 2;
    const next = after ? on.nextElementSibling : on;
    // It only moves when that's somewhere new, so it doesn't flicker.
    if (next !== drag.el && (after ? on.nextElementSibling : on) !== drag.el.nextElementSibling) on.parentElement.insertBefore(drag.el, next);
  });
  const drop = () => {
    if (!drag) return;
    const now = [...app.querySelectorAll("[data-panel]")].map((x) => x.dataset.panel);
    drag.el.classList.remove("is-held");
    drag = null;
    // The ones that are off keep their places among the rest.
    const all = order();
    let i = 0;
    st.order = all.map((k) => (isOn(k) && now.includes(k) ? now[i++] : k));
    keep();
    draw();
  };
  app.addEventListener("pointerup", drop);
  app.addEventListener("pointercancel", drop);
  app.addEventListener("keydown", (e) => {
    const k = e.target.dataset?.grip;
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!k || !by) return;
    e.preventDefault();
    nudge(k, by);
  });

  return {
    order, isOn,
    flip(k) {
      st.off = isOn(k) ? [...st.off, k] : st.off.filter((x) => x !== k);
      keep();
      draw();
    },
    // Back to how they start out.
    moved: () => order().some((k, i) => k !== keys[i]),
    reset() {
      st = { order: [], off: ["me"] };
      keep();
      draw();
      say("The panels are back where they started.");
    },
    // Something on it's wanted, so it can't stay hidden.
    show(k) {
      if (keys.includes(k) && !isOn(k)) { st.off = st.off.filter((x) => x !== k); keep(); }
    },
  };
}
