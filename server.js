import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { securityHeaders } from "./security-headers.js";
const root = path.resolve(process.argv[2] || ".");
http
  .createServer(async (req, res) => {
    for (const [name, value] of Object.entries(securityHeaders))
      res.setHeader(name, value);
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end();
      return;
    }
    try {
      const pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      if (
        pathname
          .split(/[\\/]/)
          .some((part) => part.startsWith(".") || part === "node_modules") ||
        /[:\0]/.test(pathname)
      ) {
        res.writeHead(403);
        res.end();
        return;
      }
      const file = path.resolve(
        root,
        "." + pathname + (pathname.endsWith("/") ? "index.html" : ""),
      );
      if (!file.startsWith(root + path.sep)) {
        res.writeHead(403);
        res.end();
        return;
      }
      const resolved = await fs.realpath(file);
      if (!resolved.startsWith(root + path.sep)) {
        res.writeHead(403);
        res.end();
        return;
      }
      const bytes = await fs.readFile(resolved);
      res.setHeader(
        "Content-Type",
        {
          ".html": "text/html",
          ".js": "text/javascript",
          ".css": "text/css",
          ".json": "application/json",
          ".svg": "image/svg+xml",
          ".jpg": "image/jpeg",
 ".webp":"image/webp", ".avif":"image/avif", ".bin":"application/octet-stream", ".woff2":"font/woff2",
          ".ttf": "font/ttf",
          ".txt": "text/plain",
        }[path.extname(file)] || "application/octet-stream",
      );
      res.setHeader(
        "Cache-Control",
        file.includes(path.sep + "assets" + path.sep)
          ? "public, max-age=3600"
          : "no-cache",
      );
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      if (
        /gzip/.test(req.headers["accept-encoding"] || "") &&
        /\.(js|css|html|json|svg)$/.test(file)
      ) {
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.end(gzipSync(bytes));
      } else res.end(bytes);
    } catch {
      res.writeHead(404);
      res.end("Page unavailable");
    }
  })
  .listen(8080, "127.0.0.1", () =>
    console.log("MenuLink http://127.0.0.1:8080"),
  );
