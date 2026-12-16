// Bringing a character from the current rules onto the fresh sheet (Mo's
// 16 Dec ask). The Characters page packs what's on their sheet (bringOf) and
// leaves it under BRING_KEY, and /fresh/#bring reads it back (planOf), shows
// where everything goes and makes the new character (madeOf). The old
// character's never touched. Pure, so tests/check-fresh.mjs checks it.
import * as R from "./rules.js";

export const BRING_KEY = "zi-fresh-bring";

// Each archetype in the current rules and what it is on the fresh ones.
// "same" keeps its name, "new" is the same idea under a new name, "near" is
// the closest there is. One that isn't here has nothing like it yet.
export const ARCH_MAP = {
  Bard: ["bard", "same"],
  Gambler: ["gambler", "same"],
  Hunter: ["hunter", "same"],
  Shifter: ["shifter", "same"],
  Summoner: ["summoner", "same"],
  Guardian: ["warden", "new"],
  Healer: ["mender", "new"],
  Leader: ["marshal", "new"],
  Maker: ["tinker", "new"],
  Oracle: ["seer", "new"],
  Shadow: ["shade", "new"],
  Warrior: ["blade", "new"],
  Face: ["broker", "new"],
  Bloodsworn: ["blade", "near"],
};

// Words that point a permission at one skill in its Root.
const WORDS = {
  Fight: /\b(fight|strik|hit|punch|kick|sword|blade|knife|knives|dagger|axe|spear|bow|arrow|archer|shoot|duel|brawl|wrestl|weapon|attack|kill|parry|shield|grappl|ambush|soldier|warrior|combat|bash|smash)/,
  Move: /\b(run|climb|jump|leap|swim|ride|rider|riding|dodg|sneak|stealth|quick|fast|chase|flee|escap|acrobat|balanc|tumbl|sail|fly|flight|dance|sprint|vault|slip)/,
  Endure: /\b(endur|tough|resist|carry|lift|surviv|pain|poison|cold|heat|hunger|thirst|stamina|labour|labor|drink|march|hold|withstand|weather|desert|mountain|sleepless|stubborn)/,
  Know: /\b(know|lore|histor|read|recall|languag|study|studi|scholar|identif|law|medic|physician|heal|cure|navigat|map|religio|magic|arcane|scien|letters|book|rememb)/,
  Notice: /\b(notic|spot|see|sight|hear|listen|track|search|sens|watch|read people|insight|apprais|eye|smell|scent|lookout|sentry|lie detect|tell when)/,
  Make: /\b(make|craft|build|fix|repair|brew|cook|forg|smith|tinker|invent|mend|carv|sew|paint|engineer|trap|rig|mechan|alchem|potion|tool)/,
  Sway: /\b(persuad|charm|talk|convinc|calm|comfort|bargain|haggl|befriend|sing|song|perform|preach|priest|merchant|court|flirt|plead|negotiat|friend|kind|soothe|trade)/,
  Command: /\b(command|order|lead|leader|intimidat|threat|rally|inspir|captain|officer|noble|authorit|boss|foreman|bark|menac|scare|frighten|demand)/,
  Guile: /\b(lie|liar|lying|deceiv|decept|bluff|trick|disguis|steal|thief|thieves|pickpocket|con\b|cheat|smuggl|spy|forged|hide|hidden|secret|sly|cunning|fool|misdirect)/,
};
const GROUP_OF_ROOT = { Body: "body", Mind: "mind", Soul: "soul" };
const START_PER = R.START_LEVEL - R.BASE;
const MOST_PER = R.MAX_LEVEL - R.BASE;
const clean = (v, max = 400) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// A permission longer than the fresh sheet takes, cut at a word.
export function shortOf(t) {
  const s = clean(t);
  if (s.length <= R.MAX_TEXT) return s;
  const cut = s.slice(0, R.MAX_TEXT - 1);
  const at = cut.lastIndexOf(" ");
  return `${(at > 20 ? cut.slice(0, at) : cut).replace(/[\s,.;:]+$/, "")}…`;
}

// The skill a permission most likely belongs under: a skill in its Root whose
// words it uses, with room under it, the emptier the better. counts says how
// many are under each skill already. Empty when there's no room anywhere.
export function guessSkill(t, root, counts = {}) {
  const g = R.GROUPS.find((x) => x.key === GROUP_OF_ROOT[root]);
  const low = clean(t).toLowerCase();
  const n = (s) => counts[s] || 0;
  const pick = (skills, cap) => {
    const open = skills.filter((s) => n(s) < cap);
    if (!open.length) return "";
    const hit = open.filter((s) => WORDS[s].test(low));
    const from = hit.length ? hit : open;
    return from.reduce((a, b) => (n(b) < n(a) ? b : a));
  };
  const own = g ? g.skills : R.SKILLS;
  return pick(own, START_PER) || pick(own, MOST_PER) || pick(R.SKILLS, MOST_PER);
}

