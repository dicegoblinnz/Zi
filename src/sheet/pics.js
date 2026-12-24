// Pictures of a character and of the people they've got bonds with. Each one's
// made small on the phone it was picked on and kept on the character itself
// (ch.pics, "me" and then a bond's id), so it goes wherever they go: their
// account's other phones, their GM's look at them, and nowhere else. Another
// player and the table screen are never sent a character, so they never get
// one. Redrawing it also leaves behind whatever a camera wrote in the file,
// like where it was taken.
//
// The account keeps up to 200,000 letters of a character (src/worker/index.js)
// and won't take one that's bigger, so the pictures leave plenty of room for
// the words.
const KINDS = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/;
const ME = { w: 336, h: 420, most: 36000 };
const THEM = { w: 168, h: 168, most: 7000 };
const MOST_PICS = 110000;
const MOST_CH = 170000;
const MOST_FILE = 40 * 1024 * 1024;
const shapeOf = (key) => (key === "me" ? ME : THEM);

// A character can come from another phone, so what's in it is checked before
// it's ever put on a screen.
export const picOf = (ch, key = "me") => { const p = ch?.pics?.[key]; return typeof p === "string" && p.length <= ME.most * 2 && KINDS.test(p) ? p : ""; };

// Whether this one fits with the rest, or why not.
export function picFits(ch, key, pic) {
  const rest = Object.entries(ch.pics ?? {}).reduce((n, [k, p]) => n + (k === key ? 0 : String(p).length), 0);
  if (rest + pic.length > MOST_PICS) return "That’s as many pictures as this character can hold. Take one off first.";
  if (JSON.stringify({ ...ch, pics: null }).length + rest + pic.length > MOST_CH) return "There’s so much written on this character that a picture won’t fit.";
  return "";
}
// Pictures of people who aren't on the sheet any more.
export function tidyPics(ch, z) {
  if (!ch?.pics) return false;
  const gone = Object.keys(ch.pics).filter((k) => k !== "me" && !z.bonds.some((b) => b.id === k));
  for (const k of gone) delete ch.pics[k];
  if (!Object.keys(ch.pics).length) delete ch.pics;
  return gone.length > 0;
}

// A picture off their phone, opened the right way up, or what's wrong with it.
export async function openPic(file) {
  if (!file) return { why: "" };
  if (file.type && !/^image\//.test(file.type)) return { why: "That isn’t a picture. Pick a photo or an image." };
  if (file.size > MOST_FILE) return { why: "That one’s too big to open here. Pick a smaller one." };
  const no = { why: "This phone couldn’t open that picture. Try a photo, a JPEG or a PNG." };
  try {
    const pic = await createImageBitmap(file, { imageOrientation: "from-image" });
    return pic.width > 1 && pic.height > 1 ? { pic, w: pic.width, h: pic.height } : no;
  } catch {}
  const url = URL.createObjectURL(file);
  try {
    const pic = new Image();
    pic.src = url;
    await pic.decode();
    return pic.naturalWidth > 1 ? { pic, w: pic.naturalWidth, h: pic.naturalHeight } : no;
  } catch {
    return no;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
// Which way there's some to spare once it's cut to the shape: "x", "y" or "".
export function spareOf(src, key) {
  const s = shapeOf(key);
  const k = (src.w / src.h) / (s.w / s.h);
  return k > 1.02 ? "x" : k < 0.98 ? "y" : "";
}
// Cut to its shape and made small. at's how far along the spare it's taken
// from, 0 to 100. A face is near the top of a tall picture more often than not.
export const startAt = (src, key) => (spareOf(src, key) === "y" ? 15 : 50);
export function makePic(src, key, at) {
  const s = shapeOf(key);
  const k = Math.min(src.w / s.w, src.h / s.h);
  const w = s.w * k;
  const h = s.h * k;
  const c = document.createElement("canvas");
  c.width = s.w;
  c.height = s.h;
  const g = c.getContext("2d");
  g.fillStyle = "#23264a";
  g.fillRect(0, 0, s.w, s.h);
  g.imageSmoothingQuality = "high";
  g.drawImage(src.pic, ((src.w - w) * at) / 100, ((src.h - h) * at) / 100, w, h, 0, 0, s.w, s.h);
  let out = "";
  for (const q of [0.84, 0.74, 0.62, 0.5, 0.36, 0.22]) {
    out = c.toDataURL("image/webp", q);
    if (!out.startsWith("data:image/webp")) out = c.toDataURL("image/jpeg", q);
    if (out.length <= s.most) break;
  }
  return out;
}
