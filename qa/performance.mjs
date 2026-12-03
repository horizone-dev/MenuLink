import http from "node:http";
import path from "node:path";
import fs from "node:fs/promises";
import { gzipSync } from "node:zlib";
import lighthouse from "lighthouse";
import { launch } from "chrome-launcher";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
import { securityHeaders } from "../security-headers.js";

const [phase = "before", profile = "mobile", label = "1"] =
  process.argv.slice(2);
if (
  !["before", "after", "refined"].includes(phase) ||
  !["mobile", "desktop"].includes(profile) ||
  !/^[-a-zA-Z0-9]+$/.test(label)
)
  throw Error("Invalid benchmark arguments");
const root = path.resolve(".staging-artifacts/performance/" + phase + "-site");
const output = path.resolve(".staging-artifacts/performance/" + phase);
await fs.mkdir(output, { recursive: true });
const cache = new Map();
const observer = `let observed=false;const check=()=>{if(observed||!document.querySelector("#world.three-ready"))return;observed=true;requestAnimationFrame(()=>requestAnimationFrame(()=>performance.mark("qa:full-scene-ready",{detail:{backend:document.querySelector("#world").dataset.sceneBackend||"main-legacy"}})))};new MutationObserver(check).observe(document,{subtree:true,attributes:true,attributeFilter:["class"]});check();`;

