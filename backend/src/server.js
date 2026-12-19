import http from "node:http";
import { WebSocketServer } from "ws";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { decodeToken } from "./middleware/auth.js";
import { wsManager } from "./utils/websocket.js";

const app = createApp();
const server = http.createServer(app);

// Real-time WebSocket endpoint: ws://localhost:8000/ws?token=<jwt>
const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (ws, req) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const token = url.searchParams.get("token");
  const payload = token ? decodeToken(token) : null;

  if (!payload || !payload.sub || !payload.role) {
    ws.close(1008, "Unauthorized");
    return;
  }

  const userId = String(payload.sub);
  const role = String(payload.role);
  wsManager.connect(ws, userId, role);

  ws.on("message", (raw) => {
    if (raw.toString() === "ping") {
      ws.send("pong");
    }
  });

  ws.on("close", () => {
    wsManager.disconnect(ws, userId, role);
  });
});

server.listen(env.port, () => {
  console.log(`[FirstGear API] Running on http://localhost:${env.port} (${env.nodeEnv})`);
});
