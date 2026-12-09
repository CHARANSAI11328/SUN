const { chromium } = require("@playwright/test");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const route of [
    "login",
    "signup",
    "forgot-password",
    "reset-password",
    "verify-email",
  ])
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
      await page.goto("http://localhost:3000/" + route);
      await page.waitForTimeout(100);
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        throw Error("overflow " + route + width);
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: `docs/screenshots/auth-${route}-${width}.png`,
          fullPage: true,
        });
      console.log("PASS", route, width);
    }
  await page.goto("http://localhost:3000/login");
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
  )
    throw Error("visibility");
  await page.keyboard.press("Tab");
  if (!(await page.locator(":focus").count())) throw Error("focus");
  if (
    !(await page
      .getByRole("button", { name: "Sign In", exact: true })
      .isDisabled())
  )
    throw Error("missing config state");
  await page.goto("http://localhost:3000/auth/complete");
  if (!page.url().endsWith("/login")) throw Error("guard");
  await page.goto(
    "http://localhost:3000/auth/callback?next=https://evil.example",
  );
  if (!page.url().startsWith("http://localhost:3000/login"))
    throw Error("redirect");
  await page.goto("http://localhost:3000");
  await page.getByRole("link", { name: "Get Started" }).click();
  await page.waitForURL("**/login");
  if (!page.url().endsWith("/login")) throw Error("landing nav");
  console.log(
    "PASS visibility, keyboard focus, unavailable state, protected route, callback, landing navigation. Page errors:",
    errors,
  );
  if (errors.length) throw Error(errors.join());
  await browser.close();
})();
