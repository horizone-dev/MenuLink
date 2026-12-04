/** Production packaging only. The approved application and staging are never edited. */
import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import sharp from "sharp";
import { securityHeaders } from "../../security-headers.js";
const project = path.resolve(import.meta.dirname, "../..");
const freeze = JSON.parse(
  (
    await fs.readFile(new URL("./FREEZE.json", import.meta.url), "utf8")
  ).replace(/^\uFEFF/, ""),
);
const args = process.argv.slice(2);
function option(name) {
  const i = args.indexOf(name);
  if (i < 0) return null;
  if (!args[i + 1] || args[i + 1].startsWith("--"))
    throw Error("Missing " + name);
  return args[i + 1];
}
for (let i = 0; i < args.length; i += 2)
  if (!["--origin", "--out"].includes(args[i]))
    throw Error("Unknown option " + args[i]);
const target = JSON.parse(await fs.readFile(new URL('./TARGET.json', import.meta.url), 'utf8'));
let origin = null;
const originArgument = option('--origin') || target.canonicalOrigin;
if (originArgument) {
  const u = new URL(originArgument);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    u.pathname !== "/" ||
    u.search ||
    u.hash ||
    !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname)
  )
    throw Error(
      "--origin must be a final HTTPS domain, with no path, credentials, port or query.",
    );
  if (target.protectedOrigins.some(value => new URL(value).hostname === u.hostname)) throw Error("Refusing to package the protected operational application hostname.");
  origin = u.origin;
}
const git = (...args) =>
  execFileSync("git", args, { cwd: project, encoding: "utf8" }).trim();
if (git("rev-parse", "HEAD") !== freeze.approved_commit)
  throw Error(
    "HEAD differs from the approved frozen commit. Review the freeze before packaging.",
  );
execFileSync("git", ["diff", "--exit-code", freeze.approved_commit, "--"], {
  cwd: project,
  stdio: "pipe",
});
const output = path.resolve(
  option("--out") ||
    path.join(
      project,
      "..",
      "menulink-hostinger-" +
        freeze.approved_commit.slice(0, 12) +
        (origin ? "-" + new URL(origin).hostname : "-domain-pending"),
    ),
);
if (output === project || output.startsWith(project + path.sep))
  throw Error("Keep release outputs outside the source checkout.");
