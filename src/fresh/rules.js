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
// Secrets and hidden wants, for social scenes (Mo's 8 Dec sheet).
export const MAX_WANTS = 12;
// Actions a round, before any extra ones.
export const ACTIONS = 3;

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
  {
    key: "gambler", name: "Gambler",
    line: "You roll 5 dice at the start of your round and play the hand you make.",
    how: [
      "At the start of your round, roll 5d6.",
      "Pay 1 from a pool to roll any of them again. You can do that twice.",
      "Your hand says what you get this round, from a pair up to five of a kind.",
      "A set of 1s, 2s or 3s is low. A set of 4s, 5s or 6s is high, and a high hand's bigger or can go to a friend.",
    ],
  },
  {
    key: "warden", name: "Warden",
    line: "No dice. You're a wall, and anyone near you defends on it.",
    how: [
      "Your Wall's your three Body skills added up, and it's full every round.",
      "Anyone near you defends on your Wall, and it costs you no action.",
      "Each hit it stops wears it down 1 for the round.",
      "Spend an action to brace for 2 more, or to pull a telegraph onto yourself.",
    ],
  },
  {
    key: "shade", name: "Shade",
    line: "No dice. You vanish, and the strike when you come back is the deadly one.",
    how: [
      "Spend an action to vanish.",
      "While you're hidden, telegraphs can't target you. You can't defend or help anyone either.",
      "A strike from hidden is a shift of 2, and then you're seen.",
      "Pay 2 from a pool and it's a shift of 4.",
    ],
  },
  {
    key: "shifter", name: "Shifter",
    line: "No dice. You change shape, and each form brings its own permissions.",
    how: [
      "You write your forms, each with up to 4 permissions.",
      "Shifting is an action and gives you the form's first permission.",
      "Each point you pay from a pool adds the next one.",
      "When a hit costs you, you can lose a permission in place of each point.",
      "With none left, you're yourself again.",
    ],
  },
  {
    key: "broker", name: "Broker",
    line: "No dice. You collect debts and secrets, and spend them on people.",
    how: [
      "Do someone a favour that costs you something and they owe you a Debt.",
      "You get a secret by beating someone on a Soul skill or Notice and taking it as your win, by cashing a Debt, or by digging between sessions.",
      "A secret's a standing +1 against that person. You can hold 5.",
      "Burn a secret for +3 once, or hand it to a friend.",
      "Cash a Debt for a secret, or to have them back your action.",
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
export const HAND_DICE = 5;
export const REROLLS = 2;
export const STRIKE = 2;
export const STRIKE_MORE = { cost: 2, shift: 4 };
export const BRACE = 2;
export const MAX_FORMS = 3;
export const FORM_PERMS = 4;
export const MAX_SECRETS = 5;
export const MAX_DEBTS = 10;
export const SECRET_BURN = 3;

// A Gambler's hand off 5 dice. A set of 4s, 5s or 6s is high (a straight with a 6 in it too).
const HANDS = {
  none: ["Nothing", "Nothing this round. Roll some again, or play it straight.", ""],
  pair: ["A pair", "1 shift, on your own action.", "1 shift, yours or a friend's."],
  two: ["Two pair", "2 shifts, on different actions of yours.", "2 shifts on different actions, yours or a friend's."],
  three: ["Three of a kind", "A shift of 2.", "A shift of 3."],
  straight: ["A straight", "An extra action.", "An extra action, yours or a friend's."],
  full: ["A full house", "A shift of 2 and an extra action.", "A shift of 3 and an extra action."],
  four: ["Four of a kind", "A shift of 3, and one cost this round is free.", "A shift of 4, and one cost this round is free."],
  five: ["Five of a kind", "Win one comparison outright.", "Win one comparison outright."],
};
export function handOf(dice) {
  const by = {};
  for (const d of dice) by[d] = (by[d] || 0) + 1;
  const groups = Object.entries(by).map(([f, n]) => [n, Number(f)]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const shape = groups.map((g) => g[0]).join("");
  const run = groups.length === 5 && Math.max(...dice) - Math.min(...dice) === 4;
  const key = shape === "5" ? "five" : shape === "41" ? "four" : shape === "32" ? "full" : run ? "straight" : shape === "311" ? "three" : shape === "221" ? "two" : shape === "2111" ? "pair" : "none";
  const face = key === "straight" ? Math.max(...dice) : key === "none" ? 0 : groups[0][1];
  const high = key === "straight" ? face === 6 : face >= 4;
  const [name, low, hi] = HANDS[key];
  const sixes = key === "five" && face === 6;
  return { key, face, high, sixes, name: sixes ? "Five 6s" : key === "none" || key === "straight" ? name : `${name}, ${high ? "high" : "low"}`, gives: sixes ? "Win one comparison outright, and nobody can answer it." : high ? hi : low };
}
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
  const forms = (Array.isArray(c.forms) ? c.forms : [])
    .map((f) => ({ name: text(f?.name, 30), perms: (Array.isArray(f?.perms) ? f.perms : []).map((x) => ({ t: text(x?.t), s: SKILLS.includes(x?.s) ? x.s : "" })).filter((x) => x.t && x.s).slice(0, FORM_PERMS) }))
    .filter((f) => f.name)
    .slice(0, MAX_FORMS);
  const seenW = new Set();
  const wants = (Array.isArray(c.wants) ? c.wants : [])
    .map((t) => text(t, 140))
    .filter((t) => t && !seenW.has(key(t)) && seenW.add(key(t)))
    .slice(0, MAX_WANTS);
  const out = { v: 1, id: text(c.id, 40) || "c", name: text(c.name), player: text(c.player, 40), concept: text(c.concept, 140), perms, items, wants, forms, arch: archOf(c.arch)?.key || "", at: Number(c.at) || 0 };
  out.play = normalPlay(out, c.play);
  return out;
}

// A skill as it's written, and as it is right now with a Shifter's form on top.
export const ownLevel = (c, skill) => BASE + (c.perms[skill]?.length || 0);
export const formPerms = (c) => (c.arch === "shifter" && c.play?.form >= 0 ? (c.forms[c.play.form]?.perms || []).slice(0, c.play.formN) : []);
export const levelOf = (c, skill) => ownLevel(c, skill) + formPerms(c).filter((x) => x.s === skill).length;
// A pool's your own three skills added up. A form never moves it.
export const poolMax = (c, g) => GROUPS.find((x) => x.key === g).skills.reduce((n, s) => n + ownLevel(c, s), 0);
export const wallMax = (c) => poolMax(c, "body");
export const permCount = (c) => SKILLS.reduce((n, s) => n + c.perms[s].length, 0);

// Where play's got to: what's left in each pool, conditions, and the archetype's own track.
export function normalPlay(c, p = {}) {
  const pools = {};
  for (const g of GROUPS) {
    const max = poolMax(c, g.key);
    pools[g.key] = p?.pools?.[g.key] == null ? max : whole(p.pools[g.key], 0, max);
  }
  const conds = CONDITIONS.map((k) => k.key).filter((k) => (Array.isArray(p?.conds) ? p.conds : []).includes(k));
  const minions = (Array.isArray(p?.minions) ? p.minions : [])
    .map((m) => ({ name: text(m?.name, 30), cost: whole(m?.cost, 1, 99), n: whole(m?.n, 0, 999) }))
    .filter((m) => m.name && m.n > 0)
    .slice(0, 12);
  const dice = Array.isArray(p?.hand?.dice) ? p.hand.dice.map((d) => whole(d, 1, 6)) : [];
  const form = Number.isInteger(p?.form) && c.forms[p.form] ? p.form : -1;
  const formN = form < 0 ? 0 : whole(p?.formN, 0, c.forms[form].perms.length);
  const seen = new Set();
  return {
    wall: p?.wall == null ? wallMax(c) : whole(p.wall, 0, wallMax(c)),
    hidden: !!p?.hidden,
    hand: dice.length === HAND_DICE ? { dice, rerolls: whole(p.hand.rerolls, 0, REROLLS) } : null,
    form: formN ? form : -1,
    formN,
    secrets: (Array.isArray(p?.secrets) ? p.secrets : []).map((x) => ({ who: text(x?.who, 40), what: text(x?.what, 140) })).filter((x) => x.who).slice(0, MAX_SECRETS),
    debts: (Array.isArray(p?.debts) ? p.debts : []).map((x) => text(x, 40)).filter((x) => x && !seen.has(key(x)) && seen.add(key(x))).slice(0, MAX_DEBTS),
    pools,
    conds,
    extra: whole(p?.extra, 0, 9),
    acts: whole(p?.acts, 0, ACTIONS + whole(p?.extra, 0, 9)),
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

// A new round: your actions come back, and a Warden's Wall fills.
export function newRound(c) {
  return { ...c, play: { ...c.play, acts: 0, extra: 0, wall: wallMax(c), hand: null } };
}

// A new scene: the pools fill, and the archetype's track starts again. Conditions stay till they're cleared.
export function newScene(c) {
  const play = { ...c.play, pools: Object.fromEntries(GROUPS.map((g) => [g.key, poolMax(c, g.key)])), acts: 0, extra: 0, momentum: 0, tokens: SEER_TOKENS, wall: wallMax(c), hidden: false, hand: null, form: -1, formN: 0 };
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
  for (const s of SKILLS) if (ownLevel(c, s) > START_LEVEL) out.push(`${s} is ${ownLevel(c, s)}. Nothing's above ${START_LEVEL} on a new character.`);
  if (!c.arch) out.push("Pick an archetype.");
  if (c.arch === "shifter" && !c.forms.some((f) => f.perms.length)) out.push("Write a form with a permission in it.");
  return out;
}

// A d6 for each point spent, added up. `roll` hands back 1 to its argument.
export function summon(points, roll) {
  const dice = Array.from({ length: whole(points, 0, 30) }, () => roll(6));
  return { dice, total: dice.reduce((a, b) => a + b, 0) };
}

// A sheet saved to a file, or pasted: { game: "ZiDara", kind: "character", version: 1, character }.
export const packed = (c) => JSON.stringify({ game: "ZiDara", kind: "character", version: 1, character: c }, null, 1);
// Reads a saved sheet, this page's or one from Mo's 8 Dec sheet on claude.ai
// (arch "Blade", spent and cond by name, mom, seer, secrets). Null if it isn't one.
export function unpack(txt, id) {
  try {
    const o = JSON.parse(txt);
    const c = o && typeof o.character === "object" ? o.character : o;
    if (!c || typeof c !== "object" || typeof c.perms !== "object" || !c.perms) return null;
    // Permissions under a skill this sheet hasn't got go into the notes, so nothing's lost.
    const odd = Object.keys(c.perms).filter((s) => !SKILLS.includes(s) && Array.isArray(c.perms[s]) && c.perms[s].length);
    const kept = odd.length ? `From the old sheet: ${odd.map((s) => `${s}: ${c.perms[s].map((t) => text(t)).filter(Boolean).join(", ")}`).join(". ")}.` : "";
    if (c.play && typeof c.play === "object") {
      const notes = [text(c.play.notes, 2000), kept].filter(Boolean).join("\n");
      return normal({ ...c, id, play: { ...c.play, notes } });
    }
    const arch = typeof c.arch === "string" ? c.arch.toLowerCase() : "";
    const base = normal({ ...c, id, arch, wants: c.secrets, play: null });
    const spent = c.spent && typeof c.spent === "object" ? c.spent : {};
    const pools = Object.fromEntries(GROUPS.map((g) => [g.key, poolMax(base, g.key) - whole(spent[g.pool], 0, 99)]));
    const cond = c.cond && typeof c.cond === "object" ? c.cond : {};
    const conds = CONDITIONS.filter((k) => cond[k.name] === true).map((k) => k.key);
    const notes = [typeof c.notes === "string" ? c.notes : "", kept].filter(Boolean).join("\n");
    return normal({ ...base, play: { pools, conds, acts: c.acts, extra: c.extra, momentum: c.mom, tokens: SEER_TOKENS - whole(c.seer, 0, SEER_TOKENS), points: c.sumPts, notes } });
  } catch (e) {
    return null;
  }
}
