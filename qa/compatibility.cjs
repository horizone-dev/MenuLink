const { chromium, firefox, webkit } = require("playwright");
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:8080";
(async () => {
  const results = [];
  for (const [name, type, launch] of [
    [
      "Chrome",
      chromium,
      { channel: "chrome", args: ["--enable-unsafe-swiftshader"] },
    ],
    [
      "Edge",
      chromium,
      { channel: "msedge", args: ["--enable-unsafe-swiftshader"] },
    ],
    ["Firefox", firefox, {}],
    ["WebKit", webkit, {}],
  ]) {
    if (process.env.BROWSER && process.env.BROWSER !== name) continue;
    const browser = await type.launch(launch);
    try {
      console.log("Testing", name);
      const context = await browser.newContext();
      context.setDefaultTimeout(15000);
      await context.addInitScript({
        path: require.resolve("axe-core/axe.min.js"),
      });
      const page = await context.newPage(),
        errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      for (const width of [360, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(base, { waitUntil: "networkidle" });
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "overflow at " + width,
        );
        await page.locator('button[data-step="4"]').click();
        assert((await page.locator("#inbox").innerText()).includes("76.00"));
        if (width === 390)
          await page.screenshot({
            path: "screenshots/preprod-" + name.toLowerCase() + ".png",
          });
      }
      const renderer = (await page.locator(".three-ready").count())
        ? "WebGL + CSS3D"
        : "DOM fallback";
      const findings = await page.evaluate(async () =>
        (
          await axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          })
        ).violations.map((v) => v.id),
      );
      assert.deepEqual(findings, [], "Accessibility");
      console.log(name, "viewport and accessibility passed");
      const counter = await context.newPage();
      await counter.goto(base + "/demo.html?counter");
      await counter.evaluate(() => {
        window.tones = 0;
        const Audio = window.AudioContext || window.webkitAudioContext;
        window.audioSupported = Boolean(Audio);
        if (!Audio) return;
        const create = Audio.prototype.createOscillator;
        Audio.prototype.createOscillator = function () {
          const oscillator = create.call(this);
          const start = oscillator.start.bind(oscillator);
          oscillator.start = (...args) => {
            window.tones++;
            return start(...args);
          };
          return oscillator;
        };
      });
      const audioSupported = await counter.evaluate(
        () => window.audioSupported,
      );
      await counter.locator("#sound").click();
      if (!audioSupported)
        assert(
          (await counter.locator("#demo-notice").innerText()).includes(
            "Sound could not start",
          ),
        );
      for (const mode of ["Table 08", "Pickup", "Delivery"]) {
        console.log(name, mode);
        await page.goto(
          base +
            "/demo.html" +
            (mode === "Table 08"
              ? "?table=08"
              : mode === "Delivery"
                ? "?mode=delivery"
                : ""),
        );
        assert.equal(
          await page.locator("#mode").count(),
          mode === "Table 08" ? 0 : 1,
        );
        if (mode === "Delivery")
          assert.equal(await page.locator("#mode").inputValue(), "Delivery");
        await page.locator('[data-cat="Pasta"]').click();
        assert.equal(await page.locator(".dish").count(), 1);
        await page.locator('[data-cat="All"]').click();
        await page.locator('[data-add="bowl"]').click();
        await page.locator('[data-add="bowl"]').click();
        await page.locator('[data-remove="bowl"]').click();
        await page.locator('[data-add="pasta"]').click();
        assert((await page.locator(".basket").innerText()).includes("84.00"));
        if (mode === "Delivery") {
          await page.locator(".submit").click();
          assert.equal(await page.locator(".ticket").count(), 0);
          for (const [field, value] of Object.entries({
            Name: "Sample Guest",
            Phone: "0501234567",
            Address: "Sample address",
          }))
            await page.locator('[name="' + field + '"]').fill(value);
        }
        await page.locator(".submit").click();
        assert((await page.locator(".ticket").innerText()).includes(mode));
      }
      if (audioSupported)
        await counter.waitForFunction(
          () => window.tones >= 4,
          {},
          { timeout: 5000 },
        );
      assert.equal(await counter.locator(".ticket").count(), 3);
      await counter.locator("[data-next]").first().click();
      assert(
        (await counter.locator(".ticket").first().innerText()).includes(
          "Preparing",
        ),
      );
      await counter.locator("[data-next]").first().click();
      assert(
        (await counter.locator(".ticket").first().innerText()).includes(
          "Complete",
        ),
      );
      await counter.locator("#theme").selectOption("Terracotta");
      await page.goto(base + "/demo.html");
      assert(
        (await page.locator(".restaurant").getAttribute("style")).includes(
          "#994a32",
        ),
      );
      await counter.locator('[data-available="bowl"]').uncheck();
      await page.waitForTimeout(150);
      assert.equal(await page.locator('[data-add="bowl"]').count(), 0);
      await page.goto(base);
      await page.locator("#contact-name").fill("Sample Guest");
      await page.locator("#contact-restaurant").fill("Sample Restaurant");
      await page.locator("#contact-email").fill("guest@example.com");
      await page.evaluate(
        () => (window.open = (url) => (window.prepared = url)),
      );
      for (const intent of [
        "Book a demo",
        "Request a quotation",
        "Contact the team",
      ]) {
        await page.locator("#intent").selectOption(intent);
        await page.locator(".contact-submit").click();
        assert(
          (await page.evaluate(() => window.prepared)).startsWith(
            "https://wa.me/971588851680?text=",
          ),
        );
      }
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.reload();
      assert.equal(await page.locator("#pause").innerText(), "Play");
      assert.deepEqual(errors, []);
      console.log(name, "all checks passed");
      results.push({
        browser: name,
        version: browser.version(),
        renderer,
        widths: [360, 390, 768, 1024, 1440],
        orders: ["dine-in", "pickup", "delivery"],
        notification: audioSupported
          ? "Enabled audio oscillators verified"
          : "Audio API unavailable in this test engine; graceful message verified",
        accessibility: findings,
        errors,
        status: "passed",
      });
      fs.writeFileSync(
        "qa/compatibility-" + name.toLowerCase() + ".json",
        JSON.stringify(results.at(-1), null, 2),
      );
    } finally {
      await browser.close();
    }
  }
  fs.writeFileSync(
    "qa/compatibility-results.json",
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
