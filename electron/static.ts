import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { extname, join, normalize, sep } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".task": "application/octet-stream",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/** Serve the built app on 127.0.0.1 so the camera has a secure local origin. */
export function serveStatic(root: string): Promise<{ server: Server; url: string }> {
  const rootResolved = normalize(root);
  const server = createServer((request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405);
      response.end();
      return;
    }

    const rawPath = (request.url ?? "/").split("?")[0] ?? "/";
    let decoded: string;
    try {
      decoded = decodeURIComponent(rawPath);
    } catch {
      response.writeHead(400);
      response.end();
      return;
    }
    if (decoded.includes("\0")) {
      response.writeHead(400);
      response.end();
      return;
    }

    const relative = decoded === "/" ? "/index.html" : decoded;
    const file = normalize(join(rootResolved, relative));
    if (file !== rootResolved && !file.startsWith(rootResolved + sep)) {
      response.writeHead(403);
      response.end();
      return;
    }

    const send = (target: string) => {
      const type = TYPES[extname(target)] ?? "application/octet-stream";
      response.writeHead(200, { "content-type": type, "cache-control": "no-store" });
      if (request.method === "HEAD") {
        response.end();
        return;
      }
      createReadStream(target).pipe(response);
    };

    if (!existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404);
      response.end();
      return;
    }
    send(file);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}
