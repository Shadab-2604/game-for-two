import { member, identity, snapshot, update } from "./game.mjs";
export function connect(socket, cookie) {
  const id = identity(cookie);
  let version = -1,
    reading = false,
    last = 0;
  const send = (d) => {
    if (socket.readyState === 1) socket.send(JSON.stringify(d));
  };
  function push(state) {
    if (!state.world) {
      send(state);
      socket.close();
      return;
    }
    if (state.version > version) {
      version = state.version;
      send(state);
    }
  }
  async function sync() {
    if (reading) return;
    reading = true;
    try {
      push(snapshot(await member(id), id));
    } catch {
      socket.close();
    } finally {
      reading = false;
    }
  }
  const timer = setInterval(sync, 650);
  socket.on("close", () => clearInterval(timer));
  socket.on("error", () => socket.close());
  socket.on("message", async (msg) => {
    try {
      const d = JSON.parse(msg.toString());
      if (d.op === "ping") {
        send({ pong: true });
        return;
      }
      if (
        ![
          "walk",
          "dance",
          "place",
          "photo",
          "speed",
          "emote",
          "action",
          "finale",
          "song",
        ].includes(d.op) ||
        Date.now() - last < 35
      )
        return;
      last = Date.now();
      push(await update(id, d));
    } catch (e) {
      send({ error: e.safe ? e.message : "Could not sync" });
    }
  });
  sync();
}
