// Play the new sheet the way someone at a table does, on the built site.
//
//   npm run build && node tests/check-play.mjs
//   SHOTS=folder node tests/check-play.mjs   (and screenshots)
//
// Seven phones at once: making a character from nothing and changing every
// part of them, the six ready-made ones, old ones moved across, then each power on its own (summoner, oracle, berserker,
// shifter), from its first pick to its last. The dice are set as each goes,
// so every number that comes out has one right answer, and it's checked off
// what's saved on the phone as well as what's on the screen. Every card that
// opens gets axe, no sideways scroll at 320 and thumb-sized buttons, in dark
// or light. Undo has to put back exactly what was there.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CREW } from "../src/sheet/crew.js";
import { checkScreen, launch, open, serve } from "./serve.mjs";

const SHOTS = process.env.SHOTS || null;
const problems = [];
const note = (p) => { problems.push(p); console.log("  ✗ " + p); };
const site = await serve(Number(process.env.ZI_PORT) || 4174);
const browser = await launch();

// One phone, and the few things a thumb can do with it.
async function player(who, o) {
  const page = await open(browser, { ...o });
  // The dice come up what the test says, then 10 (which is 10 on a d20).
  await page.addInitScript(() => {
    window.dice = [];
    const real = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (a) => {
      if (a instanceof Uint32Array && a.length === 1) {
        const [n, sides] = window.dice.shift() ?? [10, 20];
        a[0] = Math.ceil(((n - 0.5) / sides) * 4294967296);
        return a;
      }
      return real(a);
    };
  });
  const dlg = "#cc-dialog[open]";
  const p = {
    page,
    say: (t) => note(`${who}: ${t}`),
    same(got, want, what) { if (JSON.stringify(got) !== JSON.stringify(want)) p.say(`${what}: got ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); },
    dice: (...d) => page.evaluate((x) => { window.dice = x; }, d),
    // What's saved, once the page has had a moment to write it.
    async saved() {
      return page.evaluate(() => {
        const id = new URLSearchParams(location.search).get("c");
        return JSON.parse(localStorage.getItem("zi-characters")).characters.find((c) => c.id === id);
      });
    },
    z: async () => (await p.saved())?.z,
    // A tap on an act, in the card if one's open.
    async tap(act, more = {}) {
      const sel = `[data-act="${act}"]${Object.entries(more).map(([k, v]) => `[data-${k}="${v}"]`).join("")}`;
      const box = (await page.$(dlg)) && !["undo"].includes(act) ? dlg : "#app";
      try {
        const el = page.locator(`${box} ${sel}`).first();
        // Inside something folded away, they'd tap that open first.
        await el.evaluate((x) => { for (let f = x.closest("details:not([open])"); f; f = f.parentElement.closest("details:not([open])")) f.open = true; });
        await el.click();
      } catch (err) {
        throw new Error(`${who} couldn't tap ${sel} in ${box}: ${process.env.DBG ? err.message : err.message.split("\n")[0]}`);
      }
      // A second tap in the same place right away is taken for a double tap.
      await page.waitForTimeout(["r-go", "r-sure", "hit-now"].includes(act) ? 460 : 30);
    },
    // Power, bonds and gear are places on the one page now, so they're all it.
    async tab(t) {
      if (await page.$('#app .cc-back[data-act="tab"]')) await p.tap("tab", { t: "sheet" });
      await p.tap("tab", { t: ["power", "bonds", "gear"].includes(t) ? "sheet" : t });
    },
    async type(sel, v) { await page.fill(`${(await page.$(dlg)) ? dlg : "#app"} ${sel}`, String(v)); },
    async send(form, words = {}) {
      const box = (await page.$(dlg)) ? dlg : "#app";
      for (const [k, v] of Object.entries(words)) {
        const el = page.locator(`${box} form[data-form="${form}"] [name="${k}"]`).first();
        if ((await el.evaluate((x) => x.tagName)) === "SELECT") await el.selectOption(String(v));
        else await el.fill(String(v));
      }
      await page.locator(`${box} form[data-form="${form}"] :is(.primary, button:not([type=button]))`).first().click();
      await page.waitForTimeout(30);
    },
    closed: async (what) => { if (await page.waitForSelector(dlg, { state: "detached", timeout: 2000 }).then(() => 0, () => 1)) p.say(`${what}: its card's still open`); },
    text: () => page.innerText("#app"),
    async has(t, what = t) { if (!(await p.text()).replace(/\s+/g, " ").includes(t)) p.say(`${what}: "${t}" isn't on the screen`); },
    async look(what) {
      await checkScreen(page, `${who}, ${what}`, note, { axe: true });
      await page.setViewportSize({ width: 320, height: 700 });
      await checkScreen(page, `${who}, ${what} at 320`, note);
      await page.setViewportSize({ width: 390, height: 860 });
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `${who}-${what}`.replace(/\W+/g, "-") + ".png") });
    },
    // Roll a skill at a challenge with the d20 on n, or your own die typed in.
    async roll(skill, ch, n, { mode = "act", own = false, before = null } = {}) {
      if (await page.$('#app [data-act="r-done"]')) await p.tap("r-done");
      else await p.tab("sheet");
      // A roll they left half way is still there till it's finished with.
      if (await page.$('#app [data-act="r-back"]')) {
        await p.tap("r-back");
        if (await page.$('#app [data-act="r-done"]')) await p.tap("r-done");
        else await p.tab("sheet");
      }
      await p.tap(mode === "defend" ? "defend" : "do-it");
      await p.tap("r-skill", { s: skill });
      await p.tap("r-ch", { n: ch });
      if (before) await before();
      // Whichever way this phone was rolling last time, it stays that way.
      if (Boolean(await page.$('#app form[data-form="r-real"]')) !== own) await p.tap("r-die");
      if (own) return p.send("r-real", { n });
      await p.dice([n, 20]);
      await p.tap("r-go");
    },
    // Undo n times, and the sheet's exactly what it was.
    async undo(n, was, what) {
      for (let i = 0; i < n; i++) await page.locator('.sh-bar [data-act="undo"]').click();
      p.same(await p.z(), was, `undoing ${what}`);
    },
  };
  return p;
}
const make = async (p, name, power, picks) => {
  await p.page.goto(`${site.base}/characters/?new`);
  await p.type('[data-in="name"]', name);
  await p.type('[data-in="concept"]', `${name}, for testing`);
  await p.tap("step", { k: 1 });
  for (const s of ["might", "reason", "channel"]) await p.send(`perm"][data-s="${s}`, { t: `I can test ${s}` });
  await p.tap("step", { k: 2 });
  if (power) {
    await p.tap("power-add", { p: power });
    for (const a of picks) await p.tap("pick", { a });
    await p.tap("close");
    await p.closed("picking");
  }
  await p.tap("step", { k: 4 });
  await p.tap("made");
  await p.page.waitForSelector(".sh-tabs");
  if (power) {
    await p.tab("power");
    p.same(await p.page.getAttribute("#sh-power .sh-hint a", "href"), `/rules/${power}/`, "Read the rules goes to the power's own chapter");
    await p.tab("sheet");
  }
};
const pools = (z) => [z.play.pools.stamina, z.play.pools.focus, z.play.pools.resolve];

