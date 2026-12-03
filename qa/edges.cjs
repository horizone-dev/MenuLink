const { chromium } = require("playwright-core"),
  assert = require("assert");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const c = await b.newContext();
  const p = await c.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto("http://127.0.0.1:8080/");
  await p.waitForSelector(".three-ready");
  await p.locator(".handset").focus();
  await p.keyboard.press("Enter");
  assert.equal(await p.locator("#world").getAttribute("data-step"), "2");
  await p.locator('button[data-step="0"]').click();
  await p.waitForTimeout(1500);
  const before = await p
    .locator(".scene-html > div > div")
    .getAttribute("style");
  await p.evaluate(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    );
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
  });
  await p.locator('button[data-step="4"]').click();
  await p.waitForTimeout(1500);
  assert.notEqual(
    await p.locator(".scene-html > div > div").getAttribute("style"),
    before,
  );
  if ((await p.locator("canvas").getAttribute("data-backend")) === "worker") {
    const session = await b.newBrowserCDPSession();
    await session.send("Browser.crashGpuProcess");
  } else {
    await p.evaluate(() =>
      document
        .querySelector("canvas")
        .getContext("webgl2")
        .getExtension("WEBGL_lose_context")
        .loseContext(),
    );
  }
  await p.waitForFunction(
    () => !document.querySelector(".three-ready"),
    {},
    { timeout: 10000 },
  );
  assert.equal(await p.locator(".three-ready").count(), 0);
  await p.locator('button[data-step="4"]').click();
  assert((await p.locator("#inbox").innerText()).includes("76.00"));
  await p.goto("http://127.0.0.1:8080/demo.html");
  await p.evaluate(() =>
    localStorage.setItem("menulink.sample.v1.settings", "bad json"),
  );
  await p.reload();
  assert.equal(await p.locator(".dish").count(), 2);
  await p.evaluate(() =>
    localStorage.setItem("menulink.sample.v1.order.broken", "null"),
  );
  await p.goto("http://127.0.0.1:8080/demo.html?counter");
  assert.equal(await p.locator("h1").innerText(), "Counter workspace");
  await p.goto("http://127.0.0.1:8080/demo.html");
  await p.locator('[data-method="Delivery"]').click();
  await p.locator('[data-add="bowl"]').click();
  await p.locator(".submit").click();
  assert.equal(await p.locator('[name="Name"]:invalid').count(), 1);
  assert.equal(await p.locator(".ticket").count(), 0);
  await p.goto("http://127.0.0.1:8080/");
  await p.waitForTimeout(900);
  await p.screenshot({ path: "screenshots/full-desktop.png", fullPage: true });
  assert.equal(
    await p.evaluate(async () => {
      const store = await import("./demo-store.js");
      const order = {
        id: "bulk",
        time: Date.now(),
        mode: "Pickup",
        status: "New",
        items: [{ id: "bowl", name: "Garden Bowl", price: 38, qty: 1000 }],
      };
      store.write(store.orderKey("bulk"), order);
      const qty = store.getOrder("bulk")?.items[0].qty;
      localStorage.removeItem(store.orderKey("bulk"));
      return qty;
    }),
    1000,
  );
  console.log(
    "PASS keyboard device interaction, WebGL context loss, malformed saved data, required delivery fields",
  );
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
