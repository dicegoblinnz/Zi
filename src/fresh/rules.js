// The fresh direction's rules (Mo's 29 Nov to 1 Dec 2026 chats), as far as a
// character needs them. Pure, so the page and tests/check-fresh.mjs read them
// the same way. Nothing here touches the live game: the old builder and its
// rules are src/companion/. notes/fresh-builder.md says what's settled, what's
// a working guess, and which numbers below are Mo's to change.

// The nine skills in their three groups, each group with its pool.
export const GROUPS = [
  { key: "body", name: "Body", pool: "Stamina", skills: ["Fight", "Move", "Endure"] },
  { key: "mind", name: "Mind", pool: "Focus", skills: ["Know", "Notice", "Make"] },
  { key: "soul", name: "Soul", pool: "Confidence", skills: ["Sway", "Command", "Guile"] },
];
export const SKILLS = GROUPS.flatMap((g) => g.skills);
export const groupOf = (skill) => GROUPS.find((g) => g.skills.includes(skill));

// Every skill starts at 1 and each permission under it adds 1.
export const BASE = 1;
// Nothing above level 3 at creation (so two permissions a skill), 5 at most.
export const START_LEVEL = 3;
export const MAX_LEVEL = 5;
// A working guess till Mo says: eight permissions on a new character.
export const START_PERMS = 8;
export const MAX_TEXT = 60;
export const MAX_ITEMS = 12;

// Ties: a d4, up a size for each permission or item that fits, d20 at most.
export const TIE_DICE = [4, 6, 8, 10, 12, 14, 16, 18, 20];
export const tieDie = (fits) => TIE_DICE[Math.max(0, Math.min(TIE_DICE.length - 1, Math.floor(Number(fits) || 0)))];

// Mo's five, in his words. Each costs 1 from the pool that fits, and they stack.
export const CONDITIONS = [
  { key: "injured", name: "Injured", does: "Pay 1 to defend." },
  { key: "afraid", name: "Afraid", does: "Pay 1 to engage." },
  { key: "shaken", name: "Shaken", does: "Pay 1 to help an ally." },
  { key: "dazed", name: "Dazed", does: "Pay 1 to take your third action." },
  { key: "exposed", name: "Exposed", does: "You lose every tie." },
];
// You carry three. The fourth takes you out of the scene.
export const CARRY = 3;

export const ARCHETYPES = [
  {
    key: "summoner", name: "Summoner",
    line: "Your minions are a resource you spend actions to use. They never get turns of their own.",
    how: [
      "Summon is an action. Spend points from a pool, roll that many d6, and the total's your summoning points.",
      "Fodder costs 2 points. Bigger minions cost more and do more.",
      "Stamina summons warriors and Focus summons ranged. Confidence summons a third kind that isn't named yet.",
      "Spend an action to add minions to your own action or a friend's, or sacrifice them to protect someone.",
      "Summon with all 3 actions and you can't act or defend till next round.",
    ],
  },
  {
    key: "blade", name: "Blade",
    line: "No dice. You build momentum by engaging and spend it to stay ahead.",
    how: [
      "Momentum runs from 0 to 5.",
      "Every action you use to engage gains 1.",
      "Spend 1 to absorb a hit, 2 to shift an engagement, 3 for an extra action.",
    ],
  },
  {
    key: "seer", name: "Seer",
    line: "No dice. Three tokens, and each one does something nobody else can.",
    how: [
      "One token shows you the challenge of every telegraph this round.",
      "One token shifts a task.",
      "One token makes a fact that's relevant to the scene.",
      "You can spend one after a result's known.",
      "A fact can open a door or give a shift. It can't beat a threat on its own.",
    ],
  },
];
export const archOf = (key) => ARCHETYPES.find((a) => a.key === key) || null;

export const MOMENTUM_MAX = 5;
export const MOMENTUM_SPENDS = [
  { cost: 1, name: "Absorb a hit" },
  { cost: 2, name: "Shift an engagement" },
  { cost: 3, name: "Extra action" },
];
export const SEER_TOKENS = 3;
export const SEER_USES = ["See every telegraph", "Shift a task", "Make a fact"];
export const FODDER_COST = 2;
export const SUMMON_KINDS = { body: "Warriors", mind: "Ranged", soul: "Not named yet" };

// Ideas for anyone without one: a job or a training, never a whole skill.
// Claude's draft, waiting on Mo (notes/fresh-builder.md).
export const IDEAS = {
  Fight: ["Duellist", "Brawler", "Archer", "Soldier"],
  Move: ["Acrobat", "Rider", "Sailor", "Cat burglar"],
  Endure: ["Labourer", "Mountaineer", "Hard drinker", "Desert-born"],
  Know: ["Physician", "Historian", "Navigator", "Lawyer"],
  Notice: ["Tracker", "Sentry", "Gambler", "Appraiser"],
  Make: ["Blacksmith", "Cook", "Forger", "Shipwright"],
  Sway: ["Merchant", "Courtier", "Performer", "Priest"],
  Command: ["Officer", "Ship's captain", "Foreman", "Noble heir"],
  Guile: ["Thief", "Liar", "Spy", "Smuggler"],
};

