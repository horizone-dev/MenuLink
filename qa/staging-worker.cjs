const assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const worker = (await import("../dist/server/index.js")).default;
  for (const route of [
    "/",
    "/demo",
    "/demo.html?table=08",
    "/demo.html?mode=delivery",
    "/demo.html?counter",
    "/assets/three.module.js",
    "/assets/dm-sans-bold.ttf",
    "/data/features.json",
    "/robots.txt",
  ]) {
    const response = await worker.fetch(
      new Request("https://staging.invalid" + route),
    );
    assert.equal(response.status, 200, route);
    for (const header of [
      "content-security-policy",
      "x-content-type-options",
      "referrer-policy",
      "permissions-policy",
      "x-robots-tag",
    ])
      assert(response.headers.has(header), header);
  }
  const home = await worker.fetch(new Request("https://staging.invalid/"));
  assert((await home.text()).includes("staging-label"));
  const etag = home.headers.get("etag");
  assert.equal(
    (
      await worker.fetch(
        new Request("https://staging.invalid/", {
          headers: { "If-None-Match": etag },
        }),
      )
    ).status,
    304,
  );
  assert.equal(
    (
      await worker.fetch(
        new Request("https://staging.invalid/", { method: "HEAD" }),
      )
    ).body,
    null,
  );
  assert.equal(
    (
      await worker.fetch(
        new Request("https://staging.invalid/", { method: "POST" }),
      )
    ).status,
    405,
  );
  for (const route of [
    "/.git/config",
    "/.openai/hosting.json",
    "/server/index.js",
    "/%2e%2e%5cpackage.json",
  ]) {
    assert.equal(
      (await worker.fetch(new Request("https://staging.invalid" + route)))
        .status,
      404,
    );
  }
  const report = {
    status: "passed",
    checks: [
      "Public routes and types",
      "All response policies",
      "Staging noindex",
      "Conditional requests",
      "HEAD and method handling",
      "Only allowlisted public files served",
    ],
  };
  fs.writeFileSync(
    "qa/staging-worker-results.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
