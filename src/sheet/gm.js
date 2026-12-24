// A GM looking at one of her players' characters (campaigns.js), read only,
// and the line each character gets on her campaign's page. It's drawn with
// the same pieces as the player's own sheet, from what their phone last sent
// to their account.
import { powerLine } from "./move.js";
import { written } from "./own.js";
import { picOf } from "./pics.js";
import { plugsIn } from "./plugs.js";
import * as R from "./rules.js";

const whenOf = (at) => {
  const t = Date.parse(at || "");
  if (!t) return "";
  const d = new Date(t);
  const time = d.toLocaleTimeString("en-NZ", { hour: "numeric", minute: "2-digit" }).replace(/\s/g, "").toLowerCase();
  return d.toDateString() === new Date().toDateString() ? `at ${time}` : `on ${d.toLocaleDateString("en-NZ", { day: "numeric", month: "short" })} at ${time}`;
};

export function makeLook({ esc, sheet }) {
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
  // What a power's got going right now: a host, Fury, traits.
  function going(z) {
    const p = z.play;
    return [
      p.summons ? plural(p.summons, "summon") : "",
      ...p.bound.filter((b) => b.out).map((b) => `${b.name}, ${b.hits}/${b.max} hits`),
      p.fury ? `Fury ${p.fury}` : "", p.rage ? "in a Rage" : "",
      ...p.traits.map((t) => t.t), p.copy ? "their copy’s out" : "",
      ...plugsIn(z).filter(([q]) => R.powerOf(q.key).trial).map(([, plug]) => cap(plug.strip?.(z) ?? "")),
    ].filter(Boolean);
  }
  // Each pool, their Aura and anything they've got going, in a line.
  function trackLine(z) {
    const pool = (k) => { const n = z.play.pools[k]; return `<span class="is-${R.POOLS[k].group}${n ? "" : " is-out"}">${R.POOLS[k].name} <b>${n}</b>/${R.poolMax(z, k)}</span>`; };
    const more = going(z);
    return `<span class="sh-glance">${R.POOL_KEYS.map(pool).join("")}<span class="is-aura">${z.play.aura ? "Holding an Aura" : "No Aura"}</span></span>${R.isOut(z) ? '<span class="sh-glance"><b>Out of the scene</b></span>' : ""}${more.length ? `<span class="sh-glance">${esc(more.join(" · "))}</span>` : ""}`;
  }

  // In the order their player sees it, with what they can do and what's
  // happened to them ahead of any sums.
  function lookView(ch, z, { player, back, tools, extra = "" }) {
    const when = whenOf(ch.saved || ch.made);
    const more = going(z);
    const part = (title, body) => (body ? `<section class="sh-part"><h2>${title}</h2>${body}</section>` : "");
    const powers = z.powers.map((p) => {
      const rule = R.powerOf(p.key);
      return part(rule.name, `<p class="sh-hint">${plural(p.picks.length, "pick")}${p.key === "oracle" && p.number ? `, and their number’s ${p.number}` : ""}.</p>${written(z, p.key).map(([t, rows]) => `<h3>${esc(t)}</h3><ul class="sh-list">${rows.map((x) => `<li><div>${esc(x)}</div></li>`).join("")}</ul>`).join("")}${sheet.abilities(z, p, rule, true)}`);
    }).join("");
    const last = z.story.some((x) => !x.k) ? sheet.storyList({ ...z, story: z.story.slice(-8) }, true) : z.play.log.length ? `<ul class="sh-list">${z.play.log.slice(0, 5).map((x) => `<li><div>${esc(x.t)}</div></li>`).join("")}</ul>` : "";
    return `<div class="sheet">${sheet.top(ch, z, { tools, back, look: true })}<div class="sh-view is-look">
      <p class="sh-hint">${esc(player)}’s character, so you’re only looking. ${when ? `Last changed ${when}.` : ""}</p>
      <div class="sh-dock is-look">${sheet.pools(z, { look: true })}</div>
      ${sheet.drives(z, { look: true })}
      ${more.length ? part("Right now", `<p>${esc(more.join(" · "))}</p>`) : ""}
      ${part("What’s happened lately", last)}
      ${part("What they can do", sheet.can(z, { look: true }))}
      ${z.bonds.length ? part("Who they’ve got history with", z.bonds.map((b) => `<div class="sh-bond">${picOf(ch, b.id) ? `<img class="sh-gmpic" src="${picOf(ch, b.id)}" alt="">` : ""}<h3>${esc(b.who || "Someone")} <small>Level ${R.levelOf(b)}, ${R.callsLeft(b) ? `${plural(R.callsLeft(b), "call")} left` : "no calls left"}</small></h3>${sheet.bondLines(z, b, true)}</div>`).join("")) : ""}
      ${powers}
      ${part("What they carry", z.items.length ? `<ul class="sh-list">${z.items.map((x) => `<li><div><b>${esc(x.t)}</b>${x.broken ? " <small>Broken</small>" : ""}${x.note ? `<small>${esc(x.note)}</small>` : ""}</div></li>`).join("")}</ul>` : "")}
      ${part("Their notes", z.notes ? `<p class="sh-notes">${esc(z.notes)}</p>` : "")}
      ${sheet.oldCard(z)}
      <div class="sh-row"><button type="button" class="button" data-act="k" data-do="print">Print ${esc(ch.name || "it")}’s sheet</button></div>${extra}</div></div>`;
  }
  return { trackLine, lookView, powerLine };
}
