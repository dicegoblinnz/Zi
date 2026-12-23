// A GM looking at one of her players' characters (campaigns.js), read only,
// and the line each character gets on her campaign's page. It's drawn with
// the same pieces as the player's own sheet, from what their phone last sent
// to their account.
import { powerLine } from "./move.js";
import * as R from "./rules.js";

const whenOf = (at) => {
  const t = Date.parse(at || "");
  if (!t) return "";
  const d = new Date(t);
  const time = d.toLocaleTimeString("en-NZ", { hour: "numeric", minute: "2-digit" }).replace(/\s/g, "").toLowerCase();
  return d.toDateString() === new Date().toDateString() ? `at ${time}` : `on ${d.toLocaleDateString("en-NZ", { day: "numeric", month: "short" })} at ${time}`;
};

export function makeLook({ esc, sheet }) {
  const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
  // What a power's got going right now: a host, Fury, traits.
  function going(z) {
    const p = z.play;
    return [
      p.summons ? plural(p.summons, "summon") : "",
      ...p.bound.filter((b) => b.out).map((b) => `${b.name}, ${b.hits}/${b.max} hits`),
      p.fury ? `Fury ${p.fury}` : "", p.rage ? "in a Rage" : "",
      ...p.traits.map((t) => t.t), p.copy ? "a copy of them’s out" : "",
    ].filter(Boolean);
  }
  // Each pool, their Aura and anything they've got going, in a line.
  function trackLine(z) {
    const pool = (k) => { const n = z.play.pools[k]; return `<span class="is-${R.POOLS[k].group}${n ? "" : " is-out"}">${R.POOLS[k].name} <b>${n}</b>/${R.poolMax(z, k)}</span>`; };
    const more = going(z);
    return `<span class="sh-glance">${R.POOL_KEYS.map(pool).join("")}<span class="is-aura">${z.play.aura ? "Holding an Aura" : "No Aura"}</span></span>${R.isOut(z) ? '<span class="sh-glance"><b>Out of the scene</b></span>' : ""}${more.length ? `<span class="sh-glance">${esc(more.join(" · "))}</span>` : ""}`;
  }

  function lookView(ch, z, { player, back, tools, extra = "" }) {
    const t = sheet.top(ch, z, { tools, back, look: true });
    const when = whenOf(ch.saved || ch.made);
    const more = going(z);
    const line = (b, v) => (v ? `<p><b>${b}.</b> ${esc(v)}</p>` : "");
    const powers = z.powers.map((p) => {
      const rule = R.powerOf(p.key);
      return `<section class="sh-card"><div class="sh-h"><h2>${rule.name}</h2><small class="sh-hint">${plural(p.picks.length, "pick")}</small></div>${p.key === "oracle" && p.number ? `<p>Their number’s ${p.number}.</p>` : ""}${sheet.abilities(z, p, rule, true)}</section>`;
    }).join("");
    return `<div class="sheet">${t.band}<div class="sh-stick">${t.vit}</div><div class="sh-view">
      <p class="sh-hint">${esc(player)}’s character, so you’re only looking. ${when ? `Last changed ${when}.` : ""}</p>
      ${more.length ? `<section class="sh-card"><h2>Right now</h2><p>${esc(more.join(" · "))}</p></section>` : ""}
      ${sheet.groups(z, { look: true })}
      <div class="sh-cols"><section class="sh-card"><h2>What drives them</h2>${line("Aspiration", z.aspiration)}${line("Vice", z.vice)}${z.aspiration || z.vice ? "" : '<p class="sh-hint">Nothing written yet.</p>'}${z.about ? `<p>${esc(z.about)}</p>` : ""}</section>
        <section class="sh-card"><h2>What they carry</h2>${z.items.length ? `<ul class="sh-list">${z.items.map((x) => `<li><div><b>${esc(x.t)}</b>${x.note ? `<small>${esc(x.note)}</small>` : ""}</div></li>`).join("")}</ul>` : '<p class="sh-hint">Nothing yet.</p>'}</section></div>
      ${powers}
      ${z.bonds.length ? `<h2>Bonds</h2><div class="sh-cols">${z.bonds.map((b) => sheet.bondCard(z, b, true)).join("")}</div>` : ""}
      ${z.play.log.length ? `<section class="sh-card"><h2>Last rolls</h2><ul class="sh-list">${z.play.log.slice(0, 5).map((x) => `<li><div>${esc(x.t)}</div></li>`).join("")}</ul></section>` : ""}
      ${z.notes ? `<section class="sh-card"><h2>Their notes</h2><p class="sh-notes">${esc(z.notes)}</p></section>` : ""}
      ${sheet.oldCard(z)}
      <div class="sh-row"><button type="button" class="button" data-act="k" data-do="print">Print ${esc(ch.name || "it")}’s sheet</button></div>${extra}</div></div>`;
  }
  return { trackLine, lookView, powerLine };
}
