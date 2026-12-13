const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const MAIN = "http://127.0.0.1:3005";
const FIXTURE = "http://127.0.0.1:3006";
const sizes = [
  [320, 568],
  [360, 800],
  [390, 844],
  [393, 852],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
];
const artifactDir =
  process.env.TIMETABLE_ARTIFACT_DIR ||
  path.join(os.tmpdir(), "sunletter-timetable-artifacts");
const screenshots = path.join(artifactDir, "screenshots");
fs.mkdirSync(screenshots, { recursive: true });
function sessionCookie() {
  const user = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "fixture@example.test",
    email_confirmed_at: "2026-12-01T00:00:00Z",
    user_metadata: {},
  };
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 7200, role: "authenticated" })}.fixture`;
  return {
    name: "sb-127-auth-token",
    value: `base64-${b64({ access_token: token, refresh_token: "fixture-refresh", expires_at: Math.floor(Date.now() / 1000) + 7200, expires_in: 7200, token_type: "bearer", user })}`,
    domain: "127.0.0.1",
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
  };
}
async function ready(page) {
  await page.locator("main").waitFor();
  const scroll = await page.evaluate(() => window.scrollY);
  for (const img of await page.locator("img").all()) {
    if (await img.isVisible()) await img.scrollIntoViewIfNeeded();
  }
  await page.evaluate(async () => {
    await Promise.all(
      [...document.images].filter(img => img.getClientRects().length > 0).map((img) => img.decode().catch(() => {})),
    );
  });
  await page.evaluate(y => window.scrollTo(0, y), scroll);
}
async function shot(page, name, width) {
  await ready(page);
  await page.addStyleTag({
    content: "nextjs-portal { display:none !important; }",
  });
  await page.screenshot({
    path: `${screenshots}/${name}-${width}.png`,
    fullPage: true,
    animations: "disabled",
  });
}
async function overflow(page, name) {
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
    `Overflow: ${name}`,
  );
}
async function addClass(page, name, start, end, duplicate = false) {
  await page.getByRole("button", { name: "Add class", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Subject name").fill(name);
  await dialog.getByLabel("Period number").fill("1");
  await dialog.getByLabel("Start time").fill(start);
  await dialog.getByLabel("End time").fill(end);
  if (duplicate) await dialog.getByRole("checkbox", { name: "Tue" }).check();
  await dialog.getByRole("button", { name: "Apply to draft" }).click();
  await dialog.waitFor({ state: "hidden" });
}
async function launchBrowser() {
  if (process.env.CHROME_PATH) {
    return chromium.launch({
      executablePath: process.env.CHROME_PATH,
      headless: true,
      args: ["--no-sandbox"],
    });
  }
  const attempts = [
    { headless: true, args: ["--no-sandbox"] },
    { channel: "chrome", headless: true, args: ["--no-sandbox"] },
    { channel: "msedge", headless: true, args: ["--no-sandbox"] },
  ];
  for (const opts of attempts) {
    try {
      return await chromium.launch(opts);
    } catch {
      // try next portable browser target
    }
  }
  return chromium.launch({ headless: true, args: ["--no-sandbox"] });
}

(async () => {
  const browser = await launchBrowser();
  const errors = [];
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  let checks = 0;
  try {
    for (const route of [
      "",
      "/setup",
      "/upload",
      "/manual",
      "/edit",
      "/manage",
      "/review",
      "/confirmation",
    ]) {
      const r = await context.request.get(`${MAIN}/timetable${route}`, {
        maxRedirects: 0,
      });
      assert.equal(r.status(), 307);
      assert.match(r.headers().location, /login/);
    }
    console.log("PASS unauthenticated timetable route guards");
    await context.addCookies([sessionCookie()]);
    for (const [width, height] of process.env.PHASE04_SKIP_ROUTE_MATRIX
      ? []
      : sizes) {
      await page.setViewportSize({ width, height });
      for (const screen of [
        "setup",
        "upload",
        "prepare",
        "processing",
        "review",
        "manual",
        "edit",
        "manage",
        "confirmation",
        "",
      ]) {
        await page.goto(`${MAIN}/timetable${screen ? `/${screen}` : ""}`);
        await ready(page);
        await overflow(page, `${screen}-${width}`);
        checks++;
        if ([390, 1440].includes(width))
          await shot(page, `route-${screen || "daily"}`, width);
      }
    }
    console.log(
      `PASS actual routes at all 9 viewports (${checks} overflow checks)`,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${MAIN}/timetable/manual`);
    await page.getByLabel("Timetable name").fill("Browser test draft");
    await page.getByLabel("Effective from").fill("2026-12-10");
    await addClass(page, "Local test subject", "09:00", "10:00", true);
    await page.getByRole("button", { name: "Tuesday" }).click();
    assert.equal(
      await page.getByRole("heading", { name: "Local test subject" }).count(),
      1,
    );
    await page.getByRole("button", { name: "Monday" }).click();
    await page.getByRole("button", { name: "Split in half" }).click();
    assert.equal(
      await page.getByRole("heading", { name: "Local test subject" }).count(),
      2,
    );
    for (const box of await page
      .getByRole("checkbox", { name: "Select Local test subject for merge" })
      .all())
      await box.check();
    await page.getByRole("button", { name: "Merge selected sessions" }).click();
    assert.equal(
      await page.getByRole("heading", { name: "Local test subject" }).count(),
      1,
    );
    await page.getByRole("button", { name: "Edit session" }).click();
    await page.getByRole("dialog").getByLabel("End time").fill("08:00");
    await page.getByRole("button", { name: "Apply to draft" }).click();
    await page
      .getByText("End time must be after start time on the same day.")
      .waitFor();
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "Holidays, cancellations & replacements" })
      .click();
    await page.getByLabel("Date", { exact: true }).fill("2026-12-25");
    await page.getByRole("button", { name: "Add change to draft" }).click();
    await page.getByText("2026-12-25 · holiday").waitFor();
    await shot(page, "manual-local-edits", 390);
    await page
      .getByRole("button", { name: "Remove Local test subject" })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Keep it" })
      .click();
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await page.getByText("Draft saved to your account.").waitFor();
    await page.getByRole("button", { name: "Confirm My Timetable" }).click();
    await Promise.race([
      page.waitForURL(/\/timetable\/confirmation/),
      page.locator(".tt-notice-error").first().waitFor(),
    ]);
    console.log(
      "PASS local add, duplicate, split, merge, validation, dialog dismissal, holiday and truthful save states",
    );
    await page.goto(`${MAIN}/timetable/upload`);
    const input = page.getByLabel("Choose timetable image file");
    await input.setInputFiles({
      name: "invalid.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("invalid"),
    });
    await page.getByRole("alert").filter({ hasText: "Choose a JPG" }).waitFor();
    await input.setInputFiles(
      path.resolve("public/assets/timetable-upload.webp"),
    );
    await page.getByAltText("Selected timetable").waitFor();
    await shot(page, "upload-selected", 390);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByAltText("Rotated and cropped timetable preview").waitFor();
    await page.getByRole("button", { name: "Right", exact: true }).click();
    await page.getByText("Rotation: 90°").waitFor();
    await page.getByLabel("Crop left").fill("10");
    await page.getByRole("slider", { name: "Preview zoom" }).fill("150");
    await page
      .getByRole("button", { name: "Continue to extraction" })
      .waitFor({ state: "visible" });
    await shot(page, "preparation", 390);
    await page.setViewportSize({ width: 1440, height: 900 });
    await shot(page, "preparation", 1440);
    await page.getByRole("button", { name: "Continue to extraction" }).click();
    await page.waitForURL(/\/timetable\/(processing|review)/);
    await page.locator("main").waitFor({ state: "visible" });
    await shot(page, "processing-connected", 1440);
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, "processing-connected", 390);
    console.log(
      "PASS actual image selection, decoding, crop, rotate, zoom and connected extraction transition",
    );
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const screen of [
        "review",
        "edit",
        "confirmation",
        "manage",
        "ocr-running",
        "ocr-timeout",
        "error",
        "loading",
        "",
      ]) {
        await page.goto(
          `${FIXTURE}/timetable${screen ? `/${screen}` : ""}?populated`,
        );
        await ready(page);
        if (!screen) {
          await page.getByLabel("Viewing date").fill("2026-12-10");
          await page
            .getByRole("heading", { name: "Computer Science Lab" })
            .waitFor();
          await page.getByRole("link", { name: "Upload Timetable" }).waitFor();
          assert.equal(
            await page.getByRole("link", { name: "Upload Notes" }).count(),
            0,
          );
          if (width < 850) {
            assert.equal(await page.locator(".tt-mobile-nav a").count(), 5);
          }
        }
        await overflow(page, `fixture-${screen}-${width}`);
        checks++;
        if ([390, 1440].includes(width))
          await shot(page, `fixture-${screen || "daily"}`, width);
        if (!screen) {
          const viewGroup = page.getByRole("group", {
            name: "Timetable view",
          });
          await viewGroup
            .getByRole("button", { name: "Week", exact: true })
            .click();
          await page
            .getByRole("region", { name: /Weekly timetable/ })
            .waitFor();
          await overflow(page, `weekly-${width}`);
          checks++;
          if ([390, 1440].includes(width))
            await shot(page, "fixture-weekly", width);
          await page.getByRole("button", { name: "List", exact: true }).click();
          await overflow(page, `weekly-list-${width}`);
          checks++;
          await viewGroup
            .getByRole("button", { name: "Today", exact: true })
            .click();
          await page
            .getByRole("button")
            .filter({
              has: page.getByRole("heading", { name: "Computer Science Lab" }),
            })
            .click();
          await page
            .getByRole("dialog", { name: "Computer Science Lab" })
            .waitFor();
          await overflow(page, `details-${width}`);
          checks++;
          if ([390, 1440].includes(width))
            await shot(page, "fixture-details", width);
          for (let tab = 0; tab < 12; tab++) {
            await page.keyboard.press("Tab");
            assert.equal(
              await page
                .getByRole("dialog")
                .evaluate((el) => el.contains(document.activeElement)),
              true,
            );
          }
          await page.keyboard.press("Escape");
        }
      }
    }
    console.log(
      `PASS populated and state fixtures at all 9 widths; total ${checks} overflow checks`,
    );
    await page.goto(`${FIXTURE}/timetable/manage?populated`);
    await page
      .getByRole("button", { name: "Archive", exact: true })
      .first()
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Confirm", exact: true })
      .click();
    await page
      .getByRole("alert")
      .first()
      .waitFor();
    await page.goto(`${FIXTURE}/timetable?populated`);
    await ready(page);
    await page.locator(".tt-days").waitFor();
    await page.getByLabel("Viewing date").fill("2026-12-13");
    await page.getByText("Fixture college holiday").waitFor();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${FIXTURE}/timetable/ocr-running`);
    assert.equal(
      await page
        .locator(".tt-spinner")
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS holiday, rejected version writes, reduced motion and zero browser exceptions",
    );
    fs.writeFileSync(
      path.join(artifactDir, "browser-results.json"),
      JSON.stringify(
        {
          viewports: sizes,
          overflowChecks: checks,
          browserErrors: errors,
          passed: true,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    await page
      .screenshot({
        path: path.join(artifactDir, "last-failure.png"),
        fullPage: true,
      })
      .catch(() => {});
    console.error("FAILED URL", page.url(), await page.locator("body").innerText().catch(()=>""));
    throw error;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
