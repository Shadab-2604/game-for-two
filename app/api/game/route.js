import sharp from "sharp";
import { NextResponse } from "next/server";
import { v2 as cloud } from "cloudinary";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { dir, save } from "../../../lib/db.mjs";
import {
  token,
  check,
  login,
  join,
  identity,
  member,
  snapshot,
  update,
} from "../../../lib/game.mjs";
const headers = { "Cache-Control": "private,no-store" };
const json = (value, status = 200) =>
  NextResponse.json(value, { headers, status });
const failure = (e) =>
  json(
    {
      error: e.safe
        ? e.message
        : "Storage unavailable. Check server configuration.",
    },
    e.safe ? 400 : 503,
  );
async function remove(m) {
  if (m.remote)
    await cloud.uploader.destroy("midnight/" + m.id, {
      type: "authenticated",
      resource_type: m.kind,
      invalidate: true,
    });
  else await unlink(dir + "/" + m.id);
}
export async function GET(req) {
  try {
    const id = identity(req.headers.get("cookie") || ""),
      row = await member(id),
      asset = req.nextUrl.searchParams.get("asset");
    if (!asset) return json(snapshot(row, id));
    const w = row?.world,
      m = w && [...w.photos, w.audio].find((a) => a?.id === asset);
    check(m, "Private memory");
    const data = m.remote
      ? await fetch(
          cloud.url("midnight/" + m.id, {
            secure: true,
            type: "authenticated",
            resource_type: m.kind,
            sign_url: true,
            version: m.version,
            format: m.format,
          }),
          { cache: "no-store" },
        )
      : null;
    if (data) check(data.ok, "Could not open memory");
    const original = data ? data.body : await readFile(dir + "/" + m.id);
    const legacy = m.kind === "image" && m.mime !== "image/webp";
    return new Response(
      legacy
        ? await sharp(data ? Buffer.from(await data.arrayBuffer()) : original)
            .rotate()
            .webp({ quality: 82 })
            .toBuffer()
        : original,
      {
        headers: { ...headers, "Content-Type": legacy ? "image/webp" : m.mime },
      },
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req) {
  try {
    check(req.headers.get("x-isle") === "1");
    const id = identity(req.headers.get("cookie") || "");
    if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
      const row = await member(id),
        w = row?.world;
      check(w && row.session === id);
      const file = (await req.formData()).get("file"),
        audio = file?.type === "audio/mpeg";
      check(
        file?.size > 0 &&
          file.size < 4000000 &&
          (audio ||
            ["image/webp", "image/jpeg", "image/png"].includes(file.type)),
        "Use a WebP, JPEG, PNG or MP3 under 4 MB",
      );
      check(audio || w.photos.length < 15, "Gallery full");
      let bytes = Buffer.from(await file.arrayBuffer());
      if (!audio) {
        try {
          const input = sharp(bytes, { limitInputPixels: 24000000 });
          const info = await input.metadata();
          check(
            ["webp", "png", "jpeg"].includes(info.format) && !(info.pages > 1),
          );
          if (
            info.format !== "webp" ||
            info.width > 1440 ||
            info.height > 1440 ||
            info.exif
          )
            bytes = await input
              .rotate()
              .resize(1440, 1440, { fit: "inside", withoutEnlargement: true })
              .webp({ quality: 82 })
              .toBuffer();
        } catch {
          check(false, "Unsupported or damaged photo");
        }
      }
      const m = {
        id: token(),
        kind: audio ? "video" : "image",
        mime: audio ? file.type : "image/webp",
        remote: !!process.env.CLOUDINARY_URL,
      };
      if (m.remote) {
        const r = await new Promise((ok, fail) =>
          cloud.uploader
            .upload_stream(
              {
                public_id: "midnight/" + m.id,
                type: "authenticated",
                resource_type: m.kind,
                allowed_formats: [audio ? "mp3" : "webp"],
              },
              (e, r) => (e ? fail(e) : ok(r)),
            )
            .end(bytes),
        );
        m.version = r.version;
        m.format = r.format;
      } else {
        check(!process.env.VERCEL, "Configure Cloudinary first");
        await writeFile(dir + "/" + m.id, bytes);
      }
      let state;
      try {
        state = await update(id, {
          op: "media",
          created: w.created,
          audio,
          media: m,
        });
      } catch (e) {
        await remove(m);
        throw e;
      }
      if (audio && w.audio) await remove(w.audio).catch(() => {});
      return json(state);
    }
    const d = await req.json();
    let session;
    if (["login", "register"].includes(d.op)) session = await login(d);
    else if (d.op === "join") session = await join(d.invite, id);
    else if (d.op === "logout") {
      const row = await member(id);
      if (row && row.session === id) {
        row.session = token();
        check(await save(row));
      }
      session = "";
    } else {
      check(d.op !== "media");
      const w = d.op === "close" ? (await member(id))?.world : null;
      const result = await update(id, d);
      if (w)
        await Promise.allSettled(
          [...w.photos, w.audio].filter(Boolean).map(remove),
        );
      return json(result);
    }
    const key = session === undefined ? id : identity("isle=" + session);
    const res = json(snapshot(await member(key), key));
    if (session !== undefined)
      res.cookies.set("isle", session, {
        httpOnly: true,
        secure: !!process.env.VERCEL,
        sameSite: "lax",
        maxAge: session ? 2592000 : 0,
        path: "/",
      });
    return res;
  } catch (e) {
    return failure(e);
  }
}