try {
  await fs.access(output);
  throw Error(
    "Release output exists. Choose a new --out path; frozen packages are never overwritten.",
  );
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
await fs.mkdir(output, { recursive: true });
execFileSync(process.execPath, ["build.js"], {
  cwd: project,
  stdio: "inherit",
});
const upload = path.join(output, "upload");
await fs.mkdir(upload);
for (const entry of await fs.readdir(path.join(project, "dist"), {
  withFileTypes: true,
})) {
  if (entry.name === "_headers" || entry.name === "server") continue;
  await fs.cp(
    path.join(project, "dist", entry.name),
    path.join(upload, entry.name),
    { recursive: true },
  );
}
// Social preview derivative of the existing artwork, without touching original assets.
await sharp(path.join(upload, "assets/og-cover.svg"))
  .png()
  .toFile(path.join(upload, "assets/og-cover.png"));
let home = await fs.readFile(path.join(upload, "index.html"), "utf8");
if (/class="staging-label"|name="robots"[^>]*noindex/.test(home))
  throw Error("Staging homepage detected in production package.");
home = home.replace(
  'content="./assets/og-cover.svg"',
  'content="' + (origin || ".") + '/assets/og-cover.png"',
);
if (origin) {
  home = home.replace(
    "</head>",
    '<link rel="canonical" href="' +
      origin +
      '/"><meta property="og:url" content="' +
      origin +
      '/"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"></head>',
  );
  await fs.writeFile(
    path.join(upload, "sitemap.xml"),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
      origin +
      "/</loc></url></urlset>\n",
  );
}
await fs.writeFile(path.join(upload, "index.html"), home);
// Crawlers must reach demo noindex directives. Only the homepage belongs in the sitemap.
await fs.writeFile(
  path.join(upload, "robots.txt"),
  "User-agent: *\nAllow: /\n" +
    (origin ? "Sitemap: " + origin + "/sitemap.xml\n" : ""),
);
const canonical = origin
  ? `
# Activate only after SSL covers the canonical domain and its alternate hostname.
RewriteCond %{REQUEST_URI} !^/\\.well-known/acme-challenge/ [NC]
RewriteCond %{HTTPS} !=on [OR]
RewriteCond %{HTTP_HOST} !^${new URL(origin).hostname.replace(/\./g, "\\.")}$ [NC]
RewriteRule ^ ${origin}%{REQUEST_URI} [R=301,L,NE]
`
  : "# Final domain not supplied. Enable Force HTTPS in hPanel after SSL is active.\n# Repackage with --origin for an exact canonical-host redirect and sitemap.\n";
const headers = Object.entries(securityHeaders)
  .map(([name, value]) => "  Header always set " + name + ' "' + value + '"')
  .join("\n");
const htaccess = `# MenuLink frozen production adapter. Apache 2.4 / Hostinger LiteSpeed.
# Upload this hidden file with the entire release. Not a Node.js or WordPress app.
Options -Indexes -MultiViews
DirectoryIndex index.html
AddType application/javascript .js
AddType image/avif .avif
AddType image/webp .webp
AddType image/svg+xml .svg
AddType application/octet-stream .bin
AddType font/ttf .ttf
AddType font/woff2 .woff2

<IfModule mod_rewrite.c>
RewriteEngine On
${canonical}
# Block private/config paths, while allowing certificate validation.
RewriteRule (^|/)(?!\\.well-known(?:/|$))\\. - [F,L]
RewriteRule ^(?:node_modules|deployment|qa|screenshots|vendor|server)(?:/|$) - [F,L,NC]
RewriteCond %{REQUEST_METHOD} !^(GET|HEAD)$ [NC]
RewriteRule ^ - [R=405,L]
# Preserve the staging /demo alias, query parameters and the real .html routes.
RewriteRule ^demo/?$ /demo.html [R=301,L,NE]
# Remove duplicate homepage URLs without treating unknown routes as the homepage.
RewriteCond %{THE_REQUEST} \\s/+index\\.html(?:[?\\s]) [NC]
RewriteRule ^index\\.html$ / [R=301,L,NE]
</IfModule>

<FilesMatch "(?i)(^package(?:-lock)?\\.json$|\\.(?:env|ini|log|sql|bak|zip|tar|gz|php|phtml|phar|sh|ps1|map)$)">
  Require all denied
</FilesMatch>
<IfModule mod_headers.c>
${headers}
  Header always set Allow "GET, HEAD"
  Header set Cache-Control "no-cache, must-revalidate"
  <FilesMatch "(?i)\\.(?:avif|webp|jpe?g|png|svg|ttf|woff2?|bin)$">
    Header set Cache-Control "public, max-age=3600"
  </FilesMatch>
  <FilesMatch "^chunk-[A-Za-z0-9_-]+\\.js$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
  <Files "demo.html">
    Header always set X-Robots-Tag "noindex, follow"
  </Files>
</IfModule>
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css text/plain application/javascript text/javascript application/json image/svg+xml
</IfModule>
`;
await fs.writeFile(path.join(upload, ".htaccess"), htaccess);
// Verify copied application bytes against the exact production build.
for (const entry of await fs.readdir(path.join(project, "dist"), {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue;
  const source = path.join(entry.parentPath, entry.name);
  const relative = path.relative(path.join(project, "dist"), source);
  if (
    ["index.html", "robots.txt", "_headers"].includes(relative) ||
    relative.startsWith("server" + path.sep)
  )
    continue;
  const expected = await fs.readFile(source),
    actual = await fs.readFile(path.join(upload, relative));
  if (!expected.equals(actual))
    throw Error("Frozen application payload differs: " + relative);
}
if (!home.includes('content="' + (origin || ".") + '/assets/og-cover.png"'))
  throw Error("Social image metadata missing.");
if (origin && !home.includes('<link rel="canonical" href="' + origin + '/">'))
  throw Error("Canonical metadata missing.");
const demo = await fs.readFile(path.join(upload, "demo.html"), "utf8");
if (!/name="robots" content="noindex"/.test(demo))
  throw Error("Demo noindex missing.");
await fs.mkdir(path.join(output, "documentation"));
for (const f of [
  "DEPLOYMENT.txt",
  "ROLLBACK.txt",
  "RELEASE_CHECKS.txt",
  "FREEZE.json",
  "verify-upload.ps1",
  "TARGET.json",
])
  await fs.copyFile(
    path.join(import.meta.dirname, f),
    path.join(output, "documentation", f),
  );
execFileSync(
  "git",
  [
    "archive",
    "--format=zip",
    "--output=" +
      path.join(
        output,
        "frozen-source-" + freeze.approved_commit.slice(0, 12) + ".zip",
      ),
    freeze.approved_commit,
  ],
  { cwd: project },
);
const sha = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
async function walk(dir, base = dir) {
  let files = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(file, base)));
    else
      files.push({
        path: path.relative(base, file).split(path.sep).join("/"),
        bytes: (await fs.stat(file)).size,
        sha256: sha(await fs.readFile(file)),
      });
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}
await fs.mkdir(path.join(output, "release-tools"));
await fs.cp(import.meta.dirname,path.join(output,"release-tools","hostinger"),{recursive:true});
const inventory = await walk(upload);
const release = {
  applicationPayloadHashVerified: true,
  approvedCommit: freeze.approved_commit,
  preparedAt: new Date().toISOString(),
  canonicalOrigin: origin,
  protectedOrigins: target.protectedOrigins,
  status: origin
    ? "prepared; hosting activation pending"
    : "prepared; final domain configuration pending",
  applicationSourceUnchanged: true,
  files: inventory,
  hostingChanges: [
    "Apache/LiteSpeed .htaccess",
    "Production robots.txt",
    "PNG derivative of existing social artwork",
    ...(origin
      ? [
          "Canonical URL, og:url and absolute social image URL",
          "Homepage sitemap",
        ]
      : []),
  ],
  remaining: [
    "Actual Hostinger account/plan, DNS target and SSL activation verification",
    "Live response headers, compression, redirects and MIME verification",
    "Physical device checks listed in RELEASE_CHECKS.txt",
  ],
};
await fs.writeFile(
  path.join(output, "RELEASE-MANIFEST.json"),
  JSON.stringify(release, null, 2) + "\n",
);
execFileSync(
  "powershell.exe",
  [
    "-NoProfile",
    "-NonInteractive",
    "-File",
    path.join(import.meta.dirname, "create-upload.ps1"),
    "-SourceDirectory", upload,
    "-DestinationZip", path.join(output, "UPLOAD-CONTENTS-TO-PUBLIC_HTML.zip"),
  ],
  {
    cwd: project,
    env: {
      ...process.env,
      MENULINK_RELEASE_UPLOAD: upload,
      MENULINK_RELEASE_ZIP: path.join(
        output,
        "UPLOAD-CONTENTS-TO-PUBLIC_HTML.zip",
      ),
    },
    stdio: "inherit",
  },
);
execFileSync(
  "powershell.exe",
  [
    "-NoProfile",
    "-NonInteractive",
    "-File",
    path.join(import.meta.dirname, "verify-upload.ps1"),
    "-ReleaseDirectory",
    output,
  ],
  { cwd: project, stdio: "inherit" },
);
const archives = await Promise.all(
  (await fs.readdir(output))
    .filter((f) => f.endsWith(".zip"))
    .map(async (f) => sha(await fs.readFile(path.join(output, f))) + "  " + f),
);
await fs.writeFile(
  path.join(output, "SHA256SUMS.txt"),
  archives.join("\n") + "\n",
);
console.log(
  JSON.stringify(
    {
      output,
      approvedCommit: freeze.approved_commit,
      origin,
      files: inventory.length,
      status: release.status,
    },
    null,
    2,
  ),
);
