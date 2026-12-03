const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:8080";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const context = await browser.newContext();
  await context.addInitScript({ path: require.resolve("axe-core/axe.min.js") });
  const page = await context.newPage();
  const errors = [],
    results = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  const counter = await context.newPage();
  await counter.goto(base + "/demo.html?counter");
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 1000 });
    await counter.setViewportSize({ width, height: width < 600 ? 844 : 1000 });
    await page.goto(base + "/demo.html?table=08");
    await page.locator("#menu-search").fill("avocado");
    assert.equal(await page.locator(".dish").count(), 1);
    await page.locator("#menu-search").fill("no-such-dish");
    assert.equal(await page.locator(".dish").count(), 0);
    await page.locator('[data-action="clear-search"]').click();
    assert.equal(await page.locator(".dish").count(), 2);
    await page.locator('[data-add="bowl"]').click();
    await page.locator('[data-cart-add="bowl"]').click();
    assert.match(await page.locator(".basket").innerText(), /76.00/);
    await page.locator('[data-cart-remove="bowl"]').click();
    assert.match(await page.locator(".basket").innerText(), /38.00/);
    if (width < 800) {
      await page.locator('[data-action="review-order"]').click();
      assert.equal(
        await page.evaluate(() => document.activeElement.tagName),
        "H2",
      );
    }
    await page.locator('[data-method="Delivery"]').click();
    assert.match(page.url(), /mode=delivery/);
    assert(!page.url().includes("table="));
    await page.locator(".submit").click();
    assert.equal(await page.locator('[aria-invalid="true"]').count(), 3);
    assert.equal(
      await page
        .locator('[name="Name"]')
        .evaluate((el) => el === document.activeElement),
      true,
    );
    for (const n of ["Name", "Phone", "Address"])
      await page.locator('[name="' + n + '"]').fill("Sample " + n);
    await inspect("delivery", page, width);
    await page.locator(".submit").click();
    await page.locator(".confirmation-page").waitFor();
    await inspect("confirmation", page, width);
    await counter.locator('[data-view="orders"]').click();
    await inspect("counter", counter, width);
    await counter.locator('[data-status="New"]').click();
    assert.equal(await counter.locator(".counter-order").count(), 1);
    const next = counter.locator("[data-next]").first();
    await next.click();
    await page.waitForFunction(
      () =>
        document.querySelector(".ticket .status")?.textContent === "Preparing",
    );
    await counter.locator('[data-status="All"]').click();
    await counter.locator('[data-view="menu"]').click();
    await inspect("settings", counter, width);
    await counter.locator("#theme").selectOption("Midnight");
    await counter.locator('[data-available="pasta"]').uncheck();
    await page.locator("#again").click();
    await page.locator('.restaurant[style*="#283e58"]').waitFor();
    assert.equal(await page.locator('[data-add="pasta"]').count(), 0);
    await counter.locator('[data-available="pasta"]').check();
    await counter.locator("#theme").selectOption("Amber");
    await page.locator('[data-method="Table 08"]').click();
    assert.match(page.url(), /table=08/);
    await inspect("dine-in", page, width);
    await page.locator('[data-method="Pickup"]').click();
    assert(!page.url().includes("table="));
    await inspect("pickup", page, width);
  }
  async function inspect(name, p, width) {
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + name + " " + width,
    );
    const violations = await p.evaluate(async () =>
      (
        await axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
      ).violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({
          target: n.target,
          summary: n.failureSummary,
        })),
      })),
    );
    results.push({ name, width, violations });
    assert.deepEqual(violations, [], name + " accessibility " + width);
    if (width === 390 || width === 1440) {
      await p.evaluate(() => scrollTo(0, 0));
      await p.screenshot({
        path:
          "screenshots/refined-" +
          name +
          "-" +
          (width === 390 ? "mobile" : "desktop") +
          ".png",
        fullPage: true,
      });
    }
  }
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    "qa/refinement-results.json",
    JSON.stringify({ results, errors }, null, 2),
  );
  await browser.close();
  console.log(
    "PASS 30 responsive/accessibility views, search, cart, validation, methods, filters, live progress, availability and branding",
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