const PLAY = {
  async "Making one"() {
    const p = await player("Nadia", { light: false });
    const { page } = p;
    await page.goto(`${site.base}/`);
    await page.click("#hm-new, a[href*='?new'] >> nth=0");
    await page.waitForSelector(".sh-mk");
    await p.look("step 1");
    // Backing out with nothing written and starting again carries on with the
    // same one, so no empty characters pile up.
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("zi-characters")).characters.length);
    await page.goto(`${site.base}/characters/?new`);
    await page.waitForSelector(".sh-mk");
    p.same(await saved(), 1, "starting twice with nothing written");
    // No name, no sheet: it asks, and nothing's lost.
    await p.type('[data-in="concept"]', "An exile with a sword, looking for a home");
    await p.tap("step", { k: 4 });
    await p.tap("made");
    if (!(await page.innerText("#cc-toast")).includes("Give them a name")) p.say("doesn't ask for a name");
    await page.waitForSelector('[data-in="name"]');
    await p.type('[data-in="name"]', "Nadia <b>of</b> the “Reach”");
    p.same(await page.inputValue('[data-in="concept"]'), "An exile with a sword, looking for a home", "the concept's still there");
    await p.tap("step", { k: 1 });
    for (const [s, t] of [["agility", "I can dance along a rooftop"], ["agility", "I can duel"], ["endure", "I can walk all night"], ["perceive", "I can hear a lie"], ["presence", "I can hold a room"], ["presence", "I can stare down a guard"]]) await p.send(`perm"][data-s="${s}`, { t });
    await p.look("step 2");
    await p.has("6 written", "it counts them");
    // Typed and not added, then on to the next step: it's kept, and so is
    // what's in another box when one's added.
    await page.fill('form[data-form="perm"][data-s="reason"] [name="t"]', "read a map");
    await p.send(`perm"][data-s="channel`, { t: "call the wind" });
    p.same(await page.inputValue('form[data-form="perm"][data-s="reason"] [name="t"]'), "read a map", "the other box keeps its words");
    await p.tap("step", { k: 2 });
    await p.tap("step", { k: 1 });
    const typed = (await p.z()).perms;
    p.same([typed.reason, typed.channel], [["I can read a map"], ["I can call the wind"]], "Next keeps what's typed, as they'd say it");
    for (const s of ["reason", "channel"]) { await p.tap("perm", { s }); await p.tap("perm-off"); await p.closed("a permission"); }
    await p.tap("step", { k: 2 });
    await p.look("step 3");
    await p.tap("step", { k: 3 });
    await p.type('[data-in="aspiration"]', "Find out who sold my family out");
    await p.type('[data-in="vice"]', "I never walk away from a dare");
    await p.look("step 4");
    await p.tap("step", { k: 4 });
    await p.send("bond-new", { who: "Jack", t: "Jack saved my life" });
    await p.look("step 5");
    await p.tap("made");
    await page.waitForSelector(".sh-tabs");
    const ch = await p.saved();
    p.same(ch.name, "Nadia <b>of</b> the “Reach”", "her name, as typed");
    if (await page.$(".sh-who b")) p.say("her name turned into HTML");
    p.same(pools(ch.z), [6, 4, 5], "pools are 3 and a permission each");
    p.same(ch.z.play.aura, 1, "she starts with an Aura");
    await p.look("the sheet");
    // A roll with everything on it: pushed twice, Harder off the roll, on a bond.
    await p.roll("agility", 6, 9, { before: async () => {
      await page.click("#app details[data-open='r-extra'] > summary");
      await p.tap("r-push", { by: 1 }); await p.tap("r-push", { by: 1 });
      await p.tap("r-add", { k: "harder", w: "off" });
      await p.tap("r-bond");
      await p.look("a roll with extras");
    } });
    // Power 1 (3), Agility 2 permissions (6), +6 pushed, -3 Harder, +3 bond = +15, and 9 is 24 on 18: 2 steps.
    await p.has("24, against 18", "what it adds up to");
    await p.has("with 2 steps", "the steps");
    await p.has("4 damage", "1, 2 steps and Harder");
    let z = await p.z();
    p.same(pools(z), [4, 4, 5], "pushing costs 2 Stamina");
    p.same(z.bonds[0].used, 1, "the bond's call is used");
    await p.look("a good roll");
    // It's in her story, in her words, and she can change them.
    p.same(z.story.map((x) => x.t), ["I use Agility, and it works."], "the roll's a line in her story");
    await p.tap("told");
    await p.send("told", { t: "I came over the rooftops for him" });
    await p.closed("changing a line");
    p.same((await p.z()).story.map((x) => [x.t, x.own]), [["I came over the rooftops for him", true]], "her own words");
    // The other five skills' pools, a hit that spills, and out of the scene.
    await p.roll("reason", 5, 2, { own: true });
    // +3 and 2 is 5 against 15: 10 under, 3 steps.
    await p.has("Your GM gets 3 steps", "a bad miss");
    await p.tap("r-done");
    const was = await p.z();
    await p.tap("hit");
    for (let i = 0; i < 5; i++) await p.tap("hit-n", { by: 1 });
    await p.look("a big hit");
    await p.tap("hit-go");
    await p.closed("the hit");
    // 6 off 4 Stamina leaves 2, which take 4 from another pool, the fullest: Resolve 5.
    p.same(pools(await p.z()), [0, 4, 1], "what's over an empty pool costs double");
    await p.has("You’re out of Stamina", "it says what 0 means");
    await p.undo(1, was, "a hit");
    // The once-a-scene moves, rest and its questions, a scene and a session.
    await p.tap("pool", { k: "stamina" });
    await p.look("a pool");
    await p.tap("pool-by", { by: -1 }); await p.tap("pool-by", { by: -1 }); await p.tap("pool-by", { by: -1 });
    await p.tap("close");
    await p.closed("the pool");
    await p.tap("recover", { k: "breath" });
    p.same(pools(await p.z()), [4, 4, 5], "Catch your breath gives half, 3");
    if (await page.locator('#app [data-act="recover"][data-k="breath"]').isEnabled()) p.say("Catch your breath twice in a scene");
    await p.tap("pool", { k: "resolve" });
    for (let i = 0; i < 4; i++) await p.tap("pool-by", { by: -1 });
    await p.tap("close");
    await p.tap("rest");
    await p.look("a rest");
    await p.tap("rest-q", { k: "resolve", i: 0 });
    await p.tap("rest-go");
    p.same(pools(await p.z()), [6, 4, 5], "a rest gives half, and an answer fills that pool");
    await p.tap("scene");
    p.same((await p.z()).play.once, {}, "a new scene brings them back");
    await p.tap("session");
    p.same((await p.z()).bonds[0].used, 0, "a new session brings the bond back");
    // Aura.
    await p.tap("aura");
    await p.look("the Aura");
    await p.tap("aura-give");
    p.same((await p.z()).play.aura, 0, "given away");
    // Bonds: both columns, shift, awakening, taking one off.
    await p.tap("person");
    await page.click("#cc-dialog details[data-open='bond-line'] > summary");
    await page.fill('form[data-form="bond-line"] [name="t"]', "I left him behind in Marrow");
    await page.click('form[data-form="bond-line"] [value="theirs"]');
    await p.look("someone she knows");
    await p.tap("bond-line", { side: "yours", i: 0 });
    await p.look("a line");
    await p.tap("line-shift");
    await p.closed("shifting a line");
    p.same([(await p.z()).bonds[0].yours.length, (await p.z()).bonds[0].theirs.length], [0, 2], "a line shifts across");
    await p.tap("person");
    await p.tap("bond-line", { side: "theirs", i: 0 });
    await p.tap("line-off", { why: "Awakening" });
    p.same((await p.z()).bonds[0].theirs, ["Jack saved my life"], "an awakening takes the line off");
    await p.closed("an awakening");
    await p.tap("person");
    await p.tap("bond-edit");
    await p.look("changing a bond");
    await p.send("bond", { who: "Old Jack" });
    p.same((await p.z()).bonds[0].who, "Old Jack", "a new name");
    // Gear, notes, permissions and Power.
    await p.closed("a new name");
    await p.send("item", { t: "A sabre" });
    await p.tap("item", { i: 0 });
    await p.look("something carried");
    await p.send("item-edit", { note: "3 steps to hit everyone close" });
    await p.closed("something carried");
    await p.tab("story");
    await p.send("tell", { t: "We buried Jack at dawn" });
    p.same((await p.z()).story.at(-1).t, "We buried Jack at dawn", "a line of her own");
    await page.fill("#sh-notes-in", "Line one\nLine two");
    await p.look("the story");
    await page.waitForTimeout(400);
    p.same([(await p.z()).items, (await p.z()).notes], [[{ t: "A sabre", note: "3 steps to hit everyone close" }], "Line one\nLine two"], "gear and notes");
    await p.tab("build");
    await p.look("build");
    await p.tap("perm", { s: "agility", i: 0 });
    await p.look("a permission");
    await p.send("perm-edit", { s: "might" });
    z = await p.z();
    p.same([z.perms.might, z.perms.agility], [["I can dance along a rooftop"], ["I can duel"]], "a permission moves skill");
    await p.tap("power", { by: 1 });
    p.same((await p.z()).power, 2, "Power 2");
    // It's all there after closing the page.
    const kept = await p.saved();
    await page.reload();
    await page.waitForSelector(".sh-tabs");
    p.same(await p.saved(), kept, "a reload");
    // Print: one page, and what's on it.
    await page.evaluate(() => { window.print = () => { window.printed = true; }; });
    await p.tap("print");
    await page.waitForFunction(() => window.printed);
    await page.emulateMedia({ media: "print" });
    const sheets = (await page.pdf({ format: "A4", preferCSSPageSize: true })).toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g).length;
    if (sheets !== 1) p.say(`prints on ${sheets} pages`);
    await page.emulateMedia({ media: "screen" });
    // A copy is its own character, and deleting asks first.
    await p.tap("copy-char");
    await page.waitForFunction(() => /\(copy\)/.test(document.querySelector(".sh-who h1")?.textContent));
    await p.tab("build");
    await p.tap("delete");
    if ((await page.evaluate(() => JSON.parse(localStorage.getItem("zi-characters")).characters.length)) !== 2) p.say("one tap deleted it");
    await p.tap("delete");
    await page.waitForSelector(".cc-mine");
    p.same(await page.evaluate(() => JSON.parse(localStorage.getItem("zi-characters")).characters.map((c) => c.name)), [kept.name], "the copy's gone and she isn't");
    await page.context().close();
  },

  async Summoner() {
    const p = await player("Summoner", { light: true });
    const { page } = p;
    const all = ["call-more", "swarm", "command-again", "swap", "guard-me", "recall", "greater-call", "swift-binding", "true-name"];
    await make(p, "Ilse", "summoner", all.slice(0, 2));
    await p.tab("power");
    await p.look("two picks");
    const was = await p.z();
    p.same(pools(was), [4, 4, 4], "3 and a permission in each");
    await p.tap("host");
    await p.look("calling a host");
    await p.dice([4, 4], [3, 4], [1, 4]);
    await p.tap("host-go");
    let z = await p.z();
    p.same([z.play.summons, z.play.pools.resolve], [8, 1], "3 Resolve is 3d4: 4, 3 and 1");
    await p.look("the host");
    await p.tap("close");
    await p.undo(1, was, "a host");
    await p.tap("host");
    await p.send("host-real", { n: 12 });
    await p.tap("close");
    p.same((await p.z()).play.summons, 12, "your own dice");
    // Summons on the die: 7 and +6 is 13 on 15, 2 short, then 3 more for a step.
    await p.roll("channel", 5, 7);
    await p.look("a miss with summons");
    await p.tap("r-summon", { n: 2 });
    await p.has("It works");
    await p.tap("r-summon", { n: 3 });
    await p.has("takes 1 step off");
    p.same((await p.z()).play.summons, 7, "5 spent");
    // Call more, off the steps.
    await p.roll("channel", 4, 18);
    await p.has("4 steps left", "24 on 12");
    await p.dice([2, 4]);
    await p.tap("r-spend", { k: "call-more" });
    p.same((await p.z()).play.summons, 9, "Call more: a d4, and it's a 2");
    // Binding, at the cost and no more pacts than picks.
    await p.tab("power");
    await page.click("#app details[data-open='bound'] > summary");
    await p.tap("bind");
    await p.look("binding");
    await p.send("bind", { name: "The Ash Hound", ch: 1, max: 5 });
    await p.closed("binding");
    z = await p.z();
    const hound = z.play.bound[0];
    await p.tap("bound-out");
    z = await p.z();
    p.same([z.play.summons, z.play.bound[0].out], [4, true], "challenge 1 costs 5 summons");
    await p.tap("bound-hits", { by: -1 });
    await p.look("the bound");
    await p.tap("picks", { p: "summoner" });
    for (const a of all.slice(2)) await p.tap("pick", { a });
    await p.look("the menu");
    await p.tap("close");
    await p.look("nine picks");
    p.same((await p.z()).play.pools.focus, 4, "Focus full for Recall");
    await p.tap("bound-store", { id: hound.id });
    z = await p.z();
    p.same([z.play.bound[0].stored, z.play.bound[0].hits, z.play.pools.focus], [true, 4, 3], "recalled with its hits");
    await p.tab("sheet");
    await p.tap("scene");
    z = await p.z();
    p.same([z.play.summons, z.play.bound[0].stored], [0, true], "the host's gone, and the recalled one isn't");
    await p.tap("rest"); await p.tap("rest-go");
    await p.tab("power");
    await p.tap("bound-out", { id: hound.id });
    p.same((await p.z()).play.bound[0].out, true, "out free");
    // Greater call: the Aura, and a size up from the 9th pick's d12 to a d20.
    await p.tap("host");
    await p.tap("host-greater");
    await p.dice([20, 20]);
    while ((await page.innerText("#cc-dialog .sh-step output")) !== "1") await p.tap("host-n", { by: -1 });
    await p.tap("host-go");
    await p.tap("close");
    z = await p.z();
    p.same([z.play.summons, z.play.aura], [20, 0], "a d20, and the Aura's spent");
    await page.context().close();
  },

  async Oracle() {
    const p = await player("Oracle", { light: false });
    const { page } = p;
    const all = ["expose", "glimpse", "still-mind", "twist-fate", "linked-fates", "deeper-sight", "touch-of-the-past", "omen", "echo-of-the-past"];
    await make(p, "Oona", "oracle", all.slice(0, 3));
    let z = await p.z();
    // Reason 1 permission: 3 + 1, a pick each 3, Still mind 2.
    p.same(pools(z), [4, 9, 4], "1 Focus a pick, and 2 for Still mind");
    await p.tab("power");
    await page.selectOption('[data-in="number"]', "7");
    await p.look("three picks");
    await p.tab("sheet"); await p.tap("scene");
    const start = pools(await p.z());
    await p.tap("aura"); await p.tap("aura-give");
    await p.roll("reason", 5, 7);
    z = await p.z();
    p.same(z.play.aura, 1, "your number's an Aura");
    await p.has("That’s your number");
    await p.tap("r-foresight");
    await p.has("19, against 15", "Foresight's 2 steps, after the die");
    p.same((await p.z()).play.pools.focus, 8, "for 1 Focus");
    if (await page.$('#app [data-act="r-foresight"]')) p.say("Foresight twice on a roll without Deeper sight");
    await p.look("a foreseen roll");
    await p.tap("r-spend", { k: "expose" }).catch(() => {});
    await p.tab("power");
    await p.tap("ability", { a: "glimpse" });
    await p.look("using Glimpse");
    await p.tap("ability-go", { w: "focus" });
    p.same((await p.z()).play.pools.focus, 7, "Glimpse is 1 Focus");
    await p.tap("ability", { a: "twist-fate" }).catch(() => {});
    await p.tap("picks", { p: "oracle" });
    for (const a of all.slice(3)) await p.tap("pick", { a });
    await p.tap("close");
    await p.look("nine picks");
    await p.tap("aura-use", { k: "oracle" });
    p.same(pools(await p.z()), start, "the scene rewinds, pools and all");
    await p.tap("truth");
    if (await page.locator('#app [data-act="truth"]').isEnabled()) p.say("two truths in a session");
    await page.fill('[data-in="linked"][data-i="0"]', "Bram");
    await p.tap("link-step", { n: 2 });
    z = await p.z();
    p.same([z.play.linked[0], z.play.pools.focus], ["Bram", start[1] - 2], "2 steps to someone linked");
    // Foresight's once a roll, and Deeper sight's a second Focus for 1 more.
    await p.roll("reason", 5, 3);
    const rolled = await p.z();
    await p.tap("r-foresight");
    await p.has("15, against 15", "Foresight");
    await p.has("Deeper sight");
    await p.look("Deeper sight on a roll");
    await p.tap("r-foresight");
    await p.has("18, against 15", "and 1 more step with Deeper sight");
    p.same((await p.z()).play.pools.focus, rolled.play.pools.focus - 2, "for 2 Focus");
    if (await page.$('#app [data-act="r-foresight"]')) p.say("a 3rd Focus on a roll");
    await p.undo(2, rolled, "Foresight and Deeper sight");
    await p.has("9, against 15", "the roll's back as it was");
    if (!(await page.innerText('#app [data-act="r-foresight"]')).includes("1 Focus")) p.say("undo should give Foresight back");
    // A reroll costs one of each, and 3 steps get a Focus back.
    const was = pools(z);
    await p.roll("reason", 4, 2);
    await p.dice([15, 20]);
    await p.tap("r-again");
    p.same(pools(await p.z()), was.map((n) => n - 1), "1 from each pool");
    await p.has("21, against 12", "the new die");
    await p.tap("r-spend", { k: "focus" });
    p.same((await p.z()).play.pools.focus, was[1], "3 steps for a Focus");
    await page.context().close();
  },

  async Berserker() {
    const p = await player("Berserker", { light: true });
    const { page } = p;
    const all = ["ground-slam", "war-cry", "iron-hide", "execute", "shrug-it-off", "charge", "hurl", "tear-apart", "bodyguard"];
    await make(p, "Brakka", "berserker", all.slice(0, 5));
    // Might 1: 3 + 1, a pick each 5, Iron hide 2.
    p.same(pools(await p.z()), [11, 4, 4], "1 Stamina a pick, and 2 for Iron hide");
    await p.roll("might", 6, 8, { before: async () => {
      await p.tap("r-push", { by: 1 });
      await p.tap("r-add", { k: "ground-slam", w: "stamina" });
      await p.look("a slam");
    } });
    let z = await p.z();
    p.same([z.play.pools.stamina, z.play.fury], [8, 3], "3 Stamina spent is 3 Fury");
    if (!z.play.rage) p.say("3 Fury should be a Rage");
    // +6, +3 pushed and 8 is 17 on 18. A Fury is +3.
    await p.tap("r-fury");
    await p.has("20, against 18", "a Fury's a step");
    p.same((await p.z()).play.fury, 2, "and it's spent");
    await p.look("Fury on a roll");
    // Paying for a slam with the last of it ends the Rage, and that costs them.
    const was = await p.z();
    await p.roll("might", 6, 8, { before: async () => {
      await p.tap("r-add", { k: "ground-slam", w: "fury" });
    } });
    z = await p.z();
    p.same([z.play.fury, z.play.rage, z.play.after], [0, false, "lose"], "the last Fury on a slam ends the Rage");
    await p.undo(1, was, "that slam");
    await p.tap("r-add", { k: "ground-slam", w: "fury" }); // and off again
    // Fury goes on before the die as well, a step for each.
    await p.roll("might", 6, 8, { before: () => p.tap("r-rage", { by: 1 }) });
    await p.has("17, against 18", "a Fury before the roll's a step");
    p.same((await p.z()).play.fury, 1, "and it's spent when it's thrown");
    await p.undo(1, was, "Fury before the roll");
    await p.tab("power");
    await p.look("in a Rage");
    await p.tap("rage-round");
    p.same((await p.z()).play.fury, 3, "1 Fury back a round");
    await p.tap("ability", { a: "war-cry" });
    await p.look("War cry");
    await p.tap("ability-go", { w: "stamina" });
    z = await p.z();
    p.same([z.play.pools.stamina, z.play.fury], [5, 6], "Stamina still gives Fury");
    // Hits drain Fury first, and the last of it ends the Rage.
    await p.tab("sheet");
    await p.tap("hit");
    for (let i = 0; i < 6; i++) await p.tap("hit-n", { by: 1 });
    await p.look("a hit in a Rage");
    await p.tap("hit-go");
    z = await p.z();
    p.same([z.play.pools.stamina, z.play.fury, z.play.rage, z.play.after], [4, 0, false, "lose"], "7 off 6 Fury and 1 Stamina ends it");
    await p.has("You lose your next action");
    await p.tap("after-off");
    // Shrug it off pays what it would've done.
    await p.roll("endure", 5, 5, { mode: "defend" });
    await p.tap("hit");
    const n = Number(await page.innerText("#cc-dialog .sh-step output"));
    await p.look("Shrug it off");
    if (n <= 4) {
      await p.tap("hit-shrug", { w: "stamina" });
      z = await p.z();
      p.same([z.play.pools.stamina, z.play.fury], [4 - n, n], "Stamina for the hit, and Fury for the Stamina");
    }
    await p.tab("power");
    await p.tap("picks", { p: "berserker" });
    for (const a of all.slice(5)) await p.tap("pick", { a });
    await p.tap("close");
    await p.look("nine picks");
    await p.tap("aura-use", { k: "berserker" });
    z = await p.z();
    p.same([z.play.fury, z.play.rage, z.play.aura], [15, true, 0], "Last stand fills it");
    await p.roll("might", 6, 8);
    await p.tap("r-fury");
    await p.has("20, against 18", "2 steps a Fury at the 9th");
    await page.context().close();
  },

  async Shifter() {
    const p = await player("Shifter", { light: false });
    const { page } = p;
    const all = ["enlarge-and-shrink", "reabsorb", "thick-hide", "lasting-trait", "adapt", "mimic", "graft", "planted-eye", "many-faces"];
    await make(p, "Sable", "shifter", all.slice(0, 4));
    await p.tab("power");
    await p.look("four picks");
    await p.tap("grow", { a: "" });
    await p.look("growing a trait");
    await p.send("grow", { t: "Claws", skill: "might" });
    await p.closed("growing");
    let z = await p.z();
    p.same([pools(z), z.play.traits.map((t) => [t.t, t.skill, t.pts])], [[2, 4, 4], [["Claws", "might", 1]]], "claws for 2 Stamina");
    await p.tab("sheet");
    await p.has("+9", "Might's up a step");
    await p.has("Claws a trait", "and it's with what they can do");
    await p.tab("power");
    // Without the action it's double, off another kind's pool.
    await p.tap("grow", { a: "" });
    await p.tap("grow-kind", { k: "mind" });
    await p.type('[name="t"]', "Eyes in the back of my head");
    await p.tap("grow-how", { k: "double" });
    p.same(await page.inputValue('#cc-dialog [name="t"]'), "Eyes in the back of my head", "the words stay while you choose");
    await p.send("grow", { skill: "perceive" });
    z = await p.z();
    p.same(pools(z), [2, 0, 4], "4 Focus without an action");
    // Reabsorb, and a trait to soak a hit: 4 for a body trait with Thick hide.
    await p.tap("trait", { id: z.play.traits[1].id });
    await p.look("a trait");
    await p.tap("trait-back");
    z = await p.z();
    p.same([pools(z), z.play.traits.length], [[2, 4, 4], 1], "Reabsorb gives it back");
    await p.tab("sheet");
    await p.tap("hit");
    for (let i = 0; i < 4; i++) await p.tap("hit-n", { by: 1 });
    await p.tap("hit-soak");
    await p.look("soaking a hit");
    await p.tap("hit-go");
    z = await p.z();
    p.same([pools(z), z.play.traits.length], [[1, 4, 4], 0], "5, less 4 for the claws");
    // Sizes, one that lasts, and the copy.
    await p.tap("rest"); await p.tap("rest-q", { k: "stamina", i: 1 }); await p.tap("rest-go");
    await p.tab("power");
    await p.tap("grow", { a: "enlarge-and-shrink" });
    await p.tap("grow-size", { by: 1 });
    await p.look("getting bigger");
    await p.send("grow", { t: "Six metres tall" });
    z = await p.z();
    p.same(pools(z), [2, 4, 4], "2 sizes for 2 Stamina");
    await p.tap("trait", { id: z.play.traits[0].id });
    await p.tap("trait-last");
    await p.tap("close");
    await p.tap("aura-use", { k: "shifter" });
    z = await p.z();
    p.same(z.play.copy, { stamina: 1, focus: 2, resolve: 2 }, "the copy has half of each, rounded up");
    await p.look("the copy");
    await p.tab("sheet"); await p.tap("scene");
    z = await p.z();
    p.same([z.play.traits.map((t) => t.t), z.play.copy], [["Six metres tall"], null], "the lasting trait stays and the copy goes");
    await p.tab("power");
    await p.tap("picks", { p: "shifter" });
    for (const a of all.slice(4)) await p.tap("pick", { a });
    await p.tap("close");
    await p.look("nine picks");
    await p.tap("grow", { a: "adapt" });
    await p.send("grow", { t: "Fireproof scales", skill: "endure" });
    z = await p.z();
    p.same([z.play.traits.length, pools(z)], [2, [2, 4, 4]], "Adapt's free");
    if (await page.locator('#app [data-act="grow"][data-a="adapt"]').isEnabled()) p.say("Adapt twice in a scene");
    for (const a of ["planted-eye", "many-faces", "mimic", "graft"]) { await p.tap("grow", { a }); await p.look(`growing ${a}`); await p.tap("close"); await p.closed(a); }
    await page.context().close();
  },

  // Each of the six: every tab reads, a roll goes through, and a power can be
  // added to one that hasn't got one.
  async "Ready-made"() {
    const p = await player("Crew");
    const { page } = p;
    for (const c of CREW) {
      await page.goto(`${site.base}/`);
      await page.click(`a[href="/characters/?play=${c.id}"]`);
      await page.waitForSelector(".sh-view");
      const want = c.z();
      const has = want.powers[0];
      p.same(pools(await p.z()), pools(want), `${c.name}: pools`);
      for (const t of ["story", "build", "sheet"]) {
        await p.tab(t);
        await checkScreen(page, `${c.name} ${t}`, note, { axe: t === "sheet" });
        if (t === "sheet") for (const b of want.bonds) await p.has(b.who, `${c.name}'s bond`);
      }
      await p.tab("power");
      await p.has(has ? "Change your picks" : "You can go without one", `${c.name}'s power`);
      const skill = Object.keys(want.perms).sort((a, b) => want.perms[b].length - want.perms[a].length)[0];
      const total = 11 + 3 * (1 + want.perms[skill].length);
      await p.roll(skill, 6, 11);
      await p.has(`${total}, against 18`, `${c.name} rolls ${skill}`);
      await p.tap("r-done");
      if (!has) {
        await p.tab("power");
        await p.tap("power-add", { p: "shifter" });
        await p.tap("close");
        await p.closed("picking");
        p.same((await p.z()).powers.map((x) => x.key), ["shifter"], `${c.name} takes a power later`);
      }
    }
    await page.context().close();
  },

  // Old and December characters: opening one changes nothing that's saved,
  // and playing on them works.
  async "Moved across"() {
    const chars = JSON.parse(readFileSync("tests/fixtures/old-characters.json", "utf8")).characters.map((x) => x.ch);
    const p = await player("Returning", { saved: { "zi-characters": { v: 1, characters: chars } } });
    const { page } = p;
    const all = () => page.evaluate(() => JSON.parse(localStorage.getItem("zi-characters")).characters);
    for (const ch of chars) for (const t of ["sheet", "roll", "story", "build", "power", "bonds", "gear"]) {
      await page.goto(`${site.base}/characters/?c=${encodeURIComponent(ch.id)}&t=${t}`);
      await page.waitForSelector(".sh-view");
      await checkScreen(page, `${ch.id} ${t}`, note, { axe: t === "sheet" });
    }
    p.same(await all(), chars, "opening them all changes nothing");
    const ch = chars[0];
    await page.goto(`${site.base}/characters/?c=${ch.id}`);
    await page.click(".sh-moved summary");
    await p.look("the list to check");
    await p.tap("todo", { k: "*" });
    if (await page.$(".sh-moved")) p.say("the card's still up");
    const now = (await all()).find((c) => c.id === ch.id);
    p.same({ ...now, z: undefined, saved: undefined }, { ...ch, z: undefined, saved: undefined }, "the old sheet's untouched beside the new one");
    await page.locator('.sh-bar [data-act="undo"]').click();
    p.same((await p.saved()).z.moved.todo.length > 0, true, "Undo goes back to how it was");
    if (!(await page.$(".sh-moved"))) p.say("Undo didn't bring the list to check back");
    // Words written after a tap are never what Undo takes back.
    await page.goto(`${site.base}/characters/?c=${ch.id}`);
    await p.tap("todo", { k: "*" });
    await p.tab("build");
    await p.type('[data-in="vice"]', "I can’t say no to a dare");
    await p.type('[data-in="concept"]', "Someone new");
    await page.locator('.sh-bar [data-act="undo"]').click();
    const after = (await p.saved()).z;
    p.same([after.vice, after.concept, after.moved.todo.some((x) => x.k === "skills")], ["I can’t say no to a dare", "Someone new", true], "Undo keeps what's been typed since");
    await page.context().close();
  },
};
const only = process.argv[2];
await Promise.all(Object.entries(PLAY).filter(([k]) => !only || k === only).map(async ([name, run]) => {
  const t = Date.now();
  await run().catch((err) => note(`${name} stopped: ${err.stack.split("\n").slice(0, 6).join("\n")}`));
  console.log(`${name}: ${Math.round((Date.now() - t) / 1000)}s`);
}));
await browser.close();
site.close();
console.log(problems.length ? `\n${problems.length} problems` : "\nAll checks passed");
process.exitCode = problems.length ? 1 : 0;
