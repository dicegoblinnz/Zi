// Places and people on the World screen, drawn under the faction board.
//
// Every place and person is a page the GM writes. Any page's name written on
// another page links to it by itself (linker() in pages.js), and so does any
// faction's. Everything starts hidden: she shows the crew a page in a tap,
// then each part of it in its own tap, and a secret takes a second one.
// Telegraphs, hooks, a person's voice, the Elsewhere note and her own note are
// hers alone and never leave the Worker.
//
// Worlds made before the 24 December 2026 rules keep everything they had. A
// telegraph's old die stays in the data and isn't drawn or used, and a page
// that came out of the old book is a page like any other.
//
// world.js owns the screen, the changes and keeping it in step. This module
// draws the pages and handles their taps and forms, through the helpers
// world.js hands it.
import { PLISTS, PMAX, findPage, linker, mentionsOf } from "./pages.js";
import { findMap } from "./maps.js";
import { tag as kitTag } from "../kit/kit.js";
import { tip } from "./tip.js";

const SORT = (t) => String(t ?? "").replace(/^(The|A|An) /i, "").toLowerCase();
const flat = (t) => String(t ?? "").replace(/\*/g, "");
// The parts the crew's shown a tap at a time, and how each one's said.
const PART = { place: ["here", "ground", "stakes", "clock", "twist", "secret"], person: ["want", "threat", "secret"] };
const own = (name) => `${name}${/s$/.test(name) ? "’" : "’s"}`;
const partSay = (name, k) => ({ here: `who’s at ${name}`, ground: `${own(name)} ground`, stakes: `${own(name)} stakes`, clock: `${own(name)} scene clock`, twist: `${own(name)} complication`, secret: `${own(name)} secret`, want: `what ${name} wants`, threat: `${own(name)} Challenge and tags` })[k];
const MANY = new Set(["stakes", "threat"]);
// Which pool a telegraph's words point at. The last word in each is the Root
// that did its job in worlds written before the 24 December 2026 rules.
const AIMS = { stamina: /stamina|body/, focus: /focus|mind/, resolve: /resolve|soul/ };
const TAG_HEADS = [["comes", "Comes at you"], ["keeps", "Keeps it going"], ["drives", "Drives it"], ["weak", "Weak to"], ["power", "Powers"], ["", "Tags"]];
const TAG_KIND_NAMES = { comes: "How it comes at you", keeps: "What keeps it going", drives: "What drives it", weak: "A weakness", power: "A power", "": "Just a tag" };
// A mark for a place or a person with no Challenge to show.
const MARK = {
  place: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V9l8-5 8 5v11"/><path d="M9.5 20v-6h5v6"/><path d="M2.5 20h19"/></svg>',
  person: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c.8-4.2 3.8-6.5 7.5-6.5s6.7 2.3 7.5 6.5"/></svg>',
};

