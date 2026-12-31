import { MongoClient } from "mongodb";
import fs from "node:fs";
export const dir = ".local-island";
let db;
async function collection() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    if (process.env.VERCEL) throw Error("Configure MONGODB_URI");
    fs.mkdirSync(dir, { recursive: true });
    return null;
  }
  db ??= new MongoClient(uri, { maxPoolSize: 6 }).connect().then(async (c) => {
    const col = c.db("midnight_isle").collection("accounts");
    for (let key of ["invite", "session", "guest"])
      await col.createIndex({ [key]: 1 }, { sparse: true, unique: true });
    return col;
  });
  return db;
}
function local(filter) {
  for (let file of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    let row = JSON.parse(fs.readFileSync(dir + "/" + file, "utf8"));
    if (Object.entries(filter).every(([key, val]) => row[key] === val))
      return row;
  }
}
export async function find(filter) {
  const c = await collection();
  return c ? c.findOne(filter) : local(filter);
}
export async function save(row, create = false) {
  const c = await collection(),
    next = { ...row, version: (row.version || 0) + 1 };
  if (c) {
    if (create) {
      try {
        await c.insertOne(next);
        return true;
      } catch (e) {
        if (e.code === 11000) return false;
        throw e;
      }
    }
    return (
      (await c.replaceOne({ _id: row._id, version: row.version }, next))
        .matchedCount === 1
    );
  }
  const old = local({ _id: row._id });
  if (create ? old : old?.version !== row.version) return false;
  const path = dir + "/" + row._id + ".json";
  fs.writeFileSync(path + ".tmp", JSON.stringify(next), { mode: 0o600 });
  fs.renameSync(path + ".tmp", path);
  return true;
}
