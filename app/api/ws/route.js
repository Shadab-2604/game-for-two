import { upgradeWebSocket } from "@vercel/functions";
import { connect } from "../../../lib/socket.mjs";
export const maxDuration = 300;
export async function GET(req) {
  if (
    new URL(req.headers.get("origin") || "http://invalid").host !==
    req.headers.get("host")
  )
    return new Response(null, { status: 403 });
  return upgradeWebSocket(
    (socket) => connect(socket, req.headers.get("cookie") || ""),
    { maxPayload: 2048 },
  );
}