export function makePlaces(w) {
  const { d, esc, edit, docOf, isGm, camp, gmName, status, online, newId, bare, plural, keyOf } = w;
  let find = "";

  // What a place is on a whole world's drawn map, when it's one of the
  // map's districts or cities: what the world calls them (Abnu's a Land and a
  // City, Night City's a District). A part that's only called a part is a
  // place like any other.
  function areaWord(doc, p) {
    for (const m of doc.maps ?? []) {
      if (!m.draw) continue;
      const pin = m.pins.find((x) => x.area && x.to?.k === "p" && x.to.id === p.id);
      if (!pin) continue;
      const word = m.draw.areas?.[pin.area]?.[0] ?? pin.area;
      return word === "part" ? "" : word.charAt(0).toUpperCase() + word.slice(1);
    }
    return "";
  }

  // What's new for a player: a page they've just been shown, or a part of one.
  function news(id, was, now) {
    const said = [];
    const keys = [];
    const before = new Map((was.pages ?? []).map((p) => [p.id, p]));
    for (const p of now.pages ?? []) {
      const b = before.get(p.id);
      if (!b) {
        said.push(`${gmName(id)} showed you ${bare(p.name)}.`);
        keys.push(p.id);
        continue;
      }
      const parts = PART[p.kind].filter((k) => p.shown[k] && !b.shown[k]);
      if (parts.length) {
        said.push(parts.length === 1 ? `You’ve found out ${partSay(bare(p.name), parts[0])}.` : `You’ve found out more about ${bare(p.name)}.`);
        keys.push(p.id);
      }
    }
    return { said, keys };
  }

  // ------------------------------------------------------------ drawing

  const href = (id, e) => `/characters/?camp=${encodeURIComponent(id)}&world&${e.kind === "f" ? "f" : "p"}=${encodeURIComponent(e.id)}`;
  const linksIn = (id, doc) => linker(doc, (e) => href(id, e));
  const ui = () => w.ui();
  const sure = (key, yes, no) => (ui().sure === key ? yes : no);
  const ek = (p, k) => `${p.id}:${k}`;
  const chLabel = (ch) => `Challenge ${ch}`;
  const chOptions = (ch) => `<option value="0"${!ch ? " selected" : ""}>None</option>${Array.from({ length: PMAX.ch }, (_, i) => i + 1).map((n) => `<option value="${n}"${n === ch ? " selected" : ""}>${n}</option>`).join("")}`;
  const field = (name, label, value = "", max = PMAX.words, extra = "") => `<label class="cc-field">${label} <input name="${name}" maxlength="${max}" autocomplete="off" value="${esc(value)}"${extra}></label>`;
  const area = (name, label, value = "", max = PMAX.look, rows = 4) => `<label class="cc-field">${label} <textarea name="${name}" maxlength="${max}" rows="${rows}">${esc(value)}</textarea></label>`;
  const saveRow = (more = "") => `<div class="cc-row"><button type="submit" class="button primary">Save</button><button type="button" class="button" data-act="w" data-do="cancel">Cancel</button>${more}</div>`;
  const reword = (key, label) => `<button type="button" class="pt-reword" data-act="w" data-do="edit" data-k="${esc(key)}">${label}</button>`;
  const pageDie = (p) => (p.ch > 0 ? `<span class="wp-chn" aria-hidden="true"><small>Ch</small>${p.ch}</span>` : `<span class="wp-mark" aria-hidden="true">${MARK[p.kind]}</span>`);
  const badge = (p, k) => `<span class="wb-badge${p.shown.page && p.shown[k] ? " is-on" : ""}">${p.shown.page && p.shown[k] ? "Shown" : "Hidden"}</span>`;
  const hers = '<span class="wb-badge wp-hers">Only you</span>';
  const fold = (key, title, glance, body, badgeHtml = "", help = null) => w.part(key, title, glance, body, badgeHtml, help);

  // A page in a list: a glance and a tap to it.
  function token(id, p, gm) {
    const shown = gm ? `<span class="wb-k"><span class="wb-badge${p.shown.page ? " is-on" : ""}">${p.shown.page ? "Shown" : "Hidden"}</span></span>` : "";
    const glow = w.lit(id).includes(p.id) ? " is-new" : "";
    const label = p.ch > 0 ? chLabel(p.ch) : p.kind === "place" ? "A place" : "A person";
    return `<li class="wp-tok${glow}" data-find="${esc(`${p.name} ${p.aka.join(" ")} ${flat(p.line)}`.toLowerCase())}"><a class="card wb-tok-a wp-tok-a" href="${esc(href(id, { kind: "p", id: p.id }))}" data-act="w" data-do="nav">
      <span class="wp-tok-die" role="img" aria-label="${label}">${pageDie(p)}</span>
      <span class="wp-tok-in">${shown}<b class="wp-tok-n">${esc(p.name)}</b>${p.line ? `<span class="wp-tok-w">${esc(flat(p.line))}</span>` : ""}</span></a></li>`;
  }

  // Places and people, under the board on the World screen and the World tab.
  function sections(id) {
    const gm = isGm(id);
    const doc = docOf(id);
    const out = [];
    const many = doc.pages.length > 8;
    if (many) out.push(`<div class="wp-find" data-wb="${esc(id)}"><label class="cc-field">Find a place or person <input type="search" data-wfind enterkeyhint="search" autocomplete="off" value="${esc(find)}"></label></div>`);
    for (const kind of ["place", "person"]) {
      const pages = doc.pages.filter((p) => p.kind === kind).sort((a, b) => SORT(a.name).localeCompare(SORT(b.name)));
      if (!gm && !pages.length) continue;
      const title = kind === "place" ? "Places" : "People";
      const shownN = pages.filter((p) => p.shown.page).length;
      const list = pages.length ? `<ul class="wp-toks">${pages.map((p) => token(id, p, gm)).join("")}</ul>` : "";
      const lead = !gm ? ""
        : pages.length ? `<p class="cc-small wb-sum">${plural(pages.length, kind === "place" ? "place" : "person", kind === "place" ? "places" : "people")}, ${shownN ? `${shownN} shown to the crew` : "none shown to the crew yet"}.</p>`
        : `<p class="cc-small">${kind === "place" ? "No places yet." : "Nobody yet."} ${tip(`wp-none-${kind}`, `Write your own. Nothing shows on your players’ phones till you show it to them.`, kind === "place" ? "Putting places in" : "Putting people in")}</p>`;
      const adds = gm ? `<div class="cc-folds wb-adds">${kind === "place" ? newPlace() : newPerson()}</div>` : "";
      out.push(`<section class="cc-sec wp-sec" data-wb="${esc(id)}" aria-labelledby="wp-h-${kind}"><h2 id="wp-h-${kind}">${title}</h2>${lead}${list}${adds}</section>`);
    }
    if (find && many) requestAnimationFrame(() => filter(find));
    return out.join("");
  }

  function newPlace() {
    return w.fold("pnew-place", "A new place", "Write one of your own", `<form class="cc-form pt-form wp-new" data-form="w-pg-new" data-kind="place">
      <label class="cc-field">Its name <input name="name" maxlength="${PMAX.name}" autocomplete="off" required></label>
      ${field("line", "What it is", "", PMAX.line, ' placeholder="like A bathhouse where the city’s deals get made"')}
      <label class="cc-field">Its Challenge, if it needs one <select name="ch">${chOptions(0)}</select></label>
      ${area("look", "What it’s like inside", "", PMAX.look, 3)}
      ${field("twist", "Its complication")}
      <div class="cc-row"><button type="submit" class="button primary">Put it in your world</button></div></form>`);
  }

  function newPerson() {
    return w.fold("pnew-person", "Someone new", "Write someone of your own", `<form class="cc-form pt-form wp-new" data-form="w-pg-new" data-kind="person">
      <label class="cc-field">Their name <input name="name" maxlength="${PMAX.name}" autocomplete="off" required></label>
      ${field("line", "Who they are", "", PMAX.line, ' placeholder="like the moneylender"')}
      ${area("look", "What you notice first", "", PMAX.look, 2)}
      ${field("want", "What they want")}
      ${field("secret", "What they’re hiding, their secret", "", PMAX.secret)}
      <label class="cc-field">Their Challenge, if they might be a foe <select name="ch">${chOptions(0)}</select></label>
      <div class="cc-row"><button type="submit" class="button primary">Put them in your world</button></div></form>`);
  }

  // ------------------------------------------------------------ one page

  // Back to wherever she came from on the World screen, or the World tab.
  function backOf(id, home = "The world") {
    const from = String(history.state?.from ?? "");
    if (/^\/characters\/\?c=[^&]+&t=world$/.test(from)) return [from, "The world"];
    const m = from.match(/^\/characters\/\?camp=([^&]+)&world&(p|f|m)=([^&]+)(?:&pin=[^&]+)?$/);
    if (m && decodeURIComponent(m[1]) === id) {
      const doc = docOf(id);
      const key = decodeURIComponent(m[3]);
      const name = m[2] === "p" ? findPage(doc, key)?.name : m[2] === "m" ? findMap(doc, key)?.name : doc.factions.find((f) => f.id === key)?.name;
      if (name) return [from, name];
    }
    return [`/characters/?camp=${encodeURIComponent(id)}&world`, home];
  }

  // Show it to the crew, or hide it again: the top of each part, hers.
  function shower(p, k) {
    if (!p.shown.page) return `<p class="cc-small wb-show">Show the crew ${esc(p.name)} first, then this.</p>`;
    const on = p.shown[k];
    const label = on ? "Hide it from the crew" : k === "secret" ? sure(`psecret-${p.id}`, "Tap again to show the secret", "Show the crew the secret") : "Show the crew";
    return `<div class="wb-show${on ? " is-on" : ""}"><p class="cc-small">${on ? "The crew’s been shown this." : "Only you see this."}</p><button type="button" class="button sm${on ? "" : k === "secret" ? " danger" : " primary"}" data-act="w" data-do="pshow" data-id="${esc(p.id)}" data-p="${k}" aria-pressed="${on}">${label}</button></div>`;
  }

  // A line on one of a page's lists, with Change for hers.
  function lineView(id, p, l, x, gm, L) {
    const key = ek(p, `${l}:${x.id}`);
    if (gm && ui().editing === key) return `<li class="pt-line wb-editing">${lineForm(p, l, x)}</li>`;
    let body = `<p class="wp-text">${L.rich(x.text, p.id)}</p>`;
    let more = "";
    if (l === "teles") {
      body = `<div class="wp-tele"><div class="pt-line-in"><p class="wp-text"><em>${L.rich(x.text, p.id)}</em></p>${x.at ? `<p class="pt-does">At ${esc(x.at)}</p>` : ""}</div></div>`;
      if (gm && d.tele) more = `<button type="button" class="button sm" data-act="w" data-do="ptele" data-id="${esc(p.id)}" data-lid="${esc(x.id)}">Telegraph it</button>`;
    }
    if (!gm) return `<li class="pt-line"><div class="pt-line-in">${body}</div></li>`;
    return `<li class="pt-line"><div class="pt-line-in">${body}</div><div class="cc-row wb-line-row">${more}<button type="button" class="button sm" data-act="w" data-do="edit" data-k="${esc(key)}" aria-label="Change ${esc(flat(x.text).slice(0, 40))}">Change</button></div></li>`;
  }
  const kindSelect = (v = "") => `<label class="cc-field">What kind of tag <select name="kind">${Object.entries(TAG_KIND_NAMES).map(([k, n]) => `<option value="${k}"${k === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>`;
  const AT = ' placeholder="like Stamina, or whoever’s closest"';
  function lineForm(p, l, x) {
    const del = `<button type="button" class="button danger" data-act="w" data-do="pdrop" data-id="${esc(p.id)}" data-l="${l}" data-lid="${esc(x.id)}">${sure(`pdrop-${x.id}`, "Tap again to take it off", "Take it off")}</button>`;
    const extra = l === "tags" ? kindSelect(x.kind) : l === "teles" ? field("at", "What it’s aimed at", x.at, PMAX.name, AT) : "";
    return `<form class="cc-form pt-form" data-form="w-pg-line" data-id="${esc(p.id)}" data-l="${l}" data-lid="${esc(x.id)}">
      <label class="cc-field">Its words <input name="text" maxlength="${l === "tags" ? PMAX.name : PMAX.item}" autocomplete="off" required value="${esc(x.text)}"></label>${extra}${saveRow(del)}</form>`;
  }
  function addForm(p, l, label) {
    const extra = l === "tags" ? kindSelect() : l === "teles" ? field("at", "What it’s aimed at", "", PMAX.name, AT) : "";
    return `<form class="cc-form pt-form pt-add" data-form="w-pg-add" data-id="${esc(p.id)}" data-l="${l}">
      <label class="cc-field">${label} <input name="text" maxlength="${l === "tags" ? PMAX.name : PMAX.item}" autocomplete="off"></label>${extra}
      <div class="cc-row"><button type="submit" class="button">Add it</button></div></form>`;
  }
  const lines = (id, p, l, gm, L) => (p[l].length ? `<ul class="pt-lines">${p[l].map((x) => lineView(id, p, l, x, gm, L)).join("")}</ul>` : "");
  const few = (items, n) => (items.length > n ? `${items.slice(0, n).join(" · ")} <small>and ${items.length - n} more</small>` : items.join(" · "));
  const namesIn = (list) => list.map((x) => esc(flat(x.text.match(/^\*([^*]+)\*/)?.[1] ?? x.text.split(/[,(:]/)[0]).trim()));

  // One word part: what she wrote, with Change (hers), or the form.
  function wordPart(p, f, label, gm, L, { max = PMAX.words, longer = false, place = "" } = {}) {
    const key = ek(p, f);
    if (gm && ui().editing === key) return `<form class="cc-form pt-form wb-editing" data-form="w-pg-set" data-id="${esc(p.id)}" data-f="${f}">${longer ? area("v", label, p[f], max, 4) : field("v", label, p[f], max, place ? ` placeholder="${esc(place)}"` : "")}${saveRow()}</form>`;
    const body = p[f] ? (longer ? `<div class="wp-words">${L.block(p[f], p.id)}</div>` : `<p class="wp-words">${L.rich(p[f], p.id)}</p>`) : '<p class="cc-small">Nothing yet.</p>';
    return `${body}${gm ? reword(key, p[f] ? "Change it" : "Write it") : ""}`;
  }

  // A person as a foe: their Challenge, their tags in groups, and anything
  // else they do.
  function threatBody(id, p, gm, L) {
    const key = ek(p, "ch");
    const chForm = gm && ui().editing === key ? `<form class="cc-form pt-form wb-editing" data-form="w-pg-ch" data-id="${esc(p.id)}"><label class="cc-field">Their Challenge <select name="ch">${chOptions(p.ch)}</select></label>${saveRow()}</form>` : "";
    const head = chForm || `<div class="wp-ch">${p.ch > 0 ? `<p><b>${chLabel(p.ch)}</b> ${tip(`wp-ch-${p.id}`, "How hard they are to beat. A player compares their skill with it. You both roll a d20, and whoever’s higher adds 3 for each level they’re ahead.", "Their Challenge")}</p>` : '<p class="cc-small">No Challenge yet.</p>'}${gm ? reword(key, p.ch ? "Change it" : "Give them one") : ""}</div>`;
    const groups = TAG_HEADS.map(([k, label]) => {
      const tags = p.tags.filter((t) => t.kind === k);
      if (!tags.length) return "";
      const editing = gm ? tags.find((t) => ui().editing === ek(p, `tags:${t.id}`)) : null;
      const chips = tags.map((t) => {
        const name = `${t.text}${t.x > 1 ? ` ×${t.x}` : ""}`;
        return gm ? `<button type="button" class="wp-tagbtn" data-act="w" data-do="edit" data-k="${esc(ek(p, `tags:${t.id}`))}" aria-pressed="${t === editing}" aria-label="Change ${esc(name)}">${kitTag(name)}</button>` : kitTag(name);
      }).join("");
      return `<div class="wp-tags"><h3>${label}</h3><div class="wp-tag-row">${chips}</div>${editing ? `<div class="wb-editing">${lineForm(p, "tags", editing)}</div>` : ""}</div>`;
    }).join("");
    const rules = p.rules || gm ? `<h3 class="wp-sub">What else they do</h3>${wordPart(p, "rules", "What else they do", gm, L, { max: PMAX.rules, longer: true })}` : "";
    const add = gm ? addForm(p, "tags", "A new tag") : "";
    return `${head}${groups || (gm ? "" : '<p class="cc-small">No tags.</p>')}${rules}${add}`;
  }

  function secretBody(p, gm, L) {
    const key = ek(p, "secret");
    if (gm && ui().editing === key) {
      return `<form class="cc-form pt-form wb-editing" data-form="w-pg-secret" data-id="${esc(p.id)}">${field("secret", "The secret", p.secret, PMAX.secret)}${area("more", "The rest of it", p.more, PMAX.more, 4)}
        <label class="pt-check"><input type="checkbox" name="weak"${p.weak ? " checked" : ""}> It’s a weak point</label>${saveRow()}</form>`;
    }
    const body = p.secret ? `<div class="wb-secret wp-secret"><p><em>${esc(p.secret)}</em>${p.weak ? " (weak point)" : ""}.</p>${L.block(p.more, p.id)}</div>` : '<p class="cc-small">No secret written yet.</p>';
    return `${body}${gm ? reword(key, p.secret ? "Change the secret" : "Write one") : ""}`;
  }

  function pageView(id, pid) {
    const gm = isGm(id);
    const doc = docOf(id);
    const p = findPage(doc, pid);
    const [back, backLabel] = backOf(id);
    const top = w.topbar(back, backLabel);
    if (!p) {
      return `${top}<header class="cc-camp-head"><p class="kicker">The world</p><h1>Not in the world</h1></header>
        <div class="cc-note is-warn"><p>${camp(id).at || !online() ? "That page isn’t in the world any more, or the crew hasn’t been shown it." : "Opening the world…"}</p></div>`;
    }
    const L = linksIn(id, doc);
    const place = p.kind === "place";
    const say = status(id);
    const chShown = gm || place || p.shown.threat;

    // Its words: name, other names, what it is or who they are, its
    // Challenge (a place's) and what it's like or what you notice first.
    const wordsKey = ek(p, "words");
    const words = gm && ui().editing === wordsKey
      ? `<form class="cc-form pt-form wb-editing" data-form="w-pg-words" data-id="${esc(p.id)}">
        <label class="cc-field">${place ? "Its name" : "Their name"} <input name="name" maxlength="${PMAX.name}" autocomplete="off" required value="${esc(p.name)}"></label>
        ${field("aka", "Other names, if the crew might call them something else", p.aka.join(", "), PMAX.name * PMAX.aka, ' placeholder="like Orla, with commas between"')}
        ${field("line", place ? "What it is" : "Who they are", p.line, PMAX.line)}
        ${place ? `<label class="cc-field">Its Challenge <select name="ch">${chOptions(p.ch)}</select></label>` : ""}
        ${area("look", place ? "What it’s like inside" : "What you notice first", p.look, PMAX.look, 4)}${saveRow()}</form>`
      : `${p.look ? `<div class="wp-look">${L.block(p.look, p.id)}</div>` : gm ? `<p class="cc-small">${place ? "Nothing yet about what it’s like inside." : "Nothing yet about what you notice first."}</p>` : ""}
        ${p.aka.length ? `<p class="cc-small wp-aka">Also called ${p.aka.map((a) => esc(a)).join(", ")}</p>` : ""}
        ${gm ? reword(wordsKey, place ? "Change its name and what it says" : "Change their name and what it says") : ""}`;
    const card = gm || p.look || p.aka.length || (p.ch > 0 && chShown);
    const head = `<header class="cc-camp-head wb-head"><p class="kicker is-gm">${place ? esc(areaWord(doc, p) || "Place") : "Person"}</p><h1>${esc(p.name)}</h1>${p.line ? `<p class="wp-line">${L.rich(p.line, p.id)}${place && !/[.?!”]$/.test(p.line) ? "." : ""}</p>` : ""}</header>
      ${card ? `<div class="wb-card card wp-card" data-glow="${w.lit(id).includes(p.id) ? "1" : ""}">
        ${p.ch > 0 && chShown ? `<div class="wb-card-top"><div class="wb-card-p"><p class="wb-k">Challenge</p><p class="wb-card-v">${p.ch}</p></div></div>` : ""}
        ${words}</div>` : ""}`;
    const showCard = gm ? `<div class="wb-show wb-show-card${p.shown.page ? " is-on" : ""}"><p>${p.shown.page ? `The crew can see ${place ? "it" : "them"}. ${tip(`wp-sees-${p.id}`, place ? "Its name, what it is, its Challenge and what it’s like inside, and whatever else you’ve shown them." : "Who they are and what you notice first, and whatever else you’ve shown them.", "What the crew can see")}` : `The crew can’t see ${place ? "it" : "them"} yet. ${tip(`wp-sees-${p.id}`, `Show ${place ? "it" : "them"} when the crew finds out ${place ? "it’s there" : "who they are"}. Each part below takes its own tap after that.`, "Showing the crew")}`}</p>
      <button type="button" class="button${p.shown.page ? "" : " primary"}" data-act="w" data-do="pshow" data-id="${esc(p.id)}" data-p="page" aria-pressed="${p.shown.page}">${p.shown.page ? `Hide ${place ? "it" : "them"} from the crew` : `Show the crew ${esc(p.name)}`}</button></div>` : "";

    const onTable = gm && place && d.scene ? `<div class="wb-show wp-table"><button type="button" class="button" data-act="w" data-do="pscene" data-id="${esc(p.id)}">${d.sceneOf?.(id) === p.name ? "The crew’s here now" : "The crew’s here"}</button>${tip(`wp-table-${p.id}`, "Puts this place’s name at the top of the live round, on every player’s phone.", "Saying where the crew is")}</div>` : "";
    const parts = [];
    const show = (k) => (gm ? shower(p, k) : "");
    if (place) {
      if (gm || p.shown.here) parts.push(fold(`here-${p.id}`, "Who’s here", p.here.length ? few(namesIn(p.here), 3) : "Nobody yet", `${show("here")}${lines(id, p, "here", gm, L)}${gm ? addForm(p, "here", "Someone new here") : ""}`, gm ? badge(p, "here") : "", ["About Who’s here", "Everyone here, and what matters most about them."]));
      if (gm || p.shown.ground) parts.push(fold(`ground-${p.id}`, "The ground", p.ground.length ? few(namesIn(p.ground), 3) : "Nothing yet", `${show("ground")}${lines(id, p, "ground", gm, L)}${gm ? addForm(p, "ground", "Something else here") : ""}`, gm ? badge(p, "ground") : "", ["About the ground", "What’s around to use, hide behind or fall off."]));
      if (gm || p.shown.stakes) parts.push(fold(`stakes-${p.id}`, "Stakes", p.stakes.length ? few(namesIn(p.stakes), 2) : "None yet", `${show("stakes")}${lines(id, p, "stakes", gm, L)}${gm ? addForm(p, "stakes", "A new stake") : ""}`, gm ? badge(p, "stakes") : "", ["About stakes", "What there is to win or lose here, and what’s in the way."]));
      if (gm || p.shown.clock) {
        const key = ek(p, "clock");
        const body = gm && ui().editing === key
          ? `<form class="cc-form pt-form wb-editing" data-form="w-pg-clock" data-id="${esc(p.id)}"><label class="cc-field">How long it’s got <select name="clockD"><option value="0"${!p.clockD ? " selected" : ""}>Not running</option>${[12, 10, 8, 6, 4, 2].map((x) => `<option value="${x}"${x === p.clockD ? " selected" : ""}>${x / 2} of 6 left</option>`).join("")}</select></label>${field("clock", "What happens when it runs out", p.clock, PMAX.words)}${saveRow()}</form>`
          : `${p.clockD || p.clock ? `<div class="wp-clock"><p>${p.clockD ? `<b>${p.clockD / 2} of 6 left.</b> ` : ""}${L.rich(p.clock, p.id)}</p></div>` : '<p class="cc-small">No scene clock yet.</p>'}${gm ? reword(key, p.clockD ? "Change it" : "Give it one") : ""}`;
        parts.push(fold(`clock-${p.id}`, "Scene clock", p.clockD ? `${p.clockD / 2} of 6 left${p.clock ? `: ${esc(flat(p.clock).slice(0, 60))}${p.clock.length > 60 ? "…" : ""}` : ""}` : "None", `${show("clock")}${body}`, gm ? badge(p, "clock") : "", ["About the scene clock", "A countdown on the whole scene. Take one off whenever it gets closer, and when there’s none left, it happens."]));
      }
      if ((gm && (p.twist || !p.book)) || p.shown.twist) parts.push(fold(`twist-${p.id}`, "The complication", p.twist ? esc(flat(p.twist)) : "None", `${show("twist")}${wordPart(p, "twist", "Its complication", gm, L, { place: "like It’s watched" })}`, gm ? badge(p, "twist") : ""));
    } else {
      if (gm || p.shown.want) parts.push(fold(`want-${p.id}`, "What they want", p.want ? esc(flat(p.want)) : "Not written yet", `${show("want")}${wordPart(p, "want", "What they want", gm, L, { place: "like To be free of a debt" })}`, gm ? badge(p, "want") : ""));
      if (gm || p.shown.threat) {
        const glance = p.ch || p.tags.length ? `${p.ch ? `Challenge ${p.ch}` : ""}${p.ch && p.tags.length ? " · " : ""}${few(p.tags.map((t) => esc(`${t.text}${t.x > 1 ? ` ×${t.x}` : ""}`)), 3)}` : "Not a foe yet";
        parts.push(fold(`threat-${p.id}`, "As a foe", glance, `${show("threat")}${threatBody(id, p, gm, L)}`, gm ? badge(p, "threat") : ""));
      }
    }
    if (gm || p.shown.secret) parts.push(fold(`secret-${p.id}`, "The secret", p.secret ? `<em>${esc(p.secret)}</em>` : "Not written yet", `${show("secret")}${secretBody(p, gm, L)}`, gm ? badge(p, "secret") : ""));
    if (gm) {
      parts.push(fold(`teles-${p.id}`, "Telegraphs", p.teles.length ? plural(p.teles.length, "ready to go", "ready to go") : "None yet", `${lines(id, p, "teles", gm, L)}${addForm(p, "teles", "A new telegraph")}`, hers, ["About these telegraphs", `What ${place ? "this place" : "they"} might do in a round, ready to go. Tap Telegraph it and pick who it’s at, and it lands on their phone.`]));
      if (!place) parts.push(fold(`voice-${p.id}`, "Voice", p.voice ? esc(flat(p.voice).slice(0, 70)) : "Not written yet", wordPart(p, "voice", "Their voice", gm, L), hers, ["About the voice", "A line for you to say as them."]));
      parts.push(fold(`hooks-${p.id}`, "Hooks", p.hooks.length ? few(p.hooks.map((x) => esc(flat(x.text))), 1) : "None yet", `${lines(id, p, "hooks", gm, L)}${addForm(p, "hooks", "A new hook")}`, hers, ["About hooks", place ? "Ways to get the crew here." : "Ways to get the crew mixed up with them."]));
      if (place && p.elsewhere) parts.push(fold(`elsewhere-${p.id}`, "Elsewhere", p.elsewhere ? esc(flat(p.elsewhere).slice(0, 70)) + (p.elsewhere.length > 70 ? "…" : "") : "Nothing", wordPart(p, "elsewhere", "Elsewhere", gm, L, { max: PMAX.elsewhere }), hers, ["About Elsewhere", "How it looks in another kind of game."]));
      parts.push(fold(`note-${p.id}`, "Your note", p.note ? esc(p.note.slice(0, 80)) + (p.note.length > 80 ? "…" : "") : "Only you see it", wordPart(p, "note", "Your note", gm, L, { max: PMAX.note, longer: true }), hers, ["About your note", "Anything you want to remember. It never goes to the crew."]));
    }

    // Where else it comes up: every faction and page that names it.
    const ment = mentionsOf(doc, p);
    const elsewhere = ment.length ? `<section class="cc-sec wp-ment" aria-labelledby="wp-ment-h"><h2 id="wp-ment-h">Where else ${place ? "it comes" : "they come"} up</h2><ul class="wp-ment-list">${ment.map((m) => `<li><a class="pt-reword" href="${esc(href(id, m))}" data-act="w" data-do="nav">${esc(m.name)}</a> <small>${m.kind === "f" ? "Faction" : m.page.kind === "place" ? "Place" : "Person"}</small></li>`).join("")}</ul></section>` : "";

    const hiddenParts = !gm && PART[p.kind].some((k) => !p.shown[k]);
    const end = gm ? `<section class="cc-sec" aria-labelledby="wp-off"><h2 id="wp-off" class="sr-only">Taking it off</h2>
      <div class="cc-row"><button type="button" class="button danger" data-act="w" data-do="pgone" data-id="${esc(p.id)}">${sure(`pgone-${p.id}`, "Tap again to take it out of the world", "Take it out of the world")}</button></div></section>`
      : hiddenParts ? `<p class="cc-small wb-more">There’s more to ${esc(p.name)} you haven’t found out yet.</p>` : "";
    if (!gm) w.unlit(id);
    return `${top}<div class="wb wp" data-wb="${esc(id)}">${head}${say ? `<p class="cc-small pt-status">${say}</p>` : ""}${showCard}${onTable}<div class="cc-folds wb-parts">${parts.join("")}</div>${elsewhere}${w.onMaps?.(id, { k: "p", id: p.id }) ?? ""}${end}</div>`;
  }

  // On a faction's page, her way to make its Face a person of their own: a new
  // page with the name from the Face.
  function faceOf(id, f, doc) {
    if (!f.face) return "";
    const L = linksIn(id, doc);
    if (/class="wl"[^>]*&amp;p=/.test(L.rich(f.face, f.id))) return "";
    const name = f.face.replace(/[.!?]+$/, "").split(/,\s|\s+who\s|\s+-\s/)[0].trim();
    if (!name) return "";
    const doing = `Make a page for ${esc(name.charAt(0).toUpperCase() + name.slice(1))}`;
    return `<button type="button" class="pt-reword wp-face" data-act="w" data-do="pface" data-f="${esc(f.id)}">${doing}</button>`;
  }

  // The Face and other words on a faction's card, with their links.
  const richFor = (id, doc) => {
    const L = linksIn(id, doc);
    return (text, self) => L.rich(text, self);
  };

  // Where else a faction comes up.
  function factionMentions(id, f, doc) {
    const ment = mentionsOf(doc, f);
    return ment.length ? `<section class="cc-sec wp-ment" aria-labelledby="wp-ment-h"><h2 id="wp-ment-h">Where else it comes up</h2><ul class="wp-ment-list">${ment.map((m) => `<li><a class="pt-reword" href="${esc(href(id, m))}" data-act="w" data-do="nav">${esc(m.name)}</a> <small>${m.kind === "f" ? "Faction" : m.page.kind === "place" ? "Place" : "Person"}</small></li>`).join("")}</ul></section>` : "";
  }

  // Finding a page as you type, without drawing the screen again.
  function filter(q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    for (const li of document.querySelectorAll("#app .wp-tok")) li.hidden = words.length > 0 && !words.every((x) => li.dataset.find.includes(x));
  }
  document.addEventListener("input", (e) => {
    if (!e.target.matches?.("[data-wfind]")) return;
    find = e.target.value.slice(0, 60);
    filter(find);
  });

  // ------------------------------------------------------------ taps

  const goTo = (id, pid) => d.go(`/characters/?camp=${encodeURIComponent(id)}&world&p=${encodeURIComponent(pid)}`);
  const ACT = {
    pshow(el, id) {
      const p = findPage(docOf(id), el.dataset.id);
      if (!p) return;
      const k = el.dataset.p;
      const v = !p.shown[k];
      if (v && k === "secret" && ui().sure !== `psecret-${p.id}`) {
        w.setSure(`psecret-${p.id}`);
        return d.render();
      }
      const name = bare(p.name);
      const part = k === "page" ? "" : partSay(name, k);
      const say = k === "page" ? (v ? (p.kind === "place" ? `The crew can see ${name} now: its name, what it is, its Challenge and what it’s like inside.` : `The crew can see ${name} now: who they are and what you notice first.`) : `${name}’s hidden from the crew again.`)
        : v ? `The crew can see ${part} now.` : `${part.charAt(0).toUpperCase()}${part.slice(1)} ${MANY.has(k) ? "are" : "is"} hidden from the crew again.`;
      edit(id, [{ o: "p-show", id: p.id, p: k, v }], say);
    },
    pdrop(el, id) {
      const p = findPage(docOf(id), el.dataset.id);
      const x = p?.[el.dataset.l]?.find((y) => y.id === el.dataset.lid);
      if (!x) return;
      if (ui().sure !== `pdrop-${x.id}`) {
        w.setSure(`pdrop-${x.id}`);
        return d.render();
      }
      w.setEditing("");
      edit(id, [{ o: "p-drop", id: p.id, l: el.dataset.l, lid: x.id }], `${bare(flat(x.text).slice(0, 60))}’s off ${bare(p.name)}.`);
    },
    pgone(el, id) {
      const p = findPage(docOf(id), el.dataset.id);
      if (!p) return;
      if (ui().sure !== `pgone-${p.id}`) {
        w.setSure(`pgone-${p.id}`);
        return d.render();
      }
      w.setEditing("");
      if (edit(id, [{ o: "p-gone", id: p.id }], `${bare(p.name)}’s out of the world.`)) d.go(`/characters/?camp=${encodeURIComponent(id)}&world`, { replace: true });
    },
    pface(el, id) {
      const doc = docOf(id);
      const f = doc.factions.find((x) => x.id === el.dataset.f);
      if (!f?.face) return;
      const raw = f.face.replace(/[.!?]+$/, "");
      const name0 = raw.split(/,\s|\s+who\s|\s+-\s/)[0].trim();
      const name = name0.charAt(0).toUpperCase() + name0.slice(1);
      const rest = raw.slice(name0.length).replace(/^,\s*/, "").trim();
      const p = { id: newId(), kind: "person", name, line: rest, shown: {} };
      if (edit(id, [{ o: "p-new", p }], `${bare(name)} has a page now, and ${bare(f.name)}’s Face links to it.`)) goTo(id, p.id);
    },
    // Where the crew is, at the top of everyone's live round.
    pscene(el, id) {
      const p = findPage(docOf(id), el.dataset.id);
      if (!p || !d.scene) return;
      d.scene(id, p.name);
      d.toast(`${bare(p.name)}’s where the crew is now.`, false);
      d.render();
    },
    // One of her telegraphs, onto the round, through the live round's own
    // card: she picks who it's aimed at and sends it.
    ptele(el, id) {
      const doc = docOf(id);
      const p = findPage(doc, el.dataset.id);
      const t = p?.teles.find((x) => x.id === el.dataset.lid);
      if (!t || !d.tele) return;
      const at = t.at.toLowerCase();
      const pool = Object.keys(AIMS).find((k) => AIMS[k].test(at)) ?? "stamina";
      // A place's telegraph that starts with someone in it is theirs:
      // "Orla raps her cane" is Orla Strand's.
      let who = p;
      const lead = flat(t.text).match(/^([A-Z][\p{L}’'-]{2,})/u)?.[1];
      if (p.kind === "place" && lead) {
        const here = p.here.map((x) => flat(x.text)).join(" ");
        who = doc.pages.find((q) => q.kind === "person" && q.name.split(/\s+/).includes(lead) && here.includes(q.name)) ?? p;
      }
      d.tele(id, { who: who.name.slice(0, 60), what: flat(t.text).slice(0, 140), c: who.ch || p.ch || 3, pool });
    },
  };

  // ------------------------------------------------------------ forms

  function submit(kind, form, f, id) {
    const doc = docOf(id);
    const text = (name, max = PMAX.words) => String(f.get(name) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
    const long = (name, max) => String(f.get(name) ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);
    w.setEditing("");
    if (kind === "w-pg-new") {
      const pk = form.dataset.kind === "person" ? "person" : "place";
      const name = text("name", PMAX.name);
      if (!name) return d.toast(pk === "place" ? "Give it a name first." : "Give them a name first.", false);
      if (doc.pages.length >= PMAX.pages) return d.toast(`That’s ${PMAX.pages} pages, which is as many as a world holds.`, false);
      const p = { id: newId(), kind: pk, name, line: text("line", PMAX.line), look: long("look", PMAX.look), shown: {} };
      p.ch = Number(f.get("ch")) || 0;
      if (pk === "place") p.twist = text("twist");
      else {
        Object.assign(p, { want: text("want"), secret: text("secret", PMAX.secret).replace(/[.!?]+$/, "") });
      }
      if (edit(id, [{ o: "p-new", p }], `${bare(name)}’s in your world. Nothing’s shown to the crew yet.`)) goTo(id, p.id);
      return;
    }
    const p = findPage(doc, form.dataset.id);
    if (!p) return d.render();
    const changed = (ops, say) => {
      const real = ops.filter((op) => JSON.stringify(op.v) !== JSON.stringify(op.f === "aka" ? p.aka : p[op.f]));
      if (!real.length || !edit(id, real, say)) d.render();
    };
    if (kind === "w-pg-words") {
      const name = text("name", PMAX.name);
      if (!name) return d.toast(p.kind === "place" ? "It needs a name." : "They need a name.", false);
      const ops = [{ o: "p-set", id: p.id, f: "name", v: name }, { o: "p-set", id: p.id, f: "aka", v: text("aka", PMAX.name * PMAX.aka).split(",").map((x) => x.trim()).filter(Boolean) }, { o: "p-set", id: p.id, f: "line", v: text("line", PMAX.line) }, { o: "p-set", id: p.id, f: "look", v: long("look", PMAX.look) }];
      if (p.kind === "place") ops.push({ o: "p-set", id: p.id, f: "ch", v: Number(f.get("ch")) || 0 });
      return changed(ops, `${bare(name)}’s changed.`);
    }
    if (kind === "w-pg-set") {
      const k = form.dataset.f;
      if (!["want", "twist", "voice", "elsewhere", "rules", "note"].includes(k)) return d.render();
      const v = ["rules", "note"].includes(k) ? long("v", k === "note" ? PMAX.note : PMAX.rules) : text("v", k === "elsewhere" ? PMAX.elsewhere : PMAX.words);
      return changed([{ o: "p-set", id: p.id, f: k, v }], k === "note" ? "Your note’s saved. Only you see it." : `Changed on ${bare(p.name)}.`);
    }
    if (kind === "w-pg-clock") return changed([{ o: "p-set", id: p.id, f: "clockD", v: Number(f.get("clockD")) || 0 }, { o: "p-set", id: p.id, f: "clock", v: text("clock") }], `${bare(p.name)}’s scene clock is changed.`);
    if (kind === "w-pg-secret") return changed([{ o: "p-set", id: p.id, f: "secret", v: text("secret", PMAX.secret).replace(/[.!?]+$/, "") }, { o: "p-set", id: p.id, f: "more", v: long("more", PMAX.more) }, { o: "p-set", id: p.id, f: "weak", v: f.get("weak") === "on" }], `${bare(p.name)}’s secret is changed.`);
    if (kind === "w-pg-ch") return changed([{ o: "p-set", id: p.id, f: "ch", v: Number(f.get("ch")) || 0 }], `${bare(p.name)}’s Challenge is changed.`);
    const l = form.dataset.l;
    if (!PLISTS[p.kind].includes(l)) return d.render();
    const max = l === "tags" ? PMAX.name : PMAX.item;
    if (kind === "w-pg-add") {
      const words = text("text", max);
      if (!words) return d.toast("Write it in first.", false);
      if (p[l].length >= PMAX.list) return d.toast(`That’s ${PMAX.list} already, which is as many as a page holds.`, false);
      const it = { id: newId(), text: l === "tags" ? words.replace(/[.!?]+$/, "") : words };
      if (l === "tags") it.kind = String(f.get("kind") ?? "");
      if (l === "teles") it.at = text("at", PMAX.name);
      if (edit(id, [{ o: "p-add", id: p.id, l, item: it }], `On ${bare(p.name)} now.`)) form.reset();
      return;
    }
    if (kind === "w-pg-line") {
      const x = p[l].find((y) => y.id === form.dataset.lid);
      if (!x) return d.render();
      const words = text("text", max);
      if (!words) return d.toast("It needs its words. Take it off instead, if it’s gone.", false);
      const ops = [];
      const put = (fld, v) => {
        if (v !== x[fld]) ops.push({ o: "p-edit", id: p.id, l, lid: x.id, f: fld, v });
      };
      put("text", words);
      if (l === "tags") put("kind", String(f.get("kind") ?? ""));
      if (l === "teles") put("at", text("at", PMAX.name));
      if (!ops.length || !edit(id, ops, `Changed on ${bare(p.name)}.`)) d.render();
    }
  }

  return { sections, pageView, backOf, faceOf, richFor, factionMentions, ACT, submit, news, title: (id, pid) => findPage(docOf(id), pid)?.name ?? "A page", count: (doc) => ({ places: doc.pages.filter((p) => p.kind === "place"), people: doc.pages.filter((p) => p.kind === "person") }) };
}
