import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

/** Emit a self-contained staging Worker because Sites static hosting ignores _headers.
 * Only the explicit public build files are embedded. No application data or credentials
 * enter the bundle. The normal static build remains available for the final host.
 */
export async function buildStagingWorker(directory, headers, publicPaths) {
  const assets = {};
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".jpg": "image/jpeg",
 ".webp":"image/webp", ".avif":"image/avif", ".bin":"application/octet-stream", ".woff2":"font/woff2",
    ".png": "image/png",
    ".ttf": "font/ttf",
    ".txt": "text/plain; charset=utf-8",
  };
  async function add(relative) {
    const location = path.join(directory, relative);
    const entries = await readdir(location, { withFileTypes: true }).catch(
      () => null,
    );
    if (entries) {
      for (const entry of entries)
        if (entry.isFile() || entry.isDirectory())
          await add(path.posix.join(relative, entry.name));
      return;
    }
    const bytes = await readFile(location);
    assets["/" + relative] = {
      body: bytes.toString("base64"),
      type: mime[path.extname(relative)] || "application/octet-stream",
      etag: '"' + createHash("sha256").update(bytes).digest("hex") + '"',
    };
  }
  for (const file of publicPaths) await add(file);
  const source = `const assets=${JSON.stringify(assets)};
const policy=${JSON.stringify(headers)};
export default {
 async fetch(request){
  const headers=new Headers(policy);
  if(!["GET","HEAD"].includes(request.method)){
   headers.set("Allow","GET, HEAD");
   return new Response("Method unavailable",{status:405,headers});
  }
  let pathname;
  try{pathname=decodeURIComponent(new URL(request.url).pathname)}catch{
   return new Response("Invalid URL",{status:400,headers});
  }
  const parts=pathname.split(/[\\\\/]/);
  if(parts.some(part=>part.startsWith(".")||part==="node_modules")||/[:\\0]/.test(pathname)){
   return new Response("Page unavailable",{status:404,headers});
  }
  let name=pathname==="/" ? "/index.html" : pathname;
  if(!assets[name] && !name.split("/").at(-1).includes("."))name+=".html";
  const asset=assets[name];
  if(!asset)return new Response("Page unavailable",{status:404,headers});
  headers.set("Content-Type",asset.type);
  headers.set("Cache-Control","private, max-age=0, must-revalidate");
  headers.set("ETag",asset.etag);
  if(request.headers.get("If-None-Match")===asset.etag)return new Response(null,{status:304,headers});
  const bytes=Uint8Array.from(atob(asset.body),character=>character.charCodeAt(0));
  return new Response(request.method==="HEAD"?null:bytes,{headers});
 }
};`;
  await mkdir(path.join(directory, "server"), { recursive: true });
  await writeFile(path.join(directory, "server/index.js"), source);
}
