const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("@playwright/test");
(async () => {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Users/hplap/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe",
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto("http://127.0.0.1:3006/timetable?populated");
    await page.locator(".tt-days").waitFor();
    await page.getByLabel("Viewing date").fill("2026-12-10");
    await page
      .getByRole("button")
      .filter({
        has: page.getByRole("heading", { name: "Computer Science Lab" }),
      })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press("Tab");
      assert.equal(
        await dialog.evaluate((el) => el.contains(document.activeElement)),
        true,
      );
    }
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press("Shift+Tab");
      assert.equal(
        await dialog.evaluate((el) => el.contains(document.activeElement)),
        true,
      );
    }
    await page.screenshot({
      path: "docs/phase-04/screenshots/details-keyboard-390.png",
    });
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await page.getByLabel("Viewing date").fill("2026-12-13");
    await page.getByText("Fixture college holiday").waitFor();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("http://127.0.0.1:3006/timetable/ocr-running");
    assert.equal(
      await page
        .locator(".tt-spinner")
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      "docs/phase-04/focused-browser-results.json",
      JSON.stringify(
        {
          dialogForwardTab: true,
          dialogReverseTab: true,
          escape: true,
          holiday: true,
          reducedMotion: true,
          browserErrors: errors,
        },
        null,
        2,
      ),
    );
    console.log(
      "PASS forward/reverse dialog focus, Escape, college holiday, reduced motion; zero browser exceptions",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
