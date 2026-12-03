const { chromium } = require("playwright");
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:8080";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const context = await browser.newContext(),
      page = await context.newPage();
    await page.addInitScript(() => {
      window.policyViolations = [];
      document.addEventListener("securitypolicyviolation", (e) =>
        window.policyViolations.push(e.effectiveDirective),
      );
    });
    const response = await page.goto(base + "/demo.html?counter");
    const headers = response.headers();
    for (const name of [
      "content-security-policy",
      "x-content-type-options",
      "referrer-policy",
      "permissions-policy",
    ])
      assert(headers[name], name + " missing");
    assert.equal(headers["x-content-type-options"], "nosniff");
    await page.evaluate(() => {
      const script = document.createElement("script");
      script.textContent = "window.inlineAttack=true";
      document.body.append(script);
    });
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => window.inlineAttack), undefined);
    assert(
      (await page.evaluate(() => window.policyViolations)).some((v) =>
        v.startsWith("script-src"),
      ),
    );
    await page.evaluate(async () => {
      try {
        await fetch("https://example.invalid/security-check");
      } catch {}
    });
    await page.waitForTimeout(100);
    assert(
      (await page.evaluate(() => window.policyViolations)).includes(
        "connect-src",
      ),
    );
    await page.evaluate(() => {
      localStorage.setItem(
        "menulink.sample.v1.order.nullitem",
        JSON.stringify({
          id: "nullitem",
          time: Date.now(),
          mode: "Table 08",
          status: "New",
          items: [null],
        }),
      );
      localStorage.setItem(
        "menulink.sample.v1.order.injected",
        JSON.stringify({
          id: "injected",
          time: Date.now(),
          mode: "Table 08",
          status: "New",
          items: [
            {
              id: "bowl",
              name: '<img src=x onerror="window.xss=1">',
              price: 38,
              qty: 1,
            },
          ],
        }),
      );
      localStorage.setItem(
        "menulink.sample.v1.order.deliverytest",
        JSON.stringify({
          id: "deliverytest",
          time: Date.now(),
          mode: "Delivery",
          status: "New",
          items: [{ id: "bowl", name: "Garden Bowl", price: 38, qty: 1 }],
          delivery: {
            Name: '<img src=x onerror="window.xss=1">',
            Phone: "Sample phone",
            Address: "Sample address",
          },
        }),
      );
    });
    await page.evaluate(() => {
      const sample = JSON.parse(
        localStorage.getItem("menulink.sample.v1.order.deliverytest"),
      );
      sample.id = "badtime";
      sample.time = 1e300;
      localStorage.setItem(
        "menulink.sample.v1.order.badtime",
        JSON.stringify(sample),
      );
    });
    await page.reload();
    assert.equal(await page.locator(".ticket").count(), 1);
    assert.equal(await page.evaluate(() => window.xss), undefined);
    assert((await page.locator(".customer").innerText()).includes("<img"));
    await page.evaluate(() =>
      localStorage.setItem("menulink.sample.v1.settings", "null"),
    );
    await page.goto(base + "/demo.html");
    assert.equal(await page.locator(".dish").count(), 2);
    await page.evaluate(() => {
      Storage.prototype.setItem = function () {
        throw new DOMException("Blocked", "SecurityError");
      };
      Storage.prototype.getItem = function () {
        throw new DOMException("Blocked", "SecurityError");
      };
    });
    await page.reload(); // Overrides are deliberately reapplied without navigating away.
    await page.evaluate(() => {
      Storage.prototype.setItem = function () {
        throw new DOMException("Blocked", "SecurityError");
      };
      Storage.prototype.getItem = function () {
        throw new DOMException("Blocked", "SecurityError");
      };
    });
    await page.locator('[data-add="bowl"]').click();
    await page.locator(".submit").click();
    assert((await page.locator(".ticket").innerText()).includes("38.00"));
    assert(
      (await page.locator("#demo-notice").innerText()).includes(
        "storage is unavailable",
      ),
    );
    for (const route of [
      "/.git/config",
      "/.openai/hosting.json",
      "/node_modules/three/package.json",
      "/%2e%2e%5cpackage.json",
    ]) {
      const r = await context.request.get(base + route);
      assert([403, 404].includes(r.status()), route + " exposed");
    }
    assert.equal(
      (await context.request.post(base + "/demo.html")).status(),
      405,
    );
    const js = await context.request.get(base + "/demo.js");
    assert(js.headers()["content-type"].includes("javascript"));
    assert((await page.content()).includes("noindex"));
    const results = {
      status: "passed",
      headers: Object.keys(headers).filter((k) =>
        [
          "content-security-policy",
          "x-content-type-options",
          "referrer-policy",
          "permissions-policy",
        ].includes(k),
      ),
      checks: [
        "Inline script blocked",
        "External connection blocked",
        "Malformed persisted items rejected",
        "Stored HTML displayed as text",
        "Blocked storage retains sample checkout in memory",
        "Private files and traversal denied",
        "Unsupported POST rejected",
        "JavaScript MIME correct",
        "Staging noindex present",
      ],
    };
    fs.writeFileSync(
      "qa/security-results.json",
      JSON.stringify(results, null, 2),
    );
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
