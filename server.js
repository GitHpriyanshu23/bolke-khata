// Production server for Docker (and any plain Node host).
// Serves the built site from dist/ and the same API functions Vercel runs from api/.
// Starts with no .env and no keys: the app then uses the browser's speech and its
// on-device Hindi parser, and /api/config reports that no server keys are set.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

try {
  process.loadEnvFile(".env"); // optional; Docker passes env vars directly
} catch {
  /* no .env file: fine */
}

const PORT = Number(process.env.PORT) || 3000;
const DIST = path.resolve("dist");
const API = path.resolve("api");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".mp3": "audio/mpeg",
  ".woff2": "font/woff2",
};

const handlers = new Map();
async function apiHandler(name) {
  if (!/^[a-z]+$/.test(name)) return null;
  const file = path.join(API, `${name}.js`);
  if (!fs.existsSync(file)) return null;
  if (!handlers.has(name)) handlers.set(name, (await import(pathToFileURL(file).href)).default);
  return handlers.get(name);
}

function sendFile(req, res, file) {
  const type = TYPES[path.extname(file)] || "application/octet-stream";
  const { size } = fs.statSync(file);
  const headers = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    // hashed build assets never change; everything else is revalidated
    "Cache-Control": file.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache",
  };
  // Range requests, so audio clips can seek
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  if (range) {
    const start = range[1] ? Number(range[1]) : size - Number(range[2]);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= 0 && start <= end) {
      res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
  }
  res.writeHead(200, { ...headers, "Content-Length": size });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");

  if (pathname.startsWith("/api/")) {
    try {
      const handler = await apiHandler(pathname.slice(5));
      if (!handler) {
        res.writeHead(404, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "not found" }));
      }
      return await handler(req, res);
    } catch (e) {
      console.error(e);
      if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "server error" }));
    }
  }

  let file = path.join(DIST, decodeURIComponent(pathname));
  if (!file.startsWith(DIST)) {
    res.writeHead(403);
    return res.end();
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) file = path.join(DIST, "index.html"); // the app routes with #/, so unknown paths get the page
  sendFile(req, res, file);
});

server.listen(PORT, "0.0.0.0", () => {
  const keys = ["SARVAM_API_KEY", "WISPR_API_KEY", "ANTHROPIC_API_KEY"].filter((k) => process.env[k]);
  console.log(`Bolke Khata running on http://localhost:${PORT}`);
  console.log(keys.length ? `Server keys set: ${keys.join(", ")}` : "No API keys set: using browser speech and the on-device Hindi parser.");
});
