// The Broker, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "broker",
  name: "Broker",
  slug: "broker",
  trial: true,
  pool: "resolve",
  runs: "Resolve, with a little Focus",
  tracks: "Your debts: who owes you",
  line: "You make offers in the middle of anything, and they have to take one.",
  abnu: "A mind’s hard to force, but it can let you in. When someone weighs up your offer they’ve opened the door, and your soul leans on it until they choose. A bear feels “back off or bleed” as clearly as a duke hears it. You’d find brokers all over Inkhal, where anything can be bought or sold, and they all know about the Collector.",
  coreName: "Two terms",
  core: `
Before you roll to attack, threaten or bargain, pay 1 Resolve and offer a hurt or a deed. If the roll works, it does its normal damage, then they take whichever they’d hate less (the GM picks).

- **The hurt:** 2 more damage.
- **The deed:** something they do on the spot. It’s small (back off, answer me) or big (drop the blade, open the gate, lose your next action). A big one needs 2 steps, and you still spend those on your weapon’s list. Get fewer and they do a small one.

If they do the deed, they owe you. Call that debt in when a later offer lands: they take both, and you’re square.
`.trim(),
  example: "Isolde has Presence 4, against a challenge 4 champion who rolled a 6. “Drop the axe or lose the arm.” That’s 1 Resolve, and Isolde rolls a 12: 2 steps, so 3 damage with a sword. The champion’s down to 6 hits and won’t lose 2 more, so the axe drops. Next round the champion rolls a 5. It’s “back off or bleed”, 1 Resolve, and a 9, so 1 step and 2 damage. Isolde calls in the debt, so the champion loses 2 more and backs off too.",
  outside: "The hurt comes off a duke’s hits as lost face: “open the archive, or explain that letter to your guests”. Other players’ characters can always say no.",
  limit: "The hurt is 6 more damage instead of 2, and the deed can be big whatever you rolled.",
  perPick: "You can hold 2 debts, and 1 more with each pick after your 1st. Each pick also fills one: say who already owes you, and what for.",
  start: "Hold them to it. Make somebody drop the blade and it stays dropped.",
  nums: { hurt: 2, debts: 2 },
  unlocks: [
    { at: 1, name: "Two terms", text: "Pay 1 Resolve before you roll and offer a hurt or a deed. If the roll works, they take one." },
    { at: 3, name: "Final offer", text: "When the damage and the hurt together would finish them, the deed can be anything they could do this scene: change sides, name the traitor, carry you out past their army. If they do it, they’re left on 1 hit." },
    { at: 5, name: "Counter-offer", text: "You can make an offer on a defence roll too. The normal damage is just the usual 1 for defending." },
    { at: 7, name: "Paid up", text: "Calling in a debt makes that offer free, and everyone here who’s weaker than you and takes the debtor’s orders does the deed too." },
    { at: 9, name: "Three terms", text: "Name a hurt and two deeds. They take two, or all three if you call in a debt." },
  ],
  aura: [
    { name: "Everybody pays", did: "I call in everything I’m owed.", text: "Call in every debt you hold. Everyone who owes you does one big deed right now, no roll. If they’re not here, they turn up in time to do it." },
  ],
  menu: [
    { key: "sweeten-it", skill: "insight", name: "Sweeten it", did: "I put something of mine on the table.", cost: "something you’ll miss", free: true, text: "Hand over something you’ll miss, like your weapon or your next action, and you choose which term they take." },
    { key: "to-the-whole-lot", skill: "presence", name: "To the whole lot", did: "I put it to all of them.", cost: "2 Resolve on top", pay: { resolve: 2 }, text: "On top of the offer’s cost, put it to every foe in close range, as Hitting an area. They choose as one and owe one debt." },
    { key: "hold-them-to-it", skill: "presence", name: "Hold them to it", did: "I hold them to it.", cost: "2 Resolve", pay: { resolve: 2 }, text: "A deed they’ve just done sticks for the scene. The blade stays down, or they can’t come near you again. You can’t hold a lost action." },
    { key: "anything-but-that", skill: "insight", name: "Anything but that", did: "I offer it something worse to lose.", cost: "2 Resolve", pay: { resolve: 2 }, text: "When a foe’s about to hurt you or a friend in close range, offer it two real losses instead, like the bridge or your shield. The GM picks one, and nobody’s hurt." },
    { key: "wager", skill: "agility", name: "Wager", did: "I bet it can’t touch me.", cost: "once a scene on each foe", free: true, text: "When you roll to defend, bet that it can’t touch you. Hold it off by 2 steps and it does you a big deed. Any less and you take 2 more damage." },
    { key: "on-credit", skill: "attune", name: "On credit", did: "I borrow some strength from something living.", cost: "once a scene", once: "scene", gives: 3, text: "Borrow 3 points for one pool from anything living nearby, even your foe (a foe loses no hits). When the scene ends, the lender puts two terms to you." },
    { key: "truce", skill: "presence", name: "Truce", did: "I call a truce.", cost: "3 Resolve, once a scene", pay: { resolve: 3 }, once: "scene", text: "For the rest of this round nobody attacks and nobody’s hurt, your side included. Whatever was coming comes next round instead. Use it to talk or get out." },
    { key: "their-price", skill: "insight", name: "Their price", did: "I work out what they’d give anything for.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "The GM tells you the one thing someone would give anything for. Bring it and they’ll do something no roll could’ve got." },
    { key: "sell-the-debt", skill: "reason", name: "Sell the debt", cost: "one debt", hint: "Sell one where your debts are.", out: true, text: "Trade a debt to somebody who’d love to own it, for something worth as much, like a ship for a week or a way in." },
    { key: "settle-it", skill: "reason", name: "Settle it", did: "I put two terms to both of them.", cost: "2 Resolve", pay: { resolve: 2 }, out: true, text: "Put two terms to two sides who hate each other, and roll against the harder one. Each takes one, and sticks to it while the other does." },
  ],
};
