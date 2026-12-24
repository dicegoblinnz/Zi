// Where a power plugs into the sheet. Everything else about one is already in
// powers.js (its menu, unlocks and Aura) or draws itself in the Power part of
// the sheet (sheet.js, TRACK). A new power's entry here can have:
//
//   strip(z)         a word or two for the bar at the bottom, which is always
//                    on the screen: what it's got going (Fury, a pile of dice)
//   onRoll           the keys on its menu that go on a roll before it's thrown
//                    (paid in Stamina or Fury, the way the berserker's are)
//   onStop           the same, for when something's coming at them
//   push(z)          its own thing to spend on a roll before it's thrown, as
//                    { name, have, worth } with worth the steps in each one
//   after(z, x, h)   what it can do once a die's landed. x is the roll's
//                    result, and each one's { name, say, gain, buttons }, with
//                    gain the steps it's worth, so the sheet can say what
//                    you'd end up with. Its taps are handled in roll.js.
//
// The powers on trial have a few more, and theirs are in blows.js.
//
// A power with no entry still works: its abilities, unlocks and Aura show.
import { BLOWS } from "./blows.js";
import * as R from "./rules.js";

const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;

export const PLUGS = {
  summoner: {
    strip: (z) => { const out = z.play.bound.filter((b) => b.out).length; return [z.play.summons ? plural(z.play.summons, "summon") : "", out ? `${out} bound out` : ""].filter(Boolean).join(", "); },
    after(z, x, { btn, v }) {
      const room = R.summonRoom(x.die + x.summons);
      if (!z.play.summons || room <= 0) return [];
      const next = v.over < 0 ? -v.over : R.STEP - (v.over % R.STEP);
      const can = Math.min(room, z.play.summons);
      return [{ name: "Spend your summons", say: `You’ve got ${z.play.summons}. Each one adds 1 to your die, up to 20.${next > 1 && next <= can ? ` ${next} gets you ${v.over < 0 ? "there" : "another step"}.` : ""}`, buttons: `${next > 1 && next <= can ? btn(`Spend ${next}`, "r-summon", { n: next }) : ""}${btn("Spend 1", "r-summon", { n: 1 })}` }];
    },
  },
  oracle: {
    after(z, x, { btn }) {
      const out = [];
      // Foresight's once a roll, and Deeper sight's a second Focus on top of it.
      if (R.unlocked(z, "oracle", 1) && !x.seen) out.push({ name: "Foresight", say: "You’ve already seen this, so you fix the roll.", gain: 2, buttons: btn("1 Focus", "r-foresight", {}, "", !R.canPay(z, "focus", 1)) });
      if (x.seen === 1 && R.hasPick(z, "oracle", "deeper-sight")) out.push({ name: "Deeper sight", say: "Spend a second Focus on it.", gain: 1, buttons: btn("1 Focus", "r-foresight", {}, "", !R.canPay(z, "focus", 1)) });
      if (R.unlocked(z, "oracle", 5)) out.push({ name: "Roll it again", say: "1 from each pool.", buttons: btn("Reroll", "r-again", {}, "", !R.POOL_KEYS.every((k) => R.canPay(z, k, 1))) });
      return out;
    },
  },
  berserker: {
    onRoll: ["ground-slam", "hurl", "charge"],
    onStop: ["bodyguard"],
    push: (z) => (R.unlocked(z, "berserker", 1) ? { name: "Fury", have: z.play.fury, worth: R.furyStep(z) } : null),
    strip: (z) => (R.unlocked(z, "berserker", 1) ? `Fury ${z.play.fury}${z.play.rage ? ", in a Rage" : ""}` : ""),
    after(z, x, { btn, body, canPush, hit }) {
      // A hit's landed, so there's something to double.
      const finish = hit && !x.exec && R.hasPick(z, "berserker", "execute") ? [{ name: "Execute", say: "Doubles this hit’s damage, but not what Fury bought.", buttons: `${btn("3 Fury", "r-execute", { w: "fury" }, "", z.play.fury < 3)}${btn("3 Stamina", "r-execute", { w: "stamina" }, "", !R.canPay(z, "stamina", 3))}` }] : [];
      if (!body || !R.unlocked(z, "berserker", 1)) return [];
      return [
        ...finish,
        ...(z.play.fury ? [{ name: "Spend Fury", say: `You’ve got ${z.play.fury}.`, gain: R.furyStep(z), buttons: btn("1 Fury", "r-fury") }] : []),
        { name: "Push it", say: "It comes back as 1 Fury.", gain: 1, off: !canPush, buttons: btn("1 Stamina", "r-stam", {}, "", !canPush || !R.canPay(z, "stamina", 1)) },
      ];
    },
  },
  shifter: {
    strip: (z) => [z.play.traits.length ? plural(z.play.traits.length, "trait") : "", z.play.copy ? "your copy’s out" : ""].filter(Boolean).join(", "),
  },
  ...BLOWS,
};
export const plugOf = (key) => PLUGS[key] ?? {};
// Every power they've got a pick in, with its plug.
export const plugsIn = (z) => z.powers.filter((p) => p.picks.length).map((p) => [p, plugOf(p.key)]);
