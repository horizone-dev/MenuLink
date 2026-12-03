const { chromium } = require("playwright-core");
const assert = require("assert");
(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  const c = await b.newContext();
  const p = await c.newPage();
  let errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  for (const w of [360, 390, 768, 1440]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(200);
    console.log(
      "width",
      w,
      await p.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        wide: [...document.querySelectorAll("body *")]
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
          .map((e) => e.className)
          .slice(0, 8),
      })),
    );
    await p.screenshot({ path: "screenshots/qa-" + w + ".png" });
  }
  const counter = await c.newPage();
  await counter.goto("http://127.0.0.1:8080/demo.html?counter");
  await counter.locator("#sound").click();
  console.log("sound enabled");
  for (const mode of ["Table 08", "Pickup", "Delivery"]) {
    console.log("ordering", mode);
    await p.goto(
      "http://127.0.0.1:8080/demo.html" +
        (mode === "Table 08" ? "?table=08" : ""),
    );
    if (mode === "Delivery")
      await p.locator('[data-method="Delivery"]').click();
    await p.locator('[data-cat="Pasta"]').click();
    assert.equal(await p.locator(".dish").count(), 1);
    await p.locator('[data-cat="All"]').click();
    await p.locator('[data-add="bowl"]').click();
    await p.locator('[data-add="bowl"]').click();
    await p.locator('[data-remove="bowl"]').click();
    await p.locator('[data-add="pasta"]').click();
    assert((await p.locator(".basket").innerText()).includes("84.00"));
    if (mode === "Delivery") {
      for (const n of ["Name", "Phone", "Address"])
        await p
          .locator('[name="' + n + '"]')
          .fill(n === "Phone" ? "0501234567" : "Sample " + n);
    }
    console.log("submit");
    await p.locator(".submit").click();
    await p.waitForTimeout(100);
    assert((await p.locator(".ticket").innerText()).includes(mode));
  }
  assert.equal(await counter.locator(".ticket").count(), 3);
  await counter.locator("[data-next]").first().click();
  assert(
    (await counter.locator(".ticket").first().innerText()).includes(
      "Preparing",
    ),
  );
  await counter.locator("[data-next]").first().click();
  assert(
    (await counter.locator(".ticket").first().innerText()).includes("Complete"),
  );
  await counter.locator('[data-view="menu"]').click();
  await counter.locator("#theme").selectOption("Terracotta");
  await p.goto("http://127.0.0.1:8080/demo.html");
  assert(
    (await p.locator(".restaurant").getAttribute("style")).includes("#994a32"),
  );
  await counter.locator('[data-available="bowl"]').uncheck();
  await p.waitForTimeout(150);
  assert.equal(await p.locator('[data-add="bowl"]').count(), 0);
  await counter.locator('[data-available="bowl"]').check();
  await counter.locator("#theme").selectOption("Forest");
  console.log(
    "PASS orders, categories, totals, counter, branding, availability; errors",
    errors,
  );
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