// On the Characters page: what's on a current-rules sheet, ready to bring.
// ch is the stored character, c its sheet as it stands now, archs its
// archetypes as R.archetypesOf (companion/roots.js) gives them.
export function bringOf(ch, c, archs = []) {
  const s = ch?.state && typeof ch.state === "object" ? ch.state : {};
  const list = (v) => (Array.isArray(v) ? v : []);
  const perms = list(c?.titles).flatMap((t) => list(t?.permissions).map((p) => ({ text: clean(p?.text), root: GROUP_OF_ROOT[p?.root] ? p.root : "", title: clean(t?.text ?? t?.name, 160) }))).filter((p) => p.text);
  const items = [...list(c?.items).map((x) => clean(x?.name, 80)), clean(c?.keepsake, 80)].filter(Boolean);
  const kept = [];
  const add = (head, lines) => {
    const ls = lines.map((x) => clean(x, 300)).filter(Boolean);
    if (ls.length) kept.push({ head, lines: ls });
  };
  add("Titles", list(c?.titles).map((t) => t?.text ?? t?.name));
  add("Archetypes", archs.map((a) => `${a.times > 1 ? `${a.name} twice` : a.name}${list(a.abilities).length ? `: ${a.abilities.map((x) => x.name).join(", ")}` : ""}`));
  add("Attuned", list(c?.attuned).map((a) => `${a?.name}${a?.stage ? `, ${String(a.stage).toLowerCase()}` : ""}${list(a?.awakenings).length ? `: ${a.awakenings.map((w) => w?.name || w?.text).filter(Boolean).join(", ")}` : ""}`));
  add("Aspiration", [s.aspText || c?.aspiration?.text]);
  add("Threads", list(c?.threads).flatMap((p) => list(p?.threads).map((t) => `${p.person}: ${t?.text}${t?.kind === "hostile" ? " (hostile)" : ""}`)));
  add("Trouble", list(c?.trouble));
  add("Scars", Object.values(s.scars && typeof s.scars === "object" ? s.scars : {}).flatMap((v) => list(v)).filter((x) => typeof x === "string"));
  return {
    game: "ZiDara", kind: "bring", v: 1,
    from: clean(ch?.id, 80),
    name: clean(ch?.name || c?.name, 80),
    concept: clean(c?.title, 140) || clean(c?.blurb, 140),
    arch: archs.map((a) => clean(a.name, 40)).filter(Boolean),
    perms,
    items,
    kept,
    notes: String(s.notes ?? "").slice(0, 2000),
  };
}

// On the fresh page: where everything goes, for the player to check. Null if
// it isn't a character brought from the Characters page.
export function planOf(o) {
  if (!o || typeof o !== "object" || o.kind !== "bring") return null;
  const list = (v) => (Array.isArray(v) ? v : []);
  const counts = {};
  const seen = new Set();
  const perms = [];
  for (const p of list(o.perms)) {
    const full = clean(p?.text);
    const text = shortOf(full);
    if (!text || seen.has(full.toLowerCase())) continue;
    seen.add(full.toLowerCase());
    const root = GROUP_OF_ROOT[p?.root] ? p.root : "";
    const skill = guessSkill(full, root, counts);
    if (skill) counts[skill] = (counts[skill] || 0) + 1;
    perms.push({ text, full, root, skill });
  }
  const olds = list(o.arch).map((a) => clean(a, 40)).filter(Boolean);
  const hit = olds.find((a) => ARCH_MAP[a]);
  const archFrom = hit ? { old: hit, how: ARCH_MAP[hit][1] } : { old: olds[0] || "", how: "" };
  const seenI = new Set();
  const items = list(o.items).map((x) => clean(x, 80)).filter((x) => x && !seenI.has(x.toLowerCase()) && seenI.add(x.toLowerCase())).map((full) => ({ text: shortOf(full), full }));
  return {
    from: clean(o.from, 80),
    name: clean(o.name, R.MAX_TEXT),
    concept: clean(o.concept, 140),
    arch: hit ? ARCH_MAP[hit][0] : "",
    archFrom,
    perms,
    items,
    kept: list(o.kept).map((k) => ({ head: clean(k?.head, 40), lines: list(k?.lines).map((x) => clean(x, 300)).filter(Boolean) })).filter((k) => k.head && k.lines.length),
    notes: String(o.notes ?? "").slice(0, 2000),
  };
}

// How many permissions the plan has under each skill.
export const countsOf = (plan) => plan.perms.reduce((m, p) => (p.skill ? { ...m, [p.skill]: (m[p.skill] || 0) + 1 } : m), {});

// What goes in their notes: what the fresh sheet has no place for, the
// things that would be lost first, then their own notes. Long is true when
// it runs past what the notes hold and the end's cut (it's all still on the
// old sheet).
export const NOTES_MAX = 2000;
export function notesAll(plan) {
  const cut = plan.perms.filter((p) => p.skill && p.text !== p.full).map((p) => p.full);
  const left = plan.perms.filter((p) => !p.skill).map((p) => p.full);
  const extra = plan.items.slice(R.MAX_ITEMS).map((x) => x.full);
  const long = plan.items.slice(0, R.MAX_ITEMS).filter((x) => x.text !== x.full).map((x) => x.full);
  const parts = [
    left.length ? `Permissions with no room: ${left.join(" · ")}` : "",
    cut.length ? `Permissions in full: ${cut.join(" · ")}` : "",
    extra.length ? `More items: ${extra.join(" · ")}` : "",
    long.length ? `Items in full: ${long.join(" · ")}` : "",
    ...plan.kept.map((k) => `${k.head}: ${k.lines.join(" · ")}`),
  ].filter(Boolean);
  const head = parts.length ? `From the current rules:\n${parts.join("\n")}` : "";
  return [head, plan.notes.trim()].filter(Boolean).join("\n\n");
}
export const notesOf = (plan) => notesAll(plan).slice(0, NOTES_MAX);
export const notesLong = (plan) => notesAll(plan).length > NOTES_MAX;

// The new character, made from the plan as the player left it.
export function madeOf(plan, id) {
  const perms = Object.fromEntries(R.SKILLS.map((s) => [s, plan.perms.filter((p) => p.skill === s).map((p) => p.text).slice(0, MOST_PER)]));
  return R.normal({ id, name: plan.name, concept: plan.concept, arch: plan.arch, perms, items: plan.items.map((x) => x.text), play: { notes: notesOf(plan) } });
}