const server = http.createServer(async (req, res) => {
  for (const [name, value] of Object.entries(securityHeaders))
    res.setHeader(name, value);
  try {
    if (req.url === "/__qa-scene-observer.js") {
      res.setHeader("Content-Type", "text/javascript");
      res.end(observer);
      return;
    }
    const pathname = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    const file = path.resolve(
      root,
      "." + pathname + (pathname.endsWith("/") ? "index.html" : ""),
    );
    if (!file.startsWith(root + path.sep)) throw Error("Invalid path");
    let asset = cache.get(file);
    if (!asset) {
      let body = await fs.readFile(file);
      if (path.basename(file) === "index.html")
        body = Buffer.from(
          body
            .toString()
            .replace(
              "</head>",
              '<script type="module" src="/__qa-scene-observer.js"></script></head>',
            ),
        );
      const type =
        {
          ".html": "text/html",
          ".js": "text/javascript",
          ".css": "text/css",
          ".json": "application/json",
          ".svg": "image/svg+xml",
          ".jpg": "image/jpeg",
          ".webp": "image/webp",
          ".avif": "image/avif",
          ".ttf": "font/ttf",
          ".woff2": "font/woff2",
          ".bin": "application/octet-stream",
          ".txt": "text/plain",
        }[path.extname(file)] || "application/octet-stream";
      asset = {
        body,
        type,
        gzip: /\.(js|css|html|json|svg|bin)$/.test(file)
          ? gzipSync(body)
          : null,
      };
      cache.set(file, asset);
    }
    res.setHeader("Content-Type", asset.type);
    res.setHeader("Cache-Control", "no-cache");
    if (asset.gzip && /gzip/.test(req.headers["accept-encoding"] || "")) {
      res.setHeader("Content-Encoding", "gzip");
      res.end(asset.gzip);
    } else res.end(asset.body);
  } catch {
    res.writeHead(404);
    res.end("Page unavailable");
  }
});
await new Promise((resolve) => server.listen(8091, "127.0.0.1", resolve));
let chrome;
const profileDir = path.join(
  output,
  "chrome-" + profile + "-" + label + "-" + Date.now(),
);
try {
  await fs.mkdir(profileDir, { recursive: true });
  chrome = await launch({
    userDataDir: profileDir,
    chromePath:
      process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    chromeFlags: [
      "--headless=new",
      "--enable-unsafe-swiftshader",
      "--no-first-run",
      "--no-default-browser-check",
    ],
  });
  const result = await lighthouse(
    "http://127.0.0.1:8091/",
    {
      port: chrome.port,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      pauseAfterLoadMs: 6000,
      pauseAfterFcpMs: 6000,
    },
    profile === "desktop" ? desktopConfig : undefined,
  );
  const prefix = path.join(output, profile + "-" + label);
  await fs.writeFile(prefix + ".json", result.report);
  await fs.writeFile(
    prefix + ".trace.json.gz",
    gzipSync(
      JSON.stringify(
        result.artifacts.Trace || result.artifacts.traces?.defaultPass,
      ),
    ),
  );
  const { lhr } = result;
  const trace = result.artifacts.Trace || result.artifacts.traces?.defaultPass;
  const sceneReady = (trace.traceEvents || []).filter(
    (event) => event.name === "qa:full-scene-ready",
  );
  if (!sceneReady.length)
    throw Error(
      "Benchmark invalid: full Three.js scene did not render within observation window",
    );
  const summary = {
    phase,
    profile,
    label,
    fullSceneRendered: true,
    lighthouseVersion: lhr.lighthouseVersion,
    userAgent: lhr.userAgent,
    settings: lhr.configSettings,
    environment: lhr.environment,
    scores: Object.fromEntries(
      Object.entries(lhr.categories).map(([key, value]) => [
        key,
        Math.round(value.score * 100),
      ]),
    ),
    metrics: Object.fromEntries(
      [
        "largest-contentful-paint",
        "total-blocking-time",
        "cumulative-layout-shift",
        "first-contentful-paint",
        "speed-index",
      ].map((key) => [key, lhr.audits[key].numericValue]),
    ),
    longTasks: lhr.audits["long-tasks"]?.details?.items,
  };
  await fs.writeFile(
    prefix + ".summary.json",
    JSON.stringify(summary, null, 2),
  );
  console.log(
    JSON.stringify({
      phase,
      profile,
      label,
      scores: summary.scores,
      metrics: summary.metrics,
    }),
  );
  if (process.argv.includes("--probe")) {
    const { chromium } = await import("playwright-core");
    const browser = await chromium.connectOverCDP(
      "http://localhost:" + chrome.port,
    );
    const page = browser
      .contexts()[0]
      .pages()
      .find((page) => page.url().includes("8091"));
    console.log(
      "PROBE",
      page?.url(),
      await page?.evaluate(() => ({
        backend: document.querySelector("#world")?.dataset.sceneBackend,
        memory: navigator.deviceMemory,
        workers: typeof Worker,
        offscreen: !!HTMLCanvasElement.prototype.transferControlToOffscreen,
        marks: performance
          .getEntriesByType("mark")
          .map((m) => ({ name: m.name, start: m.startTime })),
      })),
    );
    if (page) {
      page.on("console", (m) =>
        console.log("PROBE-CONSOLE", m.type(), m.text()),
      );
      page.on("pageerror", (e) => console.log("PROBE-ERROR", e.message));
      try {
        await page.waitForSelector(".three-ready", { timeout: 20000 });
        console.log(
          "PROBE-READY",
          await page.evaluate(() => ({
            backend: document.querySelector("#world").dataset.sceneBackend,
            marks: performance
              .getEntriesByType("mark")
              .map((m) => ({ name: m.name, start: m.startTime })),
          })),
        );
        await page.screenshot({
          path: "screenshots/lighthouse-scene-probe.png",
        });
      } catch (e) {
        console.log("PROBE-FAILED", e.message);
      }
    }
    await browser.close();
  }
} finally {
  if (chrome) {
    try {
      await chrome.kill();
    } catch (error) {
      console.warn("Temporary Chrome profile cleanup", error.code);
    }
  }
  if (
    path.dirname(profileDir) === output &&
    path.basename(profileDir).startsWith("chrome-")
  ) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fs
      .rm(profileDir, {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 200,
      })
      .catch((error) => console.warn("Profile cleanup pending", error.code));
  }
  await new Promise((resolve) => server.close(resolve));
}
