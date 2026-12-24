// The Shade, on trial since 25 Dec 2026: every word and number of it, for its
// page in the rules and for the sheet (../powers.js says what each part is).
export default {
  key: "shade",
  name: "Shade",
  slug: "shade",
  trial: true,
  pool: "focus",
  runs: "Focus",
  tracks: "The moments you’re holding while you’re gone",
  line: "You disappear, then step back in and tell everyone what you’ve already done.",
  abnu: "A trained eye sees your soul like a lamp in a window. You pull it in so tight that eyes slide off you. It’s like holding a breath, so you can’t stay gone for good. It’d suit anyone in the Alystarian Empire who wanted to pray to the Seven, where that’s banned.",
  coreName: "Vanish",
  core: `
End your turn by paying 1 to 3 Focus to vanish. Each Focus is a **moment**. While you’re gone nobody can aim at you, and you can’t act or use a power. On a later turn, step out anywhere you could’ve walked, act, and spend moments on things you’ve already done.

A moment is one quick thing two hands could do. If it needs a roll, roll now. It can’t hurt anyone or take what someone’s holding. One can set up your next blow: 2 more damage if it lands.

You can’t vanish the round you step out.

**What can still reach you:** area hits, and blows that were already coming. A foe can also spend its action hunting you (roll Agility to stay hidden). Hurt or found, you’re back in sight with no moments.
`.trim(),
  example: "Vesk pays 2 Focus and vanishes. The captain can’t swing at her next round. Vesk steps out and spends both moments: the door’s already barred, and she’s right behind the captain. Vesk’s Agility is 4 and the captain’s challenge 4, so nobody adds anything. The captain rolled a 3 and Vesk rolls an 8. That’s 1 for the hit, 1 step on her dagger for 1 more and 2 for the set-up: 4 damage.",
  outside: "You’re gone a few minutes, and the ledger’s in your bag.",
  limit: "One moment can be as big as you like, if it hurts nobody: every horse in the camp’s gone.",
  perPick: "Each pick gives you 1 spare moment a session. Add them when you step out, one at a time.",
  start: "Empty ropes. It’s cheap, and somebody’s bound to tie you up.",
  nums: { most: 3, setup: 2, aura: 3 },
  unlocks: [
    { at: 1, name: "Vanish", text: "End your turn by paying 1 to 3 Focus and you’re gone. Each Focus is a moment to spend on something you’ve already done." },
    { at: 3, name: "Step out any time", text: "Step out whenever you like, even halfway through someone else’s turn, and spend moments right then. Your action waits for your turn." },
    { at: 5, name: "Set up your friends", text: "Your moments can set up friends’ blows too, one to a blow." },
    { at: 7, name: "Still gone", text: "You can spend moments without stepping out, and nobody sees who did it. When the last one’s spent, you step out." },
    { at: 9, name: "Here all along", text: "Once a session, step out in a scene you weren’t in. If you could’ve got there, you’ve been there all along, with 3 moments." },
  ],
  aura: [
    { name: "Empty coat", did: "All they’ve got is my coat.", text: "Spend your Aura when something’s just hit or grabbed you. All it’s got is your coat. You take nothing and you’ve already vanished, with 3 moments, even if you only stepped out this round." },
  ],
  menu: [
    { key: "already-down", skill: "agility", name: "Already down", did: "It was out cold before I got here.", cost: "as many moments as it’s got hits left", take: { k: "moments", n: 1 }, per: "hits", ask: "How many hits it’s got left", text: "Spend as many moments as a foe has hits left, and it’s already out cold. Only works on a foe weaker than you." },
    { key: "cut-string", skill: "agility", name: "Cut string", did: "The string’s already cut.", cost: "2 moments", take: { k: "moments", n: 2 }, text: "A blow a foe’s announced comes to nothing, because the string’s cut or the strap gives. If it’s stronger than you, roll Agility against it first. Once a scene on each foe." },
    { key: "rigged", skill: "reason", name: "Rigged", did: "I’d already got at it.", cost: "2 moments", take: { k: "moments", n: 2 }, text: "You got at something big, like the chandelier. Use your action to drop it on everyone close to it, with one Agility roll (Hitting an area). It does 1, plus 1 for each step up to 3, whatever you’re holding. A moment can’t set it up." },
    { key: "under-my-cloak", skill: "presence", name: "Under my cloak", did: "I pull them in under my cloak.", cost: "1 Focus each, once a scene", per: "friends", payIn: "focus", ask: "How many friends", once: "scene", text: "Once a scene, friends you’re touching vanish when you do and step out when you do. Each gets a moment of their own." },
    { key: "switched", skill: "agility", name: "Switched", did: "They’d already swapped places.", cost: "2 moments", take: { k: "moments", n: 2 }, text: "Two things of a size have swapped places, like the crown and your fake, or prisoner and jailer. People count if they’re willing or weaker than you." },
    { key: "empty-ropes", skill: "agility", name: "Empty ropes", did: "I’d already slipped it.", cost: "1 Focus", pay: { focus: 1 }, text: "You’ve already slipped whatever’s holding you: ropes, a cell, a giant’s fist, a beast’s belly. You only roll if a foe stronger than you has you." },
    { key: "on-their-heels", skill: "endure", name: "On their heels", did: "I stay right on their heels.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "Vanish behind someone and stay gone while you follow them, for days if you have to. You get no moments and no rest." },
    { key: "i-was-in-the-room", skill: "insight", name: "I was in the room", did: "I was in the room the whole time.", cost: "1 Focus", pay: { focus: 1 }, out: true, text: "You sat in on a talk from today that you could’ve slipped into. The GM tells you the one thing they’d never have said in front of you." },
    { key: "nothing-here", skill: "attune", name: "Nothing here", did: "There’s nothing here to see.", cost: "2 Focus", pay: { focus: 2 }, out: true, text: "Touch something up to the size of a loaded cart, and eyes slide off it until you next sleep. People can still bump into it." },
    { key: "i-work-here", skill: "presence", name: "I work here", did: "I’ve worked here all week.", cost: "2 Focus, once a session", pay: { focus: 2 }, once: "session", out: true, text: "Once a session, say you’ve had some small job in this place for a week. You’ve got the uniform, a name they call you and one person who likes you." },
  ],
};
