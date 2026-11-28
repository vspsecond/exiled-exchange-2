import { WebSocketServer, type WebSocket } from "ws";
import { type AddressInfo } from "net";
import { createServer, type IncomingMessage, type ServerResponse } from "http";
import { EventEmitter } from "events";
import * as fs from "fs";
import * as path from "path";
import { app } from "electron";
import { IpcEvent, IpcEventPayload, HostState } from "../../ipc/types";
import { ConfigStore } from "./host-files/ConfigStore";
import type { Logger } from "./RemoteLogger";

export const server = createServer();
const websocketServer = new WebSocketServer({ noServer: true });
let lastActiveClient: WebSocket;

let listenHost = "127.0.0.1";
let listenPort = 0;

// Only the app's own page may use this server. Browsers always send Origin
// (WebSocket, cross-site requests) and Sec-Fetch-Site, so other websites open
// in a browser are refused; checking Host blocks DNS rebinding.
export function isTrustedRequest(req: IncomingMessage): boolean {
  const host = req.headers.host;
  if (!host) return false;

  if (listenHost === "127.0.0.1" || listenHost === "localhost") {
    const allowed = [`127.0.0.1:${listenPort}`, `localhost:${listenPort}`];
    if (process.env.VITE_DEV_SERVER_URL) {
      allowed.push(new URL(process.env.VITE_DEV_SERVER_URL).host);
    }
    if (!allowed.includes(host)) return false;
  }

  const origin = req.headers.origin;
  if (origin != null && origin !== `http://${host}`) return false;

  const site = req.headers["sec-fetch-site"];
  if (site != null && site !== "same-origin" && site !== "none") return false;

  return true;
}

export function denyRequest(res: ServerResponse) {
  res.statusCode = 403;
  res.end();
}

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

function serveStatic(req: IncomingMessage, res: ServerResponse) {
  let urlPath: string;
  try {
    urlPath = decodeURIComponent(
      new URL(req.url ?? "/", "http://localhost").pathname,
    );
  } catch {
    res.statusCode = 400;
    res.end();
    return;
  }
  if (urlPath === "/") urlPath = "/index.html";

  // keep the path inside the app folder
  const filePath = path.join(__dirname, path.posix.normalize(urlPath));
  if (!filePath.startsWith(__dirname + path.sep)) {
    res.statusCode = 404;
    res.end();
    return;
  }

  const contentType = CONTENT_TYPES[path.extname(filePath)];
  if (contentType) res.setHeader("content-type", contentType);

  fs.createReadStream(filePath)
    .on("error", () => {
      if (!res.headersSent) res.statusCode = 404;
      res.end();
    })
    .pipe(res);
}

if (!process.env.VITE_DEV_SERVER_URL) {
  server.addListener("request", (req, res) => {
    if (req.url?.startsWith("/config") || req.url?.startsWith("/proxy")) return;
    if (!isTrustedRequest(req)) {
      denyRequest(res);
      return;
    }

    serveStatic(req, res);
  });
}

const evBus = new EventEmitter();

export function onEventAnyClient<Name extends IpcEvent["name"]>(
  name: Name,
  cb: (payload: IpcEventPayload<Name>) => void,
) {
  evBus.on(name, cb);
}

export function sendEventTo(
  target: "last-active" | "any" | "broadcast",
  event: IpcEvent,
) {
  const msg = JSON.stringify(event);
  if (target === "broadcast") {
    for (const client of websocketServer.clients) {
      client.send(msg);
    }
  } else {
    lastActiveClient.send(msg);
  }
}

export interface ServerEvents {
  onEventAnyClient: typeof onEventAnyClient;
  sendEventTo: typeof sendEventTo;
}
export const eventPipe = {
  onEventAnyClient,
  sendEventTo,
};

server.on("upgrade", (req, socket, head) => {
  if (req.url !== "/events" || !isTrustedRequest(req)) {
    socket.destroy();
    return;
  }
  websocketServer.handleUpgrade(req, socket, head, (ws) => {
    websocketServer.emit("connection", ws, req);
  });
});

export async function startServer(logger: Logger): Promise<number> {
  const configStore = new ConfigStore(eventPipe);

  websocketServer.on("connection", (socket) => {
    lastActiveClient = socket;
    socket.on("message", (bytes) => {
      // eslint-disable-next-line @typescript-eslint/no-base-to-string
      const event = JSON.parse(bytes.toString("utf-8")) as IpcEvent;
      if (event.name === "CLIENT->MAIN::used-recently") {
        lastActiveClient = socket;
      }
      evBus.emit(event.name, event.payload);
    });
    socket.on("close", () => {
      const clients = websocketServer.clients;
      if (clients.size === 1) {
        lastActiveClient = clients.values().next().value!;
        evBus.emit("CLIENT->MAIN::used-recently", { isOverlay: true });
      }
    });
    sendEventTo("last-active", {
      name: "MAIN->CLIENT::log-entry",
      payload: { message: logger.history },
    });
  });

  server.addListener("request", async (req, res) => {
    if (req.url === "/config") {
      if (!isTrustedRequest(req)) {
        denyRequest(res);
        return;
      }

      res.setHeader("content-type", "application/json");
      const resBody: HostState = {
        version: app.getVersion(),
        contents: await configStore.load(),
      };
      res.end(JSON.stringify(resBody));
    }
  });

  let port = process.env.VITE_DEV_SERVER_URL ? 8584 : 0;
  let host = "127.0.0.1";
  // --listen=[host][:port]
  const listenOpt = process.argv.find((arg) => arg.startsWith("--listen"));
  if (listenOpt) {
    const [hostArg, portArg] = listenOpt.split("=")[1].split(":");
    if (hostArg) host = hostArg;
    if (portArg) port = parseInt(portArg, 10);
  }
  listenHost = host;

  return await new Promise((resolve, reject) => {
    server
      .listen({ port, host })
      .once("error", reject)
      .once("listening", () => {
        listenPort = (server.address() as AddressInfo).port;
        resolve(listenPort);
      });
  });
}
