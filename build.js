import { cp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { securityHeaders, metaPolicy } from "./security-headers.js";
const staging = process.argv.includes("--staging");
import { buildStagingWorker } from "./staging-worker.js";
const files = [
  "index.html",
  "demo.html",
  "styles.css",
  "studio.css",
  "brand.css",
  "product.css",
  "script.js",
  "three-scene.js",
  "scene-renderer.js",
  "demo.js",
  "demo-store.js",
  "product.js",
  "site-config.js",
];
for (const file of files.filter((f) => f.endsWith(".js")))
  execFileSync(process.execPath, ["--check", file]);
JSON.parse(await readFile("data/features.json", "utf8"));
await mkdir("dist", { recursive: true });
await rm("dist/server/index.js", { force: true });
for (const file of [...files, "assets", "data"])
  await cp(file, "dist/" + file, { recursive: true });
for (const page of ["index.html", "demo.html"]) {
  let html = await readFile("dist/" + page, "utf8");
  html = html.replace(
    "</head>",
    '<meta http-equiv="Content-Security-Policy" content="' +
      metaPolicy +
      '">' +
      (staging ? '<meta name="robots" content="noindex, nofollow">' : "") +
      "</head>",
  );
  if (staging)
    html = html
      .replace(
        "<body>",
        '<body><div class="staging-label" role="note">Staging review / Sample orders only</div>',
      )
      .replace(
        '<body class="demo-page">',
        '<body class="demo-page"><div class="staging-label" role="note">Staging review / Sample orders only</div>',
      );
  await writeFile("dist/" + page, html);
}
const headers = {
  ...securityHeaders,
  ...(staging ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
};
await writeFile(
  "dist/_headers",
  "/*\n" +
    Object.entries(headers)
      .map(([name, value]) => "  " + name + ": " + value)
      .join("\n") +
    "\n",
);
await writeFile(
  "dist/robots.txt",
  staging
    ? "User-agent: *\nDisallow: /\n"
    : "User-agent: *\nAllow: /\nDisallow: /demo.html\n",
);
if (staging)
  await buildStagingWorker("dist", headers, [
    ...files,
    "assets",
    "data",
    "robots.txt",
  ]);
console.log((staging ? "Staging" : "Production") + " files built in dist");
