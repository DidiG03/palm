import { timingSafeEqual, randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

import { BRIDGE_HOST, BRIDGE_PORT } from "../src/lib/bridge";
import { parsePerformBody } from "../src/lib/guard";
import { createLimiter } from "../src/lib/rate-limit";
import { runAction } from "../src/lib/run-action";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const allow = createLimiter(8, 2000);

function makeCode(): string {
  const bytes = randomBytes(6);
  let code = "";
  for (const byte of bytes) {
    code += ALPHABET[byte % ALPHABET.length];
  }
  return code;
}

const pairingCode = makeCode();

function codesMatch(given: string, expected: string): boolean {
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

function applyCors(request: IncomingMessage, response: ServerResponse) {
  const origin = request.headers.origin;
  if (typeof origin === "string" && origin.length > 0 && origin.length < 300) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Vary", "Origin");
  }
  response.setHeader("Access-Control-Allow-Private-Network", "true");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "content-type, x-palm-code");
  response.setHeader("Access-Control-Max-Age", "600");
}

function send(response: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(payload),
  });
  response.end(payload);
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 2000) {
      throw new Error("large");
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const server = createServer(async (request, response) => {
  applyCors(request, response);
  const url = new URL(request.url ?? "/", `http://${BRIDGE_HOST}:${BRIDGE_PORT}`);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  if (request.method === "GET" && url.pathname === "/health") {
    send(response, 200, { ok: true, service: "palm-bridge", mac: process.platform === "darwin" });
    return;
  }

  if (request.method === "POST" && url.pathname === "/perform") {
    const header = request.headers["x-palm-code"];
    const given = (Array.isArray(header) ? header[0] : header)?.trim().toUpperCase() ?? "";
    if (!codesMatch(given, pairingCode)) {
      console.error("Palm bridge rejected a pairing code.");
      send(response, 401, { ok: false, message: "That pairing code doesn't match." });
      return;
    }

    let parsed: ReturnType<typeof parsePerformBody>;
    try {
      parsed = parsePerformBody(JSON.parse(await readBody(request)) as unknown);
    } catch {
      send(response, 400, { ok: false, message: "Palm couldn't read that request." });
      return;
    }
    if (!parsed) {
      send(response, 400, { ok: false, message: "That action isn't one Palm knows." });
      return;
    }
    if (!allow("bridge")) {
      send(response, 429, {
        ok: false,
        action: parsed.action,
        message: "Palm is pausing so poses don't pile up. Hold still for a second.",
      });
      return;
    }

    const result = await runAction(parsed.action, parsed.media);
    if (parsed.action !== "none") {
      console.log(`${result.ok ? "Did" : "Couldn't do"} ${parsed.action}: ${result.message}`);
    }
    send(response, result.ok ? 200 : 500, result);
    return;
  }

  send(response, 404, { ok: false, message: "Palm bridge has nothing at that path." });
});

server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${BRIDGE_PORT} is already in use. Close the other Palm bridge and try again.`);
  } else {
    console.error("Palm bridge stopped.");
  }
  process.exit(1);
});

server.listen(BRIDGE_PORT, BRIDGE_HOST, () => {
  console.log("");
  console.log("Palm bridge");
  console.log(`Listening on http://${BRIDGE_HOST}:${BRIDGE_PORT}`);
  console.log("");
  console.log(`Pairing code  ${pairingCode}`);
  console.log("");
  console.log("Leave this window open. Enter the code in Palm.");
  console.log("Only this computer can reach the bridge.");
  console.log("");
});