const text = (v, max = MAX_TEXT) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const whole = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));
const key = (t) => t.toLowerCase();

// A character the way it's kept: only what the player wrote and where play's got to.
export function fresh(id) {
  return normal({ id });
}

export function normal(c = {}) {
  const perms = {};
  for (const s of SKILLS) {
    const seen = new Set();
    perms[s] = (Array.isArray(c.perms?.[s]) ? c.perms[s] : [])
      .map((t) => text(t))
      .filter((t) => t && !seen.has(key(t)) && seen.add(key(t)))
      .slice(0, MAX_LEVEL - BASE);
  }
  const seen = new Set();
  const items = (Array.isArray(c.items) ? c.items : [])
    .map((t) => text(t))
    .filter((t) => t && !seen.has(key(t)) && seen.add(key(t)))
    .slice(0, MAX_ITEMS);
  const out = { v: 1, id: text(c.id, 40) || "c", name: text(c.name), concept: text(c.concept, 140), perms, items, arch: archOf(c.arch)?.key || "", at: Number(c.at) || 0 };
  out.play = normalPlay(out, c.play);
  return out;
}

export const levelOf = (c, skill) => BASE + (c.perms[skill]?.length || 0);
export const poolMax = (c, g) => GROUPS.find((x) => x.key === g).skills.reduce((n, s) => n + levelOf(c, s), 0);
export const permCount = (c) => SKILLS.reduce((n, s) => n + c.perms[s].length, 0);

// Where play's got to: what's left in each pool, conditions, and the archetype's own track.
export function normalPlay(c, p = {}) {
  const pools = {};
  for (const g of GROUPS) {
    const max = poolMax(c, g.key);
    pools[g.key] = p?.pools?.[g.key] == null ? max : whole(p.pools[g.key], 0, max);
  }
  const conds = CONDITIONS.map((k) => k.key).filter((k) => (p?.conds || []).includes(k));
  const minions = (Array.isArray(p?.minions) ? p.minions : [])
    .map((m) => ({ name: text(m?.name, 30), cost: whole(m?.cost, 1, 99), n: whole(m?.n, 0, 999) }))
    .filter((m) => m.name && m.n > 0)
    .slice(0, 12);
  return {
    pools,
    conds,
    momentum: whole(p?.momentum, 0, MOMENTUM_MAX),
    tokens: p?.tokens == null ? SEER_TOKENS : whole(p.tokens, 0, SEER_TOKENS),
    points: whole(p?.points, 0, 999),
    minions,
    notes: String(p?.notes ?? "").slice(0, 2000),
  };
}

// Permissions changed: each pool keeps what's been spent from it, so a full pool stays full.
export function withPerms(c, perms) {
  const next = normal({ ...c, perms, play: null });
  const pools = Object.fromEntries(GROUPS.map((g) => [g.key, poolMax(next, g.key) - (poolMax(c, g.key) - c.play.pools[g.key])]));
  return normal({ ...c, perms, play: { ...c.play, pools } });
}

export const isOut = (c) => c.play.conds.length > CARRY;

// A new scene: the pools fill, and the archetype's track starts again. Conditions stay till they're cleared.
export function newScene(c) {
  const play = { ...c.play, pools: Object.fromEntries(GROUPS.map((g) => [g.key, poolMax(c, g.key)])), momentum: 0, tokens: SEER_TOKENS };
  return { ...c, play };
}

// When an attack beats your defence you pay the difference, or take the condition.
export const costOf = (attack, defence) => Math.max(0, whole(attack, 0, 99) - whole(defence, 0, 99));

// What to check before play. It warns and never blocks.
export function checks(c) {
  const out = [];
  if (!c.name) out.push("Give them a name.");
  const n = permCount(c);
  if (n < START_PERMS) out.push(`${START_PERMS - n} more ${START_PERMS - n === 1 ? "permission" : "permissions"} to write. A new character has ${START_PERMS}.`);
  if (n > START_PERMS) out.push(`That's ${n} permissions. A new character has ${START_PERMS}, so the rest are growth.`);
  for (const s of SKILLS) if (levelOf(c, s) > START_LEVEL) out.push(`${s} is ${levelOf(c, s)}. Nothing's above ${START_LEVEL} on a new character.`);
  if (!c.arch) out.push("Pick an archetype.");
  return out;
}

// A d6 for each point spent, added up. `roll` hands back 1 to its argument.
export function summon(points, roll) {
  const dice = Array.from({ length: whole(points, 0, 30) }, () => roll(6));
  return { dice, total: dice.reduce((a, b) => a + b, 0) };
}
