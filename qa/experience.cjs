const { chromium } = require("playwright-core"),
  fs = require("fs"),
  assert = require("assert");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const context = await b.newContext();
  await context.addInitScript({path:require.resolve("axe-core/axe.min.js")});
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  const report = [];
  for (const w of [360, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width: w, height: w < 600 ? 844 : 900 });
    await p.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
    await p.waitForSelector(".three-ready", { timeout: 15000 });
    assert.equal(await p.locator(".three-ready").count(), 1);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: "screenshots/qa-" + w + ".png" });
    for (const n of [1, 2, 3, 4]) {
      await p.locator('button[data-step="' + n + '"]').click();
      await p.waitForTimeout(500);
      assert.equal(
        await p
          .locator('button[data-step="' + n + '"]')
          .getAttribute("aria-pressed"),
        "true",
      );
    }
    if (w === 1440) await p.screenshot({ path: "screenshots/qa-counter.png" });
    await p.locator("#replay").click();
    await p.waitForTimeout(200);
    await p.locator("#pause").click();
    for (const a of await p.locator('a[href^="#"]').all()) {
      const href = await a.getAttribute("href");
      assert(await p.locator(href).count(), "broken " + href);
    }
    report.push(
      "Three.js, tour controls, anchors and overflow passed at " + w + "px",
    );
  }
  const axe = await p.evaluate(
    async () =>
      await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      }),
  );
  report.push({
    homepageAccessibility: axe.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => n.target),
    })),
  });
  await p.locator("#contact-name").fill("Sample Visitor");
  await p.locator("#contact-restaurant").fill("Sample Restaurant");
  await p.locator("#contact-email").fill("sample@example.com");
  await p.evaluate(() => (window.open = (url) => (window.enquiryURL = url)));
  for (const intent of [
    "Book a demo",
    "Request a quotation",
    "Contact the team",
  ]) {
    await p.locator("#intent").selectOption(intent);
    await p.locator(".contact-submit").click();
    assert(
      (await p.evaluate(() => window.enquiryURL)).startsWith(
        "https://wa.me/971588851680?text=",
      ),
    );
  }
  report.push("All three WhatsApp enquiry types prepare correctly");
  await p.goto("http://127.0.0.1:8080/demo.html?counter");
  const demoAxe = await p.evaluate(
    async () =>
      await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      }),
  );
  report.push({
    counterAccessibility: demoAxe.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  });
  await p.evaluate(() => {
    window.toneCount = 0;
    const original = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.toneCount++;
      window.audioState = this.context.state;
      return original.apply(this, args);
    };
  });
  await p.locator("#sound").click();
  const count = await p.evaluate(() => toneCount);
  const guest = await context.newPage();
  await guest.goto("http://127.0.0.1:8080/demo.html?table=08");
  await guest.locator('[data-add="bowl"]').click();
  await guest.locator(".submit").click();
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => toneCount), count + 1);
  assert.equal(await p.evaluate(() => audioState), "running");
  report.push(
    "Enabled sound starts an oscillator on each new-order event in a running AudioContext",
  );
  await guest.goto("http://127.0.0.1:8080/demo.html");
  report.push({
    guestAccessibility: (
      await guest.evaluate(
        async () =>
          await axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          }),
      )
    ).violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("http://127.0.0.1:8080/");
  assert.equal(await p.locator("#pause").innerText(), "Play");
  report.push("Reduced motion starts paused");
  const fallback = await context.newPage();
  await fallback.route("**/scene-renderer.js", (r) => r.abort());
  await fallback.goto("http://127.0.0.1:8080/");
  assert.equal(await fallback.locator(".handset").count(), 1);
  await fallback.locator('button[data-step="4"]').click();
  assert((await fallback.locator("#inbox").innerText()).includes("76.00"));
  report.push("Blocked WebGL module leaves usable fallback and counter step");
  report.push({ errors });
  fs.writeFileSync("qa/results.json", JSON.stringify(report, null, 2));
  for (const item of report) {
    if (typeof item === "object") {
      for (const values of Object.values(item))
        assert.equal(
          values.length,
          0,
          "Check reported errors or accessibility findings",
        );
    }
  }
  console.log(JSON.stringify(report, null, 2));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
