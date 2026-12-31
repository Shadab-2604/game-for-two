import { find, save } from "./db.mjs";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
export const token = () => randomBytes(24).toString("hex");
const digest = (s) => createHash("sha256").update(s).digest("hex");
export function check(ok, message = "Invalid request") {
  if (!ok) throw Object.assign(Error(message), { safe: true });
}
const clean = (v, n) => {
  check(typeof v === "string" && v.trim().length <= n);
  return v.trim();
};
function song(url) {
  if (!url) return "";
  let u;
  try {
    u = new URL(url);
  } catch {}
  const id =
    u?.hostname === "youtu.be"
      ? u.pathname.slice(1)
      : [
            "www.youtube.com",
            "youtube.com",
            "music.youtube.com",
            "m.youtube.com",
          ].includes(u?.hostname)
        ? u.searchParams.get("v") ||
          u.pathname.match(/^\/(?:shorts|embed)\/([\w-]+)/)?.[1]
        : null;
  check(/^[\w-]{11}$/.test(id || ""), "Paste a YouTube video link");
  return "https://www.youtube.com/watch?v=" + id;
}
export async function login(d) {
  const email = clean(d.email, 180).toLowerCase();
  check(
    /^\S+@\S+\.\S+$/.test(email) &&
      typeof d.password === "string" &&
      d.password.length >= 8 &&
      d.password.length <= 128,
    "Use an email and a password of 8–128 characters",
  );
  const _id = digest(email),
    old = await find({ _id }),
    salt = old?.salt || token(),
    key = await promisify(scrypt)(d.password, salt, 64),
    id = token();
  if (d.op === "register") {
    check(
      !old &&
        (await save(
          { _id, salt, key: key.toString("hex"), session: digest(id) },
          true,
        )),
      "Account already exists. Sign in instead.",
    );
  } else {
    check(
      old && timingSafeEqual(key, Buffer.from(old.key, "hex")),
      "Check your login details",
    );
    old.session = digest(id);
    check(await save(old), "Please retry");
  }
  return id;
}
export function identity(cookie = "") {
  const id = cookie.match(/(?:^|;\s*)isle=([a-f0-9]{48})(?:;|$)/)?.[1];
  return id ? digest(id) : null;
}
export async function member(id) {
  return id && ((await find({ session: id })) || (await find({ guest: id })));
}
export async function join(invite, id) {
  const row = await find({ invite: clean(invite, 48) });
  check(row?.world, "Invitation expired");
  if (id && (row.session === id || row.guest === id)) return;
  check(!row.guest, "This island already has two players");
  const value = token();
  row.guest = digest(value);
  check(await save(row), "Try joining again");
  return value;
}
export function snapshot(row, id) {
  if (!row) return { role: null };
  const host = row.session === id,
    w = row.world;
  return {
    role: host ? "host" : "guest",
    invite: host ? row.invite : null,
    joined: !!row.guest,
    version: row.version,
    now: Date.now(),
    world: w
      ? {
          ...w,
          message: host || w.finale ? w.message : "",
          photos: w.photos.map((m) => "/api/game?asset=" + m.id),
          audio: w.audio ? "/api/game?asset=" + w.audio.id : "",
        }
      : null,
  };
}
export async function update(id, d) {
  for (let i = 0; i < 5; i++) {
    const row = await member(id);
    check(row, "Sign in first");
    const host = row.session === id,
      w = row.world,
      now = Date.now();
    const leader = () => check(host, "Only the creator can do that");
    if (d.op === "create") {
      leader();
      check(!w, "Close your current island first");
      const names = [clean(d.name, 24), clean(d.partner, 24)];
      check(
        names.every(Boolean) && ["male", "female", "other"].includes(d.gender),
        "Enter both names and choose your avatar",
      );
      row.invite = token();
      row.world = {
        names,
        gender: d.gender,
        message: clean(d.message, 240),
        song: song(d.song),
        photos: [],
        place: 0,
        dance: 0,
        speed: 1,
        photo: 0,
        emotes: [null, null],
        action: null,
        finale: 0,
        position: [0, 0],
        created: now,
      };
    } else {
      check(w, "Island closed");
      switch (d.op) {
        case "close":
          leader();
          delete row.world;
          delete row.invite;
          delete row.guest;
          break;
        case "reset":
          leader();
          delete row.guest;
          row.invite = token();
          break;
        case "song":
          w.song = song(d.song);
          break;
        case "media":
          leader();
          check(w.created === d.created, "Island has changed");
          if (d.audio) w.audio = d.media;
          else {
            check(w.photos.length < 15, "The gallery is full");
            w.photos.push(d.media);
          }
          break;
        case "walk":
          leader();
          check(
            Array.isArray(d.pos) &&
              d.pos.length === 2 &&
              d.pos.every(Number.isFinite) &&
              Math.hypot(...d.pos) <= 5.6,
          );
          w.inspect = false;
          w.position = d.pos;
          w.action = null;
          break;
        case "place":
          leader();
          check(Number.isInteger(d.n) && d.n >= 0 && d.n <= 4);
          w.inspect = false;
          w.place = d.n;
          w.position = [0, 0];
          w.action = null;
          break;
        case "dance":
        case "speed":
        case "photo":
          leader();
          check(
            Number.isInteger(d.n) &&
              d.n >= 0 &&
              d.n < (d.op === "photo" ? w.photos.length : 4),
          );
          if (d.op === "photo") w.inspect = true;
          if (d.op === "speed") w.speedAt = now;
          w[d.op] = d.n;
          break;
        case "emote":
        case "action":
          check(Number.isInteger(d.n) && d.n >= 0 && d.n < 5);
          if (d.op === "emote") w.emotes[host ? 0 : 1] = { n: d.n, at: now };
          else w.action = { n: d.n, at: now, who: host ? 0 : 1 };
          break;
        case "finale":
          leader();
          check(w.place === 4);
          w.finale = now;
          break;
        default:
          check(false);
      }
    }
    if (await save(row))
      return snapshot({ ...row, version: row.version + 1 }, id);
  }
  check(false, "Try again");
}
