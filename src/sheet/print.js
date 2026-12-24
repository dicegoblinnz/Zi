// A character on paper: the whole sheet as a page of its own, black on white,
// with boxes to tick and room to write. It's put in the page only while it
// prints (print-sheet.css), so what's printed is the sheet and nothing else.
// /sheets/ draws a blank one with the same function.
import * as R from "./rules.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const boxes = (n) => `<span class="ps-boxes">${"<i></i>".repeat(Math.min(24, n))}</span>`;
const blanks = (n) => '<li class="is-blank"></li>'.repeat(Math.max(0, n));

export function sheetHtml(name, z, { blank = false } = {}) {
  const room = (list, least) => (blank ? least : Math.max(1, least - list.length));
  const skill = (s) => `<section class="ps-skill"><h4>${R.SKILLS[s].name}<span>+${blank ? '<u class="ps-gap"></u>' : R.bonusOf(z, s)}</span></h4><ul>${z.perms[s].map((t) => `<li>${esc(t)}</li>`).join("")}${blanks(room(z.perms[s], blank ? 3 : 2))}</ul></section>`;
  const group = (g) => `<section class="ps-group"><h3>${g.name}<span>${R.POOLS[g.pool].name} ${blank ? '3 + permissions<u class="ps-gap"></u>' : R.poolMax(z, g.pool)}</span></h3>${boxes(blank ? 12 : R.poolMax(z, g.pool))}${g.skills.map(skill).join("")}</section>`;
  const line = (label, v) => `<p class="ps-line"><b>${label}</b><span>${esc(v)}</span></p>`;
  const powers = z.powers.map((p) => {
    const r = R.powerOf(p.key);
    const picks = p.picks.map((k) => r.menu.find((m) => m.key === k)).filter(Boolean);
    return `<section class="ps-power"><h3>${r.name}${p.key === "oracle" && p.number ? `<span>Number ${p.number}</span>` : ""}</h3><ul>${r.unlocks.filter((u) => p.picks.length >= u.at).map((u) => `<li><b>${esc(u.name)}.</b> ${esc(u.text)}</li>`).join("")}${picks.map((x) => `<li><b>${esc(z.names[x.key] || x.name)}</b> (${esc(x.cost)}). ${esc(x.text)}</li>`).join("")}${r.aura.map((a) => `<li><b>${esc(a.name)}</b> (your Aura). ${esc(a.text)}</li>`).join("")}</ul></section>`;
  }).join("") || (blank ? `<section class="ps-power"><h3>Power, picks and abilities</h3><ul>${blanks(8)}</ul></section>` : "");
  const bond = (b) => `<tr><th>${esc(b.who)}</th><td>${b.yours.map(esc).join("<br>")}</td><td>${b.theirs.map(esc).join("<br>")}</td></tr>`;
  const told = (z.story ?? []).filter((x) => !x.k).slice(-6);
  const empty = "<tr><th></th><td></td><td></td></tr>";
  return `<article class="ps${blank ? " is-blank" : ""}"><header class="ps-top"><div class="ps-who"><p class="ps-line is-name"><b>Name</b><span>${esc(name)}</span></p><p class="ps-line is-concept"><b>Concept</b><span>${esc(z.concept)}</span></p></div><div class="ps-num"><p><b>Power</b><span>${blank ? "" : z.power}</span></p><p><b>Aura</b><i></i></p></div></header>
    ${blank || !z.about ? "" : `<p class="ps-about">${esc(z.about)}</p>`}
    <div class="ps-two">${line("Aspiration", z.aspiration)}${line("Vice", z.vice)}</div>
    <p class="ps-rule">Roll a d20 and add 3 for each point of Power and each permission in the skill. Beat or match 3 times the challenge. Every full 3 over is a step for you, and every full 3 under is one for the GM.</p>
    <div class="ps-groups">${R.GROUPS.map(group).join("")}</div>
    ${powers}
    <section><h3>Bonds</h3><table class="ps-bonds"><thead><tr><th>Who</th><th>Yours, to call on</th><th>Theirs, to use against you</th></tr></thead><tbody>${z.bonds.map(bond).join("")}${empty.repeat(blank ? 6 : 1)}</tbody></table></section>
    <div class="ps-two"><section><h3>What you carry</h3><ul>${z.items.map((x) => `<li><b>${esc(x.t)}</b>${x.note ? ` ${esc(x.note)}` : ""}</li>`).join("")}${blanks(room(z.items, blank ? 8 : 4))}</ul></section>
      <section><h3>Once a scene</h3><ul class="ps-once">${Object.values(R.RECOVER).map((r) => `<li><i></i><b>${r.name}.</b> ${esc(r.text)}</li>`).join("")}</ul></section></div>
    ${blank || !told.length ? "" : `<section><h3>What’s happened lately</h3><ul class="ps-told">${told.map((x) => `<li>${esc(x.t)}</li>`).join("")}</ul></section>`}
    <section class="ps-notes"><h3>Notes</h3><p>${esc(z.notes)}</p></section></article>`;
}

export function printSheet(ch, z) {
  document.querySelector(".ps-print")?.remove();
  const box = document.createElement("div");
  box.className = "ps-print";
  box.innerHTML = sheetHtml(ch.name, z);
  document.body.append(box);
  document.documentElement.classList.add("ps-on");
  const done = () => {
    box.remove();
    document.documentElement.classList.remove("ps-on");
  };
  addEventListener("afterprint", done, { once: true });
  const title = document.title;
  document.title = `${ch.name || "Character"}, Zi’Dara`;
  print();
  document.title = title;
}
