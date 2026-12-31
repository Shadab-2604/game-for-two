import {
  constrain,
  ignite,
  destinations,
  initWorld,
  view,
  travel,
  follow,
  angleAt,
  wish,
} from "./walk.mjs";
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
import { videoId,playbackUpdate } from "./video.mjs";
function song(url) {
  if (!url) return "";
  const id = videoId(url);
  check(id, "Paste a YouTube video link");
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
  if (w) initWorld(w);
  return {
    role: host ? "host" : "guest",
    invite: host ? row.invite : null,
    joined: !!row.guest,
    version: row.version,
    now: Date.now(),
    world: w
      ? {
          ...w,
          ...view(w, host ? 0 : 1),
          message: host || w.finale ? w.message || wish : "",
          photos: w.photos.map((m) => "/api/game?asset=" + m.id),
          audio: w.audio ? "/api/game?asset=" + w.audio.id : "",
        }
      : null,
  };
}
export async function update(id, d) {
  for (let i = 0; i < 10; i++) {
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
        message: clean(d.message ?? "", 240) || wish,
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
        positions: [
          [-0.5, 0],
          [0.5, 0],
        ],
        holdingHands: false,
        holdRequest: null,
        leaveRequest: null,
        created: now,
      };
    } else {
      check(w, "Island closed");
      initWorld(w);
      const who = host ? 0 : 1;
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
          w.holdingHands = false;
          w.leaveRequest = w.holdRequest = w.action = null;
          w.airborne[1] = false;
          w.riders[1] = false;
          w.seats[1] = false;
          w.zones[1] = 0;
          w.positions[1] = [0.55, 0];
          w.frames[1] = null;
          row.invite = token();
          break;
        case "playback":{
const state=playbackUpdate(w,who,d,now)
check(state,"Take a seat and select the current video first")
w.playback=state
break
}
case "song":
          w.song = song(d.song);
w.playback=null;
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
        case "flight":
        case "ride":
        case "seat":
        case "place": {
          check(host || !w.holdingHands, "Your partner is leading");
          const valid = (n) =>
            Number.isInteger(n) && n >= 0 && n < destinations.length;
          if (d.op === "place") check(valid(d.n));
          if (d.op === "walk") {
            check(
              !w.airborne[who] &&
                !w.riders[who] &&
                !w.seats[who] &&
                Array.isArray(d.pos) &&
                d.pos.length === 2 &&
                d.pos.every((n) => Number.isFinite(n) && Math.abs(n) < 100),
            );
            if (d.place !== undefined)
              check(valid(d.place) && (d.place === 1) === (w.zones[who] === 1));
          }
          if (d.op === "seat") check(w.zones[who] === 2);
          if (d.op === "ride") check(w.zones[who] === 4);
          if (d.op === "flight") check(w.zones[who] === 7);
          travel(w,who,d,now)
if(!w.seats.some(Boolean))w.playback=null;
          break;
        }
        case "holdAsk":
          check(row.guest, "Invite your partner first");

          leader();
          check(!w.holdingHands, "Already holding hands");
          w.holdRequest = { at: now };
          break;
        case "holdCancel":
          leader();
          w.holdRequest = null;
          break;
        case "holdAccept": {
          check(!host, "Only your partner can approve");
          check(w.holdRequest, "No hand-hold request");
          w.holdRequest = null;
          w.leaveRequest = null;
          w.holdingHands = true;
          w.action = null;
          follow(w);
          break;
        }
        case "holdDecline":
          check(!host, "Only your partner can decline");
          w.holdRequest = null;
          break;
        case "leaveAsk":
          leader();
          check(w.holdingHands, "Not holding hands");
          w.leaveRequest = { at: now };
          break;
        case "leaveCancel":
          leader();
          w.leaveRequest = null;
          break;
        case "leaveAccept": {
          check(!host, "Only your partner can approve");
          check(w.leaveRequest, "No leave-hands request");
          w.holdingHands = false;
          w.leaveRequest = null;
          const p0 = w.positions?.[0] || w.position || [0, 0];
          w.positions = [
            constrain(w.place, p0[0] - 0.5, p0[1]),
            constrain(w.place, p0[0] + 0.5, p0[1]),
          ];
          w.position = w.positions[0];
          break;
        }
        case "leaveDecline":
          check(!host, "Only your partner can decline");
          w.leaveRequest = null;
          break;
        case "photo":
          check(w.zones[who] === 1);
          check(Number.isInteger(d.n) && d.n >= -1 && d.n < w.photos.length);
          w.frames[who] = d.n === -1 ? null : d.n;
          break;
        case "dance":
        case "speed":
          leader();
          check(Number.isInteger(d.n) && d.n >= 0 && d.n < 4);
          if (d.op === "speed") {
            check(w.zones[0] === 4);
            w.phase = angleAt(w, now) % (Math.PI * 2);
            w.speedAt = now;
          } else check(w.zones[0] === 3);
          w[d.op] = d.n;
          break;
        case "emote":
        case "action":
          check(Number.isInteger(d.n) && d.n >= 0 && d.n < 5);
          if (d.op === "emote") w.emotes[host ? 0 : 1] = { n: d.n, at: now };
          else {
            const [a, b] = w.positions;
            check(
              row.guest &&
                w.zones[0] === w.zones[1] &&
                !w.airborne.some(Boolean) &&
                !w.riders.some(Boolean) &&
                !w.seats.some(Boolean) &&
                Math.hypot(a[0] - b[0], a[1] - b[1]) < 3,
              "Stand together on the ground first",
            );
            w.action = { n: d.n, at: now, who };
          }
          break;
        case "hearts":
          leader();
          check(
            w.zones[0] === 6 || w.airborne[0],
            "Visit Heart Plaza or board the balloon",
          );
          ignite(w, now);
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
