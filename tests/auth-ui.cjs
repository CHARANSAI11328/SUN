const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const SCREENSHOT_DIR =
  process.env.AUTH_SCREENSHOT_DIR ||
  path.join(os.tmpdir(), "sunletter-auth-screenshots");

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
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const browser = await launchBrowser();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    for (const route of [
      "login",
      "signup",
      "forgot-password",
      "reset-password",
      "verify-email",
    ]) {
      for (const [width, height] of [
        [320, 568],
        [360, 800],
        [390, 844],
        [393, 852],
        [430, 932],
        [768, 1024],
        [1440, 900],
      ]) {
        await page.setViewportSize({ width, height });
        await page.goto(`${BASE_URL}/${route}`);
        await page.waitForTimeout(100);
        if (
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          )
        ) {
          throw new Error(`overflow ${route} ${width}`);
        }
        if (width === 390 || width === 1440) {
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `auth-${route}-${width}.png`),
            fullPage: true,
          });
        }
        console.log("PASS", route, width);
      }
    }

    await page.goto(`${BASE_URL}/login`);
    await page
      .getByLabel("Password", { exact: true })
      .fill("a long private passphrase");
    await page
      .getByRole("button", { name: "Show password", exact: true })
      .click();
    if (
      (await page
        .getByLabel("Password", { exact: true })
        .getAttribute("type")) !== "text"
    ) {
      throw new Error("visibility");
    }
    await page.keyboard.press("Tab");
    if (!(await page.locator(":focus").count())) throw new Error("focus");
    const signInBtn = page.getByRole("button", { name: "Sign In", exact: true });
    if (!(await signInBtn.isVisible())) throw new Error("sign in button missing");
    if (
      process.env.EXPECT_UNCONFIGURED_AUTH === "1" &&
      !(await signInBtn.isDisabled())
    ) {
      throw new Error("missing config state");
    }

    await page.goto(`${BASE_URL}/auth/complete`);
    if (!page.url().includes("/login")) throw new Error("guard");
    await page.goto(
      `${BASE_URL}/auth/callback?next=https://evil.example`,
    );
    if (
      !page.url().startsWith(`${BASE_URL}/`) ||
      page.url().includes("evil.example")
    ) {
      throw new Error("redirect");
    }

    await page.goto(BASE_URL);
    await page.getByRole("link", { name: "Get Started" }).click();
    await page.waitForURL("**/signup");
    if (!page.url().endsWith("/signup")) throw new Error("landing nav");

    console.log(
      "PASS visibility, keyboard focus, protected route, callback, landing navigation (/signup). Page errors:",
      errors,
    );
    if (errors.length) throw new Error(errors.join());
  } finally {
    await browser.close();
  }
})();
