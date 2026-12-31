import { member, identity, snapshot, update } from "./game.mjs";
export function connect(socket, cookie) {
  const id = identity(cookie);
  let queue = Promise.resolve(),
    pendingWalk = null;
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
  socket.on("message", (msg) => {
    let d;
    try {
      d = JSON.parse(msg.toString());
    } catch {
      return;
    }
    if (!d?.op) return;
    // Absolute positions supersede unprocessed steps. Commands form an ordering barrier.
    if (d.op === "walk" && pendingWalk) {
      pendingWalk.value = d;
      return;
    }
    const job = { value: d };
    pendingWalk = d.op === "walk" ? job : null;
    queue = queue.then(() => {
      if (pendingWalk === job) pendingWalk = null;
      if (socket.readyState === 1) return handle(job.value);
    });
  });
  async function handle(d) {
    try {
      if (d.op === "ping") {
        send({ pong: true });
        return;
      }
      if (
        ![
          "walk",
          "flight",
          "hearts",
          "ride",
          "seat",
          "dance",
          "place",
          "photo",
          "speed",
          "emote",
          "action",
          "finale",
          "song",
          "holdAsk",
          "holdCancel",
          "holdAccept",
          "holdDecline",
          "leaveAsk",
          "leaveCancel",
          "leaveAccept",
          "leaveDecline",
        ].includes(d.op) ||
        (d.op !== "walk" && Date.now() - last < 25)
      )
        return;
      if (d.op !== "walk") last = Date.now();
      push(await update(id, d));
    } catch (e) {
      send({ error: e.safe ? e.message : "Could not sync" });
    }
  }
  sync();
}
