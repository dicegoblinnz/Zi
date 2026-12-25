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
import * as R from "../src/sheet/rules.js";
import { checkScreen, launch, open, serve } from "./serve.mjs";

const SHOTS = process.env.SHOTS || null;
const problems = [];
const note = (p) => { problems.push(p); console.log("  ✗ " + p); };
const site = await serve(Number(process.env.ZI_PORT) || 4174);
const browser = await launch();

// A finger on the sheet, from one place to another in shares of the screen, and
// which tab they're on once it's settled.
async function swipe(p, from, to, { on = ".sh-view", y = 0, how = "pointerup", tap = false } = {}) {
  await p.page.evaluate(([from, to, on, y, how, tap]) => {
    const w = document.defaultView;
    const el = document.querySelector(`#app ${on}`);
    const say = (type, k) => {
      const at = { bubbles: true, cancelable: true, clientX: from * w.innerWidth + (to - from) * w.innerWidth * k, clientY: 300 + y * w.innerWidth * k, detail: 1 };
      const e = new w.MouseEvent(type, at);
      for (const [n, v] of Object.entries({ pointerId: 7, pointerType: "touch", isPrimary: true })) Object.defineProperty(e, n, { value: v });
      return el.dispatchEvent(e);
    };
    say("pointerdown", 0);
    for (let k = 1; k <= 8; k++) say("pointermove", k / 8);
    say(how, 1);
    if (tap) say("click", 1);
  }, [from, to, on, y, how, tap]);
  for (let i = 0; i < 80; i++) {
    await p.page.waitForTimeout(15);
    if (await p.page.evaluate(() => !document.querySelector(".sh-beside") && !document.documentElement.classList.contains("is-swiping") && !document.querySelector("#app .sh-view").style.transform)) break;
  }
  if (await p.page.$(".sh-beside")) p.say("a swipe's left the next tab lying about");
  return p.page.getAttribute('#app .sh-tabs [aria-current="page"]', "data-t");
}
// Swiping goes through the tabs in order, and nothing else sets it off.
async function swipes(p) {
  const { page } = p;
  await p.tab("sheet");
  const was = JSON.stringify(await p.saved());
  const tabs = ["sheet", "can", "power", "people", "gear", "story"];
  for (const t of tabs.slice(1)) p.same(await swipe(p, 0.8, 0.2), t, `swiping left to ${t}`);
  p.same(await swipe(p, 0.8, 0.2), "story", "there's nothing after Story");
  for (const t of tabs.slice(0, -1).reverse()) p.same(await swipe(p, 0.2, 0.8), t, `swiping right to ${t}`);
  p.same(await swipe(p, 0.2, 0.8), "sheet", "there's nothing before Play");
  await p.tab("can");
  p.same(await swipe(p, 0.5, 0.6, { y: 0.9 }), "can", "scrolling isn't a swipe");
  p.same(await swipe(p, 0.8, 0.2, { how: "pointercancel" }), "can", "a swipe the phone took back");
  p.same(await swipe(p, 0.01, 0.7), "can", "off the left edge is the phone's own Back");
  p.same(await swipe(p, 0.99, 0.3), "can", "and so's off the right");
  p.same(await swipe(p, 0.8, 0.2, { on: ".sh-dock" }), "can", "the bar at the bottom doesn't swipe");
  p.same(await swipe(p, 0.8, 0.2, { on: '[data-act="skill"]', tap: true }), "power", "starting on a button");
  await p.closed("a swipe that let go over a button");
  await p.tab("story");
  p.same(await swipe(p, 0.2, 0.8, { on: '[data-form="tell"] input' }), "story", "a box to write in doesn't swipe");
  await p.tab("me");
  await swipe(p, 0.2, 0.8);
  if (!(await page.$("#app .sh-view.is-me"))) p.say("You isn't one of the tabs, and it swiped");
  // Each one's where it was left, and Back's still their sheet.
  await p.tab("can");
  await page.evaluate(() => scrollTo(0, 120));
  const down = await page.evaluate(() => Math.round(scrollY));
  await swipe(p, 0.8, 0.2);
  p.same(await swipe(p, 0.2, 0.8), "can", "there and back");
  p.same(await page.evaluate(() => Math.round(scrollY)), down, "Skills is where they left it");
  await p.tap("d20");
  p.same(await swipe(p, 0.8, 0.2), "can", "nothing swipes under a card");
  await p.tap("close");
  await p.closed("the plain d20");
  await page.evaluate(() => history.back());
  await page.waitForSelector("#app .sh-view.is-sheet");
  p.same(JSON.stringify(await p.saved()), was, "swiping changes nothing");
}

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
    // The tabs are out of the way while they're rolling, so it's back first.
    async tab(t) {
      if (!(await page.$("#app .sh-tabs"))) await p.tap("tab", { t: "sheet" });
      await p.tap("tab", { t });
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
    // A permission, in the skill's own box.
    async write(s, t) { if (!(await page.$(`#app form[data-form="perm"][data-s="${s}"]`))) await p.tap("skill", { s }); await p.send(`perm"][data-s="${s}`, { t }); },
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
    // Roll a skill at a challenge with the d20 on n and theirs on foe, or your
    // own dice typed in. With no foe it can't fight back.
    async roll(skill, ch, n, { mode = "act", foe = 10, own = false, before = null } = {}) {
      if (await page.$('#app [data-act="r-done"]')) await p.tap("r-done");
      else await p.tab("sheet");
      // A roll they left half way is still there till it's finished with.
      if (await page.$('#app [data-act="r-back"]')) {
        await p.tap("r-back");
        if (await page.$('#app [data-act="r-done"]')) await p.tap("r-done");
        else await p.tab("sheet");
      }
      await p.tap(mode === "defend" ? "defend" : "do-it");
      if (!(await page.$(`#app [data-act="r-skill"][data-s="${skill}"]`))) await p.tap("r-pick");
      await p.tap("r-skill", { s: skill });
      if (await page.$('#app .sh-nine')) p.say("the skills are still up once one's picked");
      await p.tap("r-fights", { v: foe == null ? "" : "1" });
      await p.tap("r-ch", { n: ch });
      if (before) await before();
      // Whichever way this phone was rolling last time, it stays that way.
      if (Boolean(await page.$('#app form[data-form="r-real"]')) !== own) await p.tap("r-die");
      if (own) return p.send("r-real", foe == null ? { n } : { n, foe });
      await p.dice([n, 20], ...(foe == null ? [] : [[foe, 20]]));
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
  for (const s of ["might", "reason", "channel"]) await p.write(s, `I can test ${s}`);
  await p.tap("step", { k: 2 });
  if (power) {
    await p.tap("power-look", { p: power });
    await p.tap("power-add", { p: power });
    for (const a of picks) await p.tap("pick", { a });
    await p.tap("close");
    await p.closed("picking");
  }
  await p.tap("step", { k: 4 });
  await p.tap("made");
  await p.page.waitForSelector(".sh-tabs");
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
    for (const [s, t] of [["agility", "I can dance along a rooftop"], ["agility", "I can duel"], ["endure", "I can walk all night"], ["perceive", "I can hear a lie"], ["presence", "I can hold a room"], ["presence", "I can stare down a guard"]]) await p.write(s, t);
    await p.look("step 2");
    await p.has("6 of ", "it counts them");
    // Typed and not added, then on to another skill or the next step: it's kept.
    await p.tap("skill", { s: "reason" });
    await page.fill('form[data-form="perm"][data-s="reason"] [name="t"]', "read a map");
    await p.tap("skill", { s: "channel" });
    await page.fill('form[data-form="perm"][data-s="channel"] [name="t"]', "call the wind");
    await p.tap("step", { k: 2 });
    await p.tap("step", { k: 1 });
    const typed = (await p.z()).perms;
    p.same([typed.reason, typed.channel], [["I can read a map"], ["I can call the wind"]], "what's typed is kept, as they'd say it");
    for (const s of ["reason", "channel"]) { await p.tap("skill", { s }); await p.tap("perm", { s }); await p.tap("perm-off"); await p.closed("a permission"); }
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
    // A roll with everything on it: pushed twice, on a bond.
    await p.roll("agility", 6, 18, { foe: 9, before: async () => {
      await p.tap("r-push", { by: 1 }); await p.tap("r-push", { by: 1 });
      await p.tap("r-bond");
      await p.look("a roll with extras");
      await p.has("5 against 6: you roll d20, they roll d20 + 3", "2 in Agility, 2 pushed and a bond is 5, against 6");
    } });
    // They're 1 up, so theirs is 12: 18's 6 over, which is 2 steps.
    await p.has("They rolled 9 and +3 makes 12", "what it adds up to");
    await p.has("You win by 6, and that’s 2 steps.", "who won, and the steps");
    let z = await p.z();
    p.same(pools(z), [4, 4, 5], "pushing costs 2 Stamina");
    p.same(z.bonds[0].used, 1, "the bond's call is used");
    // A sword's list: a hit's 1 damage, and 2 cuts are 2 more.
    await page.selectOption('#app [data-in="r-using"]', "sword");
    await p.tap("r-spend", { k: "w-sword-Cut" });
    await p.tap("r-spend", { k: "w-sword-Cut again" });
    p.same((await page.innerText("#app .sh-dmg")).trim(), "3", "a hit and 2 cuts");
    if (await page.$('#app [data-act="r-spend"][data-k="w-sword-Guard up"]')) p.say("a third thing with no steps left");
    await p.look("a good roll");
    // It's in her story, in her words, and she can change them.
    p.same((await p.z()).story.map((x) => x.t), ["I use Agility, and it works."], "the roll's a line in her story");
    await p.tap("told");
    await p.send("told", { t: "I came over the rooftops for him" });
    await p.closed("changing a line");
    p.same((await p.z()).story.map((x) => [x.t, x.own]), [["I came over the rooftops for him", true]], "her own words");
    // A plain d20's a tap from anywhere, again and again, and it's nothing to
    // do with her sheet.
    const plain = JSON.stringify(await p.saved());
    for (const t of ["sheet", "can", "power", "people", "gear", "story", "me"]) {
      await p.tab(t);
      await p.dice([7, 20]);
      await p.tap("d20");
      p.same((await page.innerText("#cc-dialog .sh-d20")).trim(), "7", `a plain d20 off ${t}`);
      await p.dice([20, 20]);
      await p.tap("d20");
      p.same((await page.innerText("#cc-dialog .sh-d20")).trim(), "20", "and another");
      if (!(await page.innerText("#cc-dialog")).includes("Before that: 7")) p.say("the plain d20's forgotten the last one");
      if (t === "sheet") await p.look("a plain d20");
      await p.tap("close");
      await p.closed("the plain d20");
    }
    await swipes(p);
    // Halfway through a roll it's up the top, and the roll's still there after.
    await p.tab("sheet");
    await p.tap("do-it");
    await p.tap("r-skill", { s: "might" });
    await p.tap("r-ch", { n: 3 });
    await p.dice([4, 20]);
    await p.tap("d20");
    await p.tap("close");
    await p.has("against 3:", "the roll's where it was");
    p.same(JSON.stringify(await p.saved()), plain, "a plain d20 changes nothing");
    // Reason's 0 and a lock's 5: 15 on the die, and 2's 13 short, so 4 steps.
    await p.roll("reason", 5, 2, { own: true, foe: null });
    await p.has("needed 15", "a lock's a flat number");
    await p.has("Your GM gets 4 steps", "a bad miss");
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
    // The other two are a press as well, and what they did for it goes in after.
    await p.tap("pool", { k: "focus" });
    for (let i = 0; i < 4; i++) await p.tap("pool-by", { by: -1 });
    await p.tap("close");
    await p.tap("recover", { k: "vice" });
    p.same(pools(await p.z()), [4, 2, 5], "the vice gives half of Focus, 2");
    await p.look("just after the vice");
    await p.send("did", { t: "I bet the ring and lost it" });
    p.same((await p.z()).story.at(-1).t, "I bet the ring and lost it.", "what it cost her, in her words");
    // Used up, it still opens for the story, and gives nothing back.
    await p.tap("drive", { k: "vice" });
    await p.look("the vice again");
    await p.send("drive", { t: "I go back for another hand" });
    p.same([pools(await p.z()), (await p.z()).story.at(-1).t], [[4, 2, 5], "I go back for another hand."], "a second time's only a line");
    await p.tap("pool", { k: "resolve" });
    for (let i = 0; i < 4; i++) await p.tap("pool-by", { by: -1 });
    await p.tap("close");
    await p.tap("recover", { k: "chase" });
    p.same(pools(await p.z()), [4, 2, 4], "the aspiration gives half of Resolve, 3");
    p.same((await p.z()).growth, 0, "and no growth point");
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
    await p.tab("people");
    await p.look("people");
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
    await p.tab("gear");
    await p.send("item", { t: "A sabre" });
    await p.look("gear");
    await p.tap("item", { i: 0 });
    await p.look("something carried");
    if (!(await page.innerText("#cc-dialog")).includes("Run them through")) p.say("a sabre doesn't say what steps buy with it");
    await p.send("item-edit", { note: "3 steps to hit everyone close" });
    await p.closed("something carried");
    await p.tab("story");
    await p.send("tell", { t: "We buried Jack at dawn" });
    p.same((await p.z()).story.at(-1).t, "We buried Jack at dawn", "a line of her own");
    await p.tap("book", { k: "notes" });
    await page.fill("#sh-notes-in", "Line one\nLine two");
    await p.look("the story");
    await page.waitForTimeout(400);
    p.same([(await p.z()).items.map(({ t, note }) => ({ t, note })), (await p.z()).notes], [[{ t: "A sabre", note: "3 steps to hit everyone close" }], "Line one\nLine two"], "gear and notes");
    // Growing: a point a level, and no skill over the crew's ceiling.
    await p.tab("can");
    await p.look("skills");
    await p.tap("growth", { by: 1 });
    await p.tap("flip", { k: "perms-edit" });
    await p.look("changing skills");
    await p.tap("skill", { s: "agility" });
    await p.tap("perm", { s: "agility", i: 0 });
    await p.look("a permission");
    await p.send("perm-edit", { s: "might" });
    z = await p.z();
    p.same([z.perms.might, z.perms.agility, z.growth], [["I can dance along a rooftop"], ["I can duel"], 1], "a permission moves skill, for free");
    await p.write("agility", "I can fall and land well");
    p.same([(await p.z()).perms.agility.length, (await p.z()).growth], [2, 0], "a new one's a growth point");
    for (let i = 0; i < 3; i++) await p.write("agility", `I can test ${i}`);
    p.same((await p.z()).perms.agility.length, 5, "5 in a skill");
    if (await page.$('#app form[data-form="perm"][data-s="agility"]')) p.say("a 6th in a skill before a mountain's down");
    await p.look("a full skill");
    await p.tap("falls", { by: 1 });
    await p.write("agility", "I can jump a street");
    p.same([(await p.z()).perms.agility.length, (await p.z()).falls], [6, 1], "a 6th once a mountain's down");
    for (let i = 5; i > 1; i--) { await p.tap("perm", { s: "agility", i }); await p.tap("perm-off"); }
    await p.tap("flip", { k: "perms-edit" });
    // A power, later on, and what it does to a skill.
    await p.tab("power");
    await p.look("no power yet");
    // It's all there after closing the page.
    const kept = await p.saved();
    await page.reload();
    await page.waitForSelector(".sh-tabs");
    p.same(await p.saved(), kept, "a reload");
    // Print: one page, and what's on it.
    await page.evaluate(() => { window.print = () => { window.printed = true; }; });
    await p.tab("me");
    await p.look("you");
    await p.tap("print");
    await page.waitForFunction(() => window.printed);
    await page.emulateMedia({ media: "print" });
    const sheets = (await page.pdf({ format: "A4", preferCSSPageSize: true })).toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g).length;
    if (sheets !== 1) p.say(`prints on ${sheets} pages`);
    await page.emulateMedia({ media: "screen" });
    // A copy is its own character, and deleting asks first.
    await p.tap("copy-char");
    await page.waitForFunction(() => /\(copy\)/.test(document.querySelector(".sh-who h1")?.textContent));
    await p.tab("me");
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
    const all = ["swarm", "a-week-by-morning", "command-again", "swap", "old-life", "recall", "greater-call", "swift-binding", "true-name"];
    await make(p, "Ilse", "summoner", all.slice(0, 2));
    await p.tab("power");
    await p.look("two picks");
    const was = await p.z();
    p.same(pools(was), [5, 4, 5], "3 and a level in each, and 1 more where the abilities are");
    p.same([was.powers[0].under["a-week-by-morning"], was.powers[0].under.swarm], ["endure", "channel"], "each goes under a skill");
    await p.tab("can");
    p.same([await page.getAttribute('#app [data-act="skill"][data-s="endure"]', "aria-label"), await page.getAttribute('#app [data-act="skill"][data-s="channel"]', "aria-label")], ["Endure, level 1", "Channel, level 2"], "and that raises it");
    await p.tab("power");
    await p.tap("host");
    await p.look("calling a host");
    await p.dice([4, 4], [3, 4], [1, 4]);
    await p.tap("host-go");
    let z = await p.z();
    p.same([z.play.summons, z.play.pools.resolve], [8, 2], "3 Resolve is 3d4: 4, 3 and 1");
    await p.look("the host");
    await p.tap("close");
    await p.undo(1, was, "a host");
    await p.tap("host");
    await p.send("host-real", { n: 12 });
    await p.tap("close");
    p.same((await p.z()).play.summons, 12, "your own dice");
    // A week by morning takes 10 of them.
    const called = await p.z();
    await p.tap("ability-host", { a: "a-week-by-morning" });
    p.same((await p.z()).play.summons, 2, "10 summons for a week's work");
    await p.undo(1, called, "a week by morning");
    // Summons on the die: Channel's 2 and it's 3, so theirs is 10 and 3. 11's 2 short.
    await p.roll("channel", 3, 11);
    await p.look("a miss with summons");
    await p.tap("r-summon", { n: 2 });
    await p.has("It’s a tie, and you win those.");
    await p.tap("r-summon", { n: 3 });
    await p.has("You win by 3, and that’s 1 step.");
    p.same((await p.z()).play.summons, 7, "5 spent");
    await p.tap("r-done");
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
    p.same([z.play.summons, z.play.bound[0].out], [2, true], "challenge 1 costs 5 summons");
    await p.tap("bound-hits", { by: -1 });
    await p.look("the bound");
    await p.tap("picks", { p: "summoner" });
    for (const a of all.slice(2)) await p.tap("pick", { a });
    await p.look("the menu");
    await p.tap("close");
    await p.look("nine picks");
    p.same((await p.z()).play.pools.focus, 5, "Focus full for Recall");
    await p.tap("bound-store", { id: hound.id });
    z = await p.z();
    p.same([z.play.bound[0].stored, z.play.bound[0].hits, z.play.pools.focus], [true, 4, 4], "recalled with its hits");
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
    // 3, a permission and 3 abilities under Mind, a pick each 3, Still mind 2.
    p.same(pools(z), [4, 12, 4], "1 Focus a pick, and 2 for Still mind");
    await p.tab("power");
    await page.selectOption('[data-in="number"]', "7");
    await p.look("three picks");
    await p.tab("sheet"); await p.tap("scene");
    const start = pools(await p.z());
    await p.tap("aura"); await p.tap("aura-give");
    // Reason's 2 with Still mind under it, against 2, so it's die against die.
    await p.roll("reason", 2, 7, { foe: 8 });
    await p.has("Just a miss");
    z = await p.z();
    p.same(z.play.aura, 1, "your number's an Aura");
    await p.has("That’s your number");
    await p.tap("r-foresight");
    await p.has("You win by 5, and that’s 1 step.", "Foresight's 2 steps, after the die");
    p.same((await p.z()).play.pools.focus, 11, "for 1 Focus");
    if (await page.$('#app [data-act="r-foresight"]')) p.say("Foresight twice on a roll without Deeper sight");
    await p.look("a foreseen roll");
    await p.tap("r-spend", { k: "expose" }).catch(() => {});
    await p.tab("power");
    await p.tap("ability", { a: "glimpse" });
    await p.look("using Glimpse");
    await p.tap("ability-go", { w: "focus" });
    p.same((await p.z()).play.pools.focus, 10, "Glimpse is 1 Focus");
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
    await p.roll("reason", 3, 3);
    await p.has("Your GM gets 2 steps", "3 against 10");
    const rolled = await p.z();
    await p.tap("r-foresight");
    await p.has("Just a miss", "Foresight");
    await p.has("Deeper sight");
    await p.look("Deeper sight on a roll");
    await p.tap("r-foresight");
    await p.has("You win by 2.", "and 1 more step with Deeper sight");
    p.same((await p.z()).play.pools.focus, rolled.play.pools.focus - 2, "for 2 Focus");
    if (await page.$('#app [data-act="r-foresight"]')) p.say("a 3rd Focus on a roll");
    await p.undo(2, rolled, "Foresight and Deeper sight");
    await p.has("Your GM gets 2 steps", "the roll's back as it was");
    if (!(await page.innerText('#app [data-act="r-foresight"]')).includes("1 Focus")) p.say("undo should give Foresight back");
    // A reroll costs one of each, and 3 steps get a Focus back,
    // off something that isn't weaker than you.
    const was = pools(z);
    await p.roll("reason", 3, 2);
    await p.dice([19, 20]);
    await p.tap("r-again");
    p.same(pools(await p.z()), was.map((n) => n - 1), "1 from each pool");
    await p.has("You win by 9, and that’s 3 steps.", "the new die");
    await p.tap("r-spend", { k: "focus" });
    p.same((await p.z()).play.pools.focus, was[1], "3 steps for a Focus");
    await page.context().close();
  },

  async Berserker() {
    const p = await player("Berserker", { light: true });
    const { page } = p;
    const all = ["ground-slam", "war-cry", "iron-hide", "execute", "shrug-it-off", "charge", "carry-them-all", "tear-apart", "bodyguard"];
    await make(p, "Brakka", "berserker", all.slice(0, 5));
    // 3, a permission and 4 abilities under Body, a pick each 5, Iron hide 2.
    p.same(pools(await p.z()), [15, 4, 5], "1 Stamina a pick, and 2 for Iron hide");
    await p.roll("might", 3, 8, { foe: 12, before: async () => {
      await p.tap("r-push", { by: 1 });
      await p.tap("r-add", { k: "ground-slam", w: "stamina" });
      await p.look("a slam");
    } });
    let z = await p.z();
    p.same([z.play.pools.stamina, z.play.fury], [12, 3], "3 Stamina spent is 3 Fury");
    if (!z.play.rage) p.say("3 Fury should be a Rage");
    // Might's 3 with 2 abilities under it, and 1 pushed is 1 up on 3: 11
    // against 12. A Fury makes it 14.
    await p.has("Just a miss", "11 against 12");
    await p.tap("r-fury");
    await p.has("You win by 2.", "a Fury's a step");
    p.same((await p.z()).play.fury, 2, "and it's spent");
    await p.look("Fury on a roll");
    // Paying for a slam with the last of it ends the Rage, and that costs them.
    const was = await p.z();
    await p.roll("might", 3, 8, { foe: 12, before: async () => {
      await p.tap("r-add", { k: "ground-slam", w: "fury" });
    } });
    z = await p.z();
    p.same([z.play.fury, z.play.rage, z.play.after], [0, false, "lose"], "the last Fury on a slam ends the Rage");
    await p.undo(1, was, "that slam");
    await p.tap("r-add", { k: "ground-slam", w: "fury" }); // and off again
    // Fury goes on before the die as well, a step for each.
    await p.roll("might", 3, 8, { foe: 12, before: () => p.tap("r-rage", { by: 1 }) });
    await p.has("and +3 makes 11", "a Fury before the roll's a step");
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
    p.same([z.play.pools.stamina, z.play.fury], [9, 6], "Stamina still gives Fury");
    // Hits drain Fury first, and the last of it ends the Rage.
    await p.tab("sheet");
    await p.tap("hit");
    for (let i = 0; i < 6; i++) await p.tap("hit-n", { by: 1 });
    await p.look("a hit in a Rage");
    await p.tap("hit-go");
    z = await p.z();
    p.same([z.play.pools.stamina, z.play.fury, z.play.rage, z.play.after], [8, 0, false, "lose"], "7 off 6 Fury and 1 Stamina ends it");
    await p.has("You lose your next action");
    await p.tap("after-off");
    // Shrug it off pays what it would've done.
    await p.roll("endure", 3, 5, { foe: 5, mode: "defend" });
    await p.tap("hit");
    const n = Number(await page.innerText("#cc-dialog .sh-step output"));
    await p.look("Shrug it off");
    if (n <= 4) {
      await p.tap("hit-shrug", { w: "stamina" });
      z = await p.z();
      p.same([z.play.pools.stamina, z.play.fury], [8 - n, n], "Stamina for the hit, and Fury for the Stamina");
    }
    await p.tab("power");
    await p.tap("picks", { p: "berserker" });
    for (const a of all.slice(5)) await p.tap("pick", { a });
    await p.tap("close");
    await p.look("nine picks");
    await p.tap("aura-use", { k: "berserker" });
    z = await p.z();
    p.same([z.play.fury, z.play.rage, z.play.aura], [23, true, 0], "Last stand fills it");
    // Execute waits for a hit, and doubles what it does. Off the Powers tab,
    // an ability that goes on a roll opens one with it on.
    await p.tap("roll-with", { a: "ground-slam" });
    if (!(await page.$('#app [data-act="r-add"][data-k="ground-slam"][aria-pressed="true"]'))) p.say("a slam off the Powers tab isn't on the roll");
    await p.tap("r-ch", { n: 5 });
    await p.dice([16, 20], [10, 20]);
    await p.tap("r-go");
    await page.selectOption('#app [data-in="r-using"]', "sword");
    await p.tap("r-spend", { k: "w-sword-Cut" });
    await p.look("a hit to finish");
    await p.tap("r-execute", { w: "fury" });
    p.same((await page.innerText("#app .sh-dmg")).trim(), "4", "2 damage, doubled");
    if (await page.$('#app [data-act="r-execute"]')) p.say("Execute twice on a hit");
    await p.tap("r-done");
    await p.tab("power");
    await p.roll("might", 5, 8, { foe: 12 });
    await p.tap("r-fury");
    await p.has("and +6 makes 14", "2 steps a Fury at the 9th");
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
    p.same([pools(z), z.play.traits.map((t) => [t.t, t.skill, t.pts])], [[7, 4, 4], [["Claws", "might", 1]]], "claws for 2 Stamina, and 1 on it");
    await p.tab("can");
    p.same(await page.getAttribute('#app [data-act="skill"][data-s="might"]', "aria-label"), "Might, level 3", "a permission, an ability and the claws");
    await p.has("Claws", "and it's with what they can do");
    await p.tab("power");
    // Without the action it's double, off another kind's pool.
    await p.tap("grow", { a: "" });
    await p.tap("grow-kind", { k: "mind" });
    await p.type('[name="t"]', "Eyes in the back of my head");
    await p.tap("grow-how", { k: "double" });
    p.same(await page.inputValue('#cc-dialog [name="t"]'), "Eyes in the back of my head", "the words stay while you choose");
    await p.send("grow", { skill: "perceive" });
    z = await p.z();
    p.same(pools(z), [7, 1, 4], "4 Focus without an action");
    // Reabsorb, and a trait to soak a hit: 4 for a body trait with Thick hide.
    await p.tap("trait", { id: z.play.traits[1].id });
    await p.look("a trait");
    await p.tap("trait-back");
    z = await p.z();
    p.same([pools(z), z.play.traits.length], [[7, 4, 4], 1], "Reabsorb gives back what it cost and no more");
    await p.tab("sheet");
    await p.tap("hit");
    for (let i = 0; i < 4; i++) await p.tap("hit-n", { by: 1 });
    await p.tap("hit-soak");
    await p.look("soaking a hit");
    await p.tap("hit-go");
    z = await p.z();
    p.same([pools(z), z.play.traits.length], [[6, 4, 4], 0], "5, less 4 for the claws");
    // Sizes, one that lasts, and the copy.
    await p.tap("rest"); await p.tap("rest-q", { k: "stamina", i: 1 }); await p.tap("rest-go");
    await p.tab("power");
    await p.tap("grow", { a: "enlarge-and-shrink" });
    await p.tap("grow-size", { by: 1 });
    await p.look("getting bigger");
    await p.send("grow", { t: "Six metres tall" });
    z = await p.z();
    p.same(pools(z), [6, 4, 4], "2 sizes for 2 Stamina, and it isn't in the pool");
    await p.tap("trait", { id: z.play.traits[0].id });
    await p.tap("trait-last");
    await p.tap("close");
    await p.tap("aura-use", { k: "shifter" });
    z = await p.z();
    p.same(z.play.copy, { stamina: 3, focus: 2, resolve: 2 }, "the copy has half of each, rounded up");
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
    p.same([z.play.traits.length, pools(z)], [2, [8, 6, 6]], "Adapt's free");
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
      for (const t of ["story", "me", "can", "people", "gear", "power", "sheet"]) {
        await p.tab(t);
        await checkScreen(page, `${c.name} ${t}`, note, { axe: true });
        if (t === "people") for (const b of want.bonds) await p.has(b.who, `${c.name}'s bond`);
        if (t === "power") await p.has(has ? "Change your picks" : "You can go without one", `${c.name}'s power`);
      }
      const skill = R.SKILL_KEYS.reduce((a, b) => (R.levelIn(want, b) > R.levelIn(want, a) ? b : a));
      await p.roll(skill, R.levelIn(want, skill), 11);
      await p.has("You rolled 11 and they rolled 10", `${c.name} rolls ${skill}, level with it`);
      await p.tap("r-done");
      if (!has) {
        await p.tab("power");
        await p.tap("power-look", { p: "shifter" });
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
    for (const ch of chars) for (const t of ["sheet", "roll", "can", "people", "story", "build", "power", "bonds", "gear"]) {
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
    await p.tab("me");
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
