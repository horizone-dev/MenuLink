import {
  cp,
  mkdir,
  readFile,
  writeFile,
  rm,
  lstat,
  realpath,
} from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { build, transform } from "esbuild";
import { securityHeaders, metaPolicy } from "./security-headers.js";
import { buildStagingWorker } from "./staging-worker.js";
const staging = process.argv.includes("--staging");
const scripts = [
  "script.js",
  "three-scene.js",
  "scene-renderer.js",
  "scene-backend.js",
  "scene-graphics.js",
  "scene-layout.js",
  "scene-worker.js",
  "qr-code.js",
  "qr-worker.js",
  "demo.js",
  "demo-ui.js",
  "demo-components.js",
  "demo-store.js",
  "product.js",
  "site-config.js",
];
const styles = [
  "styles.css",
  "studio.css",
  "brand.css",
  "product.css",
  "demo.css",
];
const files = ["index.html", "demo.html", ...styles, ...scripts];
for (const file of scripts) execFileSync(process.execPath, ["--check", file]);
JSON.parse(await readFile("data/features.json", "utf8"));

// Only remove the verified, generated dist directory inside this checkout.
const project = await realpath(import.meta.dirname),
  output = path.resolve(project, "dist");
if (path.dirname(output) !== project || path.basename(output) !== "dist")
  throw Error("Invalid build output");
if ((await lstat(output).catch(() => null))?.isSymbolicLink())
  throw Error("Build output cannot be a symlink");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of ["index.html", "demo.html", "assets", "data"])
  await cp(file, path.join(output, file), { recursive: true });
const bundle = await build({
  entryPoints: scripts,
  bundle: true,
  format: "esm",
  splitting: true,
  outdir: output,
  entryNames: "[name]",
  chunkNames: "chunks/[name]-[hash]",
  minify: true,
  metafile: true,
  target: ["chrome109", "safari16.4", "firefox115"],
  legalComments: "linked",
});
await mkdir("qa", { recursive: true });
await writeFile("qa/bundle-metafile.json", JSON.stringify(bundle.metafile));
for (const file of styles) {
  const css = await transform(await readFile(file, "utf8"), {
    loader: "css",
    minify: true,
    target: ["chrome109", "safari16.4", "firefox115"],
  });
  await writeFile(path.join(output, file), css.code);
}
for (const page of ["index.html", "demo.html"]) {
  let html = await readFile(path.join(output, page), "utf8");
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
  await writeFile(path.join(output, page), html);
}
const headers = {
  ...securityHeaders,
  ...(staging ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
};
await writeFile(
  path.join(output, "_headers"),
  "/*\n" +
    Object.entries(headers)
      .map(([name, value]) => "  " + name + ": " + value)
      .join("\n") +
    "\n",
);
await writeFile(
  path.join(output, "robots.txt"),
  staging
    ? "User-agent: *\nDisallow: /\n"
    : "User-agent: *\nAllow: /\nDisallow: /demo.html\n",
);
if (staging)
  await buildStagingWorker(output, headers, [
    ...files,
    "assets",
    "data",
    "chunks",
    "robots.txt",
  ]);
console.log((staging ? "Staging" : "Production") + " files built in dist");
