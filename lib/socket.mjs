import { member, identity, snapshot, update } from "./game.mjs";
// Wake the other seat on this worker immediately. Polling covers separate workers.
const listeners=new Map()
export function connect(socket, cookie) {
  const id = identity(cookie);
  let queue = Promise.resolve(),
    pendingWalk = null;
  let version = -1,
    reading = false,
    last = 0;
  let peer,interval=650,timer
const send = (d) => {
    if (socket.readyState === 1) socket.send(JSON.stringify(d));
  };
  function push(state) {
    if (!state.world) {
      send(state);
      socket.close();
      return;
    }
    const next=state.world.song&&state.world.seats.every(Boolean)?300:650
if(next!==interval){interval=next;clearInterval(timer);timer=setInterval(sync,interval)}
if (state.version > version) {
      version = state.version;
      send(state);
    }
  }
  async function sync() {
    if (reading) return;
    reading = true;
    try {
      const row=await member(id);peer=row?.session===id?row.guest:row?.session;push(snapshot(row,id));
    } catch {
      socket.close();
    } finally {
      reading = false;
    }
  }
  timer=setInterval(sync,interval)
if(id)listeners.set(id,sync)
socket.on("close",()=>{clearInterval(timer);if(listeners.get(id)===sync)listeners.delete(id)})
  socket.on("error", () => socket.close());
  socket.on("message", (msg) => {
    let d;
    try {
      d = JSON.parse(msg.toString());
    } catch {
      return;
    }
    if(!d?.op)return
if(d.op==="ping"){send({pong:true,now:Date.now(),sent:d.sent});return}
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
          "song","playback",
          "holdAsk",
          "holdCancel",
          "holdAccept",
          "holdDecline",
          "leaveAsk",
          "leaveCancel",
          "leaveAccept",
          "leaveDecline",
        ].includes(d.op) ||
        (d.op !== "walk" && d.op!=="playback" && Date.now() - last < 25)
      )
        return;
      if (d.op !== "walk"&&d.op!=="playback") last = Date.now();
      push(await update(id,d))
if(peer&&["song","playback","hearts","finale","seat"].includes(d.op))listeners.get(peer)?.()
    } catch (e) {
      send({ error: e.safe ? e.message : "Could not sync" });
    }
  }
  sync();
}
