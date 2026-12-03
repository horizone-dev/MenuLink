import fs from "node:fs/promises";
import lighthouse from "lighthouse";
import { launch } from "chrome-launcher";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
const results = [];
for (const profile of ["mobile", "desktop"])
  for (const route of [
    "demo.html?table=08",
    "demo.html?counter",
    "demo.html?counter&view=menu",
  ]) {
    const chrome = await launch({
      chromePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
      chromeFlags: ["--headless=new", "--no-first-run"],
    });
    try {
      const { lhr } = await lighthouse(
        "http://127.0.0.1:8080/" + route,
        {
          port: chrome.port,
          logLevel: "error",
          onlyCategories: [
            "performance",
            "accessibility",
            "best-practices",
            "seo",
          ],
        },
        profile === "desktop" ? desktopConfig : undefined,
      );
      const result = {
        profile,
        route,
        scores: Object.fromEntries(
          Object.entries(lhr.categories).map(([k, v]) => [
            k,
            Math.round(v.score * 100),
          ]),
        ),
        metrics: Object.fromEntries(
          [
            "largest-contentful-paint",
            "total-blocking-time",
            "cumulative-layout-shift",
          ].map((k) => [k, lhr.audits[k].numericValue]),
        ),
        failed: Object.entries(lhr.audits)
          .filter(([k, v]) => v.score !== null && v.score < 1)
          .map(([k, v]) => ({
            id: k,
            score: v.score,
            displayValue: v.displayValue,
          })),
      };
      results.push(result);
      console.log(JSON.stringify(result));
      await fs.writeFile(
        "qa/demo-lighthouse-results.json",
        JSON.stringify(results, null, 2),
      );
    } finally {
      try {
        await chrome.kill();
      } catch (error) {
        console.warn("Chrome temporary profile cleanup", error.code);
      }
    }
  }
