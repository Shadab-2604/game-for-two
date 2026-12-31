import next from "next";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { connect } from "./lib/socket.mjs";
const dev = !process.argv.includes("--prod"),
  port = Number(process.env.PORT || 3100);
const upgrades = createServer();
const app = next({ dev, webpack: true, port, httpServer: upgrades });
await app.prepare();
const server = createServer(app.getRequestHandler()),
  upgrade = (...args) => upgrades.emit("upgrade", ...args);
const ws = new WebSocketServer({ noServer: true, maxPayload: 2048 });
server.on("upgrade", (req, socket, head) => {
  if (req.url !== "/api/ws") return upgrade(req, socket, head);
  if (
    !["https://" + req.headers.host, "http://" + req.headers.host].includes(
      req.headers.origin,
    )
  )
    return socket.destroy();
  ws.handleUpgrade(req, socket, head, (s) =>
    connect(s, req.headers.cookie || ""),
  );
});
server.listen(port, () =>
  console.log("Midnight Isle http://localhost:" + port),
);
