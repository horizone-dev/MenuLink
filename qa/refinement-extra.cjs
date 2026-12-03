const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" }),
    context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
  await context.addInitScript({ path: require.resolve("axe-core/axe.min.js") });
  const guest = await context.newPage(),
    counter = await context.newPage();
  await guest.goto("http://127.0.0.1:8080/demo.html?table=08");
  await counter.goto("http://127.0.0.1:8080/demo.html?counter&view=menu");
  const results = [];
  for (const [theme, color] of Object.entries({
    Amber: "rgb(168, 70, 32)",
    Forest: "rgb(35, 85, 65)",
    Terracotta: "rgb(153, 74, 50)",
    Midnight: "rgb(40, 62, 88)",
  })) {
    await counter.locator("#theme").selectOption(theme);
    await guest.waitForFunction(
      (color) =>
        getComputedStyle(document.querySelector('[data-cat="All"]'))
          .backgroundColor === color,
      color,
    );
    const violations = await guest.evaluate(async () =>
      (await axe.run()).violations.map((v) => ({
        id: v.id,
        targets: v.nodes.map((n) => n.target),
      })),
    );
    assert.deepEqual(violations, []);
    results.push({ theme, visibleColor: color, violations });
  }
  await counter.locator("#theme").selectOption("Amber");
  await counter.locator('[data-available="bowl"]').uncheck();
  await counter.locator('[data-available="pasta"]').uncheck();
  await guest
    .locator(".ui-empty h3")
    .filter({ hasText: "Menu currently unavailable" })
    .waitFor();
  await counter.locator('[data-available="bowl"]').check();
  await counter.locator('[data-available="pasta"]').check();
  await guest.locator('[data-add="bowl"]').click();
  await guest.evaluate(() => {
    document.querySelector("#order").requestSubmit();
    document.querySelector("#order")?.requestSubmit();
  });
  await guest.locator(".confirmation-page").waitFor();
  await counter.locator('[data-view="orders"]').click();
  assert.equal(await counter.locator(".ticket").count(), 1);
  const eraser = await context.newPage();
  await eraser.goto("http://127.0.0.1:8080/demo.html");
  await eraser.evaluate(() => localStorage.clear());
  await eraser.close();
  await counter
    .locator(".ui-empty h3")
    .filter({ hasText: "Ready for the first order" })
    .waitFor();
  await guest.locator(".guest-restaurant").waitFor();
  await guest.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await guest
      .locator(".ui-button")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration),
    "0s",
  );
  fs.writeFileSync(
    "qa/refinement-extra-results.json",
    JSON.stringify(
      {
        results,
        checks: [
          "Empty menu recovery",
          "Duplicate submit guarded",
          "Storage clear updates both tabs",
          "Reduced motion",
        ],
      },
      null,
      2,
    ),
  );
  await browser.close();
  console.log(
    "PASS all branding colours visibly applied, axe full rules, empty states, duplicate submit, storage clearing and reduced motion",
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
