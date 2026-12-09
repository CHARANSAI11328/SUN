const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("@playwright/test");

function findChromiumExecutable() {
  const localApp = process.env.LOCALAPPDATA || "";
  const candidates = [
    process.env.CHROME_PATH,
    path.join(
      localApp,
      "ms-playwright",
      "chromium-1248",
      "chrome-win64",
      "chrome.exe",
    ),
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

const TEST_PORT = 3001;
const SUPABASE_PORT = 54321;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const SUPABASE_URL = `http://127.0.0.1:${SUPABASE_PORT}`;

const VIEWPORTS = [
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

// Minimal 1x1 valid PNG binary
const VALID_PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex",
);

function makeJwt(sub, email) {
  const b64 = (obj) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({
    sub,
    email,
    role: "authenticated",
    aud: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 7200,
  })}.testsig`;
}

function createMockSupabaseServer() {
  const users = new Map([
    [
      "student.one@example.edu",
      {
        id: "11111111-1111-4111-8111-111111111111",
        email: "student.one@example.edu",
        password: "sunletter-test-passphrase-1",
        email_confirmed_at: "2026-12-09T10:00:00Z",
        user_metadata: { full_name: "Aarav Mehta" },
      },
    ],
    [
      "student.two@example.edu",
      {
        id: "22222222-2222-4222-8222-222222222222",
        email: "student.two@example.edu",
        password: "sunletter-test-passphrase-2",
        email_confirmed_at: "2026-12-09T10:00:00Z",
        user_metadata: { full_name: "Meera Nair" },
      },
    ],
  ]);

  const db = {
    profiles: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        full_name: "Aarav Mehta",
        avatar_url: null,
        onboarding_completed: false,
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        full_name: "Meera Nair",
        avatar_url: null,
        onboarding_completed: false,
      },
    ],
    student_profiles: [],
    daily_routines: [],
    commute_preferences: [],
    study_preferences: [],
    notification_settings: [],
    notification_preferences: [],
    onboarding_progress: [],
  };

  const storage = new Map();
  let failNextTableWrite = null;

  function parseUserFromAuthHeader(req) {
    const auth = req.headers.authorization || "";
    const token = auth.replace(/^Bearer\s+/i, "").trim();
    if (!token || !token.includes(".")) return null;
    try {
      const payload = JSON.parse(
        Buffer.from(token.split(".")[1], "base64url").toString("utf8"),
      );
      for (const u of users.values()) {
        if (u.id === payload.sub) return u;
      }
      return null;
    } catch {
      return null;
    }
  }

  function readBody(req) {
    return new Promise((resolve) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => resolve(Buffer.concat(chunks)));
    });
  }

  function applyFilters(rows, searchParams, userId, table) {
    const ownerCol = table === "profiles" ? "id" : "user_id";
    let filtered = rows.filter((r) => r[ownerCol] === userId);
    for (const [k, v] of searchParams.entries()) {
      if (k === "select" || k === "on_conflict" || k === "columns") continue;
      if (v.startsWith("eq.")) {
        const expected = v.slice(3);
        filtered = filtered.filter((r) => String(r[k]) === expected);
      }
    }
    return filtered;
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, SUPABASE_URL);
    const bodyBuf = await readBody(req);
    const sendJson = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };

    if (url.pathname === "/auth/v1/token") {
      const parsed = JSON.parse(bodyBuf.toString("utf8") || "{}");
      const user = users.get(String(parsed.email || "").toLowerCase());
      if (!user || user.password !== parsed.password) {
        return sendJson(400, {
          error: "invalid_grant",
          error_description: "Invalid login credentials",
        });
      }
      const token = makeJwt(user.id, user.email);
      return sendJson(200, {
        access_token: token,
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: `refresh-${user.id}`,
        user,
      });
    }

    if (url.pathname === "/auth/v1/user") {
      const user = parseUserFromAuthHeader(req);
      if (!user) return sendJson(401, { message: "Unauthorized" });
      return sendJson(200, user);
    }

    if (url.pathname === "/auth/v1/logout") {
      res.writeHead(204);
      return res.end();
    }

    const user = parseUserFromAuthHeader(req);
    if (!user) {
      return sendJson(401, { message: "Unauthorized" });
    }

    if (url.pathname === "/rest/v1/rpc/complete_student_onboarding") {
      const sp = db.student_profiles.find((r) => r.user_id === user.id);
      const dr = db.daily_routines.find((r) => r.user_id === user.id);
      const cp = db.commute_preferences.find((r) => r.user_id === user.id);
      const st = db.study_preferences.find((r) => r.user_id === user.id);
      const ns = db.notification_settings.find((r) => r.user_id === user.id);
      const op = db.onboarding_progress.find((r) => r.user_id === user.id);
      if (!sp || !dr || !cp || !st || !ns || !op || !op.timetable_setup_preference) {
        return sendJson(400, { message: "Incomplete onboarding data" });
      }
      op.status = "completed";
      op.current_step = 8;
      op.completed_steps = [1, 2, 3, 4, 5, 6, 7];
      op.completed_at = new Date().toISOString();
      const prof = db.profiles.find((r) => r.id === user.id);
      if (prof) prof.onboarding_completed = true;
      return sendJson(200, true);
    }

    if (url.pathname.startsWith("/rest/v1/")) {
      const table = url.pathname.replace("/rest/v1/", "");
      if (!(table in db)) {
        return sendJson(404, { message: `Unknown table ${table}` });
      }
      if (
        failNextTableWrite === table &&
        (req.method === "POST" || req.method === "PATCH")
      ) {
        failNextTableWrite = null;
        return sendJson(500, { message: "Simulated transient database failure" });
      }

      const accept = String(req.headers.accept || "");
      const wantsSingle = accept.includes("vnd.pgrst.object+json");

      if (req.method === "GET") {
        const rows = applyFilters(db[table], url.searchParams, user.id, table);
        if (wantsSingle) {
          if (rows.length !== 1) {
            return sendJson(406, {
              code: "PGRST116",
              details: `The result contains ${rows.length} rows`,
              hint: null,
              message: "JSON object requested, multiple (or no) rows returned",
            });
          }
          return sendJson(200, rows[0]);
        }
        return sendJson(200, rows);
      }

      if (req.method === "POST") {
        const raw = JSON.parse(bodyBuf.toString("utf8") || "{}");
        const items = Array.isArray(raw) ? raw : [raw];
        const onConflict = (url.searchParams.get("on_conflict") || "")
          .split(",")
          .filter(Boolean);
        const saved = [];
        for (const item of items) {
          const record = { ...item, user_id: user.id };
          const idx = db[table].findIndex((existing) => {
            if (onConflict.length > 0) {
              return onConflict.every((k) => existing[k] === record[k]);
            }
            return existing.user_id === user.id;
          });
          if (idx >= 0) {
            db[table][idx] = { ...db[table][idx], ...record };
            saved.push(db[table][idx]);
          } else {
            db[table].push(record);
            saved.push(record);
          }
        }
        return sendJson(201, wantsSingle ? saved[0] : saved);
      }

      if (req.method === "PATCH") {
        const patch = JSON.parse(bodyBuf.toString("utf8") || "{}");
        const matched = applyFilters(db[table], url.searchParams, user.id, table);
        for (const row of matched) {
          Object.assign(row, patch);
        }
        return sendJson(200, wantsSingle ? matched[0] : matched);
      }
    }

    if (url.pathname.startsWith("/storage/v1/object/avatars/")) {
      const objectKey = url.pathname.replace("/storage/v1/object/avatars/", "");
      if (!objectKey.startsWith(`${user.id}/`)) {
        return sendJson(403, { error: "Forbidden" });
      }
      if (req.method === "POST") {
        storage.set(objectKey, {
          bytes: bodyBuf,
          contentType: req.headers["content-type"] || "image/png",
        });
        return sendJson(200, { Key: `avatars/${objectKey}` });
      }
      if (req.method === "GET") {
        const obj = storage.get(objectKey);
        if (!obj) return sendJson(404, { error: "Not found" });
        res.writeHead(200, { "Content-Type": obj.contentType });
        return res.end(obj.bytes);
      }
    }

    if (
      url.pathname === "/storage/v1/object/avatars" &&
      req.method === "DELETE"
    ) {
      const parsed = JSON.parse(bodyBuf.toString("utf8") || "{}");
      const prefixes = Array.isArray(parsed.prefixes) ? parsed.prefixes : [];
      for (const p of prefixes) {
        if (String(p).startsWith(`${user.id}/`)) {
          storage.delete(p);
        }
      }
      return sendJson(200, prefixes);
    }

    return sendJson(404, { message: `Unhandled ${req.method} ${url.pathname}` });
  });

  return {
    server,
    setNextWriteFailure: (tbl) => {
      failNextTableWrite = tbl;
    },
    getStorageCount: () => storage.size,
  };
}

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http
        .get(url, (res) => {
          res.resume();
          resolve();
        })
        .on("error", () => {
          if (Date.now() - start > timeoutMs) {
            reject(new Error(`Timed out waiting for ${url}`));
          } else {
            setTimeout(check, 250);
          }
        });
    };
    check();
  });
}

(async () => {
  const mock = createMockSupabaseServer();
  await new Promise((resolve) =>
    mock.server.listen(SUPABASE_PORT, "127.0.0.1", resolve),
  );

  const nextBin = path.join(
    process.cwd(),
    "node_modules",
    "next",
    "dist",
    "bin",
    "next",
  );
  const nextProc = spawn(
    process.execPath,
    [nextBin, "dev", "-H", "127.0.0.1", "-p", String(TEST_PORT)],
    {
      env: {
        ...process.env,
        NODE_ENV: "development",
        NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
        SITE_URL: BASE_URL,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  let browser;
  try {
    await waitForServer(`${BASE_URL}/login`, 60000);

    // 1. Verify unauthenticated guards
    const unauthOnboarding = await fetch(`${BASE_URL}/onboarding`, {
      redirect: "manual",
    });
    assert.equal(unauthOnboarding.status, 307);
    assert.ok(
      (unauthOnboarding.headers.get("location") || "").includes("/login"),
    );

    const unauthAvatar = await fetch(`${BASE_URL}/api/onboarding/avatar`);
    assert.equal(unauthAvatar.status, 401);
    console.log("PASS unauthenticated route & avatar API guards");

    const executablePath = findChromiumExecutable();
    browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      args: ["--no-sandbox"],
    });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // 2. Sign in as User A via real /login form
    await page.goto(`${BASE_URL}/login`);
    await page.getByLabel("Email address").fill("student.one@example.edu");
    await page
      .getByLabel("Password", { exact: true })
      .fill("sunletter-test-passphrase-1");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await page.waitForURL("**/onboarding");
    await page
      .getByRole("heading", { name: "Let's make SunLetter yours." })
      .waitFor();
    console.log("PASS login -> onboarding redirect");

    // 3. Frame 01: validation error, Telugu notice, avatar upload/remove/re-upload
    await page.getByRole("button", { name: "Save & Continue" }).click();
    await page
      .getByText("Enter your preferred name or nickname", { exact: false })
      .waitFor();

    // Upload avatar, verify preview, delete, re-upload
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "avatar.png",
      mimeType: "image/png",
      buffer: VALID_PNG,
    });
    await page.locator(".ob-avatar-preview img").waitFor();
    await page.getByRole("button", { name: "Remove" }).click();
    await page.locator(".ob-avatar-preview span").waitFor();
    await fileInput.setInputFiles({
      name: "avatar2.png",
      mimeType: "image/png",
      buffer: VALID_PNG,
    });
    await page.locator(".ob-avatar-preview img").waitFor();

    await page.getByLabel("Preferred name or nickname").fill("Aarav");
    await page.getByRole("button", { name: /Telugu/i }).click();
    await page
      .getByText("Telugu language preference is saved", { exact: false })
      .waitFor();
    await page.getByRole("button", { name: /English/i }).click();

    await page.screenshot({
      path: "docs/screenshots/onboarding-step1-390.png",
      fullPage: true,
      caret: "initial",
    });
    await page.getByRole("button", { name: "Save & Continue" }).click();
    await page
      .getByRole("heading", { name: "Tell us about your college life." })
      .waitFor();
    console.log("PASS Frame 01 (validation, avatar upload/remove, save)");

    // 4. Frame 02: custom academic fields
    await page
      .getByLabel("College or institution name")
      .fill("Riverdale Institute of Technology");
    await page.getByLabel("Degree or course").fill("B.Tech Honors");
    await page
      .getByLabel("Department or specialization")
      .fill("Computer Science & Engineering");
    await page.getByLabel("Academic year").fill("3rd Year");
    await page.getByLabel("Current semester").fill("Semester 5");
    await page.getByLabel(/Section/i).fill("A");
    await page.screenshot({
      path: "docs/screenshots/onboarding-step2-390.png",
      fullPage: true,
      caret: "initial",
    });
    await page.getByRole("button", { name: "Save & Continue" }).click();
    await page
      .getByRole("heading", { name: "Every day has its own rhythm." })
      .waitFor();
    console.log("PASS Frame 02 (custom academic details)");

    // 5. Frame 03: midnight-crossing schedule, working days, day override
    await page.getByLabel("Wake-up time").fill("06:15");
    await page.getByLabel("Bedtime").fill("23:45");
    await page.getByLabel("College starting time").fill("09:00");
    await page.getByLabel("College ending time").fill("16:30");
    await page.getByLabel("Breakfast time").fill("07:30");
    for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) {
      await page.getByRole("button", { name: day, exact: true }).click();
    }
    await page
      .getByRole("button", { name: /Add day-specific college timing overrides/i })
      .click();
    await page.getByRole("button", { name: "Customize Wed" }).click();
    await page.getByLabel("Wed start").fill("10:00");
    await page.getByLabel("Wed end").fill("15:00");
    await page.getByText("6 hr 30 min rest window").waitFor();
    await page.screenshot({
      path: "docs/screenshots/onboarding-step3-390.png",
      fullPage: true,
      caret: "initial",
    });
    await page.getByRole("button", { name: "Save & Continue" }).click();
    await page
      .getByRole("heading", { name: "Let's make your journey a little easier." })
      .waitFor();
    console.log("PASS Frame 03 (midnight bedtime, working days, override)");

    // 6. Test refresh/resume on Step 4 & editing previous Step 2
    await page.reload();
    await page
      .getByRole("heading", { name: "Let's make your journey a little easier." })
      .waitFor();
    await page.getByText("4 of 7 · Travel").waitFor();

    await page.getByRole("button", { name: "Step 2: Academic" }).click();
    await page
      .getByRole("heading", { name: "Tell us about your college life." })
      .waitFor();
    assert.equal(
      await page.getByLabel("College or institution name").inputValue(),
      "Riverdale Institute of Technology",
    );
    await page.getByLabel(/Section/i).fill("B");
    await page.getByRole("button", { name: "Save & Continue" }).click();
    await page.getByRole("button", { name: "Step 4: Travel" }).click();
    await page
      .getByRole("heading", { name: "Let's make your journey a little easier." })
      .waitFor();
    console.log("PASS refresh/resume & editing previous step");

    // 7. Frame 04: no-commute hide check, active commute calculations, mutually exclusive activity
    await page.getByRole("button", { name: /No regular commute/i }).click();
    await page
      .getByText("No regular commute selected — commute timing fields", {
        exact: false,
      })
      .waitFor();
    await page.getByRole("button", { name: /College bus/i }).click();
    await page.getByLabel("Departure from home").fill("07:30");
    await page.getByLabel("Arrival at college").fill("08:45");
    await page.getByLabel("Departure from college").fill("16:45");
    await page.getByLabel("Arrival at home").fill("18:10");
    await page.getByText("1 hr 15 min").waitFor();
    await page.getByText("2 hr 40 min").waitFor();
    await page.getByText("13 hr 20 min").waitFor();

    await page.getByRole("button", { name: /No learning during travel/i }).click();
    await page.getByRole("button", { name: /Listening to audio lessons/i }).click();
    await page.getByRole("button", { name: /Flashcard revision/i }).click();
    const noLearningPressed = await page
      .getByRole("button", { name: /No learning during travel/i })
      .getAttribute("aria-pressed");
    assert.equal(noLearningPressed, "false");
    await page.screenshot({
      path: "docs/screenshots/onboarding-step4-390.png",
      fullPage: true,
      caret: "initial",
    });
    await page.getByRole("button", { name: "Save & Continue" }).click();
    await page.getByRole("heading", { name: "Study at your own pace." }).waitFor();
    console.log("PASS Frame 04 (commute math, no-commute toggle, mutual exclusivity)");

    // 8. Frame 05: study preferences
    await page.getByRole("button", { name: /Reading notes/i }).click();
    await page.getByRole("button", { name: /Practice questions/i }).click();
    await page.getByRole("button", { name: /Daily class revision/i }).click();
    await page.screenshot({
      path: "docs/screenshots/onboarding-step5-390.png",
      fullPage: true,
      caret: "initial",
    });
    await page.getByRole("button", { name: "Save & Continue" }).click();
    await page
      .getByRole("heading", { name: "A little sunshine, right when you need it." })
      .waitFor();
    console.log("PASS Frame 05 (study preferences)");

    // 9. Frame 06: notification preferences & personalized letters default off
    const letterSwitch = page.getByRole("switch", {
      name: "Enable Personalized letters",
    });
    assert.equal(await letterSwitch.getAttribute("aria-checked"), "false");
    await page
      .getByRole("switch", { name: "Enable Morning greeting" })
      .click();
    await page
      .getByRole("switch", { name: "Enable Daily college timetable reminder" })
      .click();
    await letterSwitch.click();
    assert.equal(await letterSwitch.getAttribute("aria-checked"), "true");
    await page.getByLabel("Timezone").fill("Asia/Kolkata");
    await page.screenshot({
      path: "docs/screenshots/onboarding-step6-390.png",
      fullPage: true,
      caret: "initial",
    });
    await page.getByRole("button", { name: "Save & Continue" }).click();
    await page
      .getByRole("heading", { name: "Your college timetable, simplified." })
      .waitFor();
    console.log("PASS Frame 06 (notifications & personalized letters opt-in)");

    // 10. Frame 07: simulated DB error recovery, then save
    await page
      .getByRole("button", { name: /I have a timetable image/i })
      .click();
    await page.screenshot({
      path: "docs/screenshots/onboarding-step7-390.png",
      fullPage: true,
      caret: "initial",
    });
    mock.setNextWriteFailure("onboarding_progress");
    await page.getByRole("button", { name: "Review & Finish" }).click();
    await page
      .getByText("Could not update onboarding progress", { exact: false })
      .waitFor();
    // Retry succeeds cleanly without data loss
    await page.getByRole("button", { name: "Review & Finish" }).click();
    await page
      .getByRole("heading", { name: "You're all set for a brighter day!" })
      .waitFor();
    console.log("PASS Frame 07 (DB failure recovery & save)");

    // 11. Completion screen + atomic Finish Setup + reload persistence
    await page.getByText("Riverdale Institute of Technology").waitFor();
    await page.getByText("2 hr 40 min / day").waitFor();
    await page.getByText("Estimated weekly: 13 hr 20 min").waitFor();
    await page.getByText("3 enabled categories").waitFor();
    await page.getByRole("button", { name: "Finish Setup" }).click();
    await page.getByText("Setup complete", { exact: false }).waitFor();
    await page.reload();
    await page.getByText("Setup complete", { exact: false }).waitFor();
    await page.waitForFunction(() =>
      Array.from(document.images).every((img) => img.complete),
    );
    await page.screenshot({
      path: "docs/screenshots/onboarding-complete-390.png",
      fullPage: true,
      caret: "initial",
    });
    console.log("PASS completion screen + atomic Finish Setup");

    // 12. Desktop 1440px screenshots + ALL 9 viewports overflow audit across all steps
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height });
      for (let s = 1; s <= 8; s++) {
        await page.goto(`${BASE_URL}/onboarding?step=${s}`);
        await page.locator("main h1").waitFor();
        await page.evaluate(async () => {
          await Promise.all(
            Array.from(document.images).map(async (img) => {
              if (!img.complete) {
                await new Promise((res) => {
                  img.addEventListener("load", res, { once: true });
                  img.addEventListener("error", res, { once: true });
                });
              }
              if (typeof img.decode === "function") {
                await img.decode().catch(() => {});
              }
            }),
          );
        });
        await page.waitForTimeout(80);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        assert.equal(
          overflow,
          false,
          `Horizontal overflow on step ${s} at ${width}x${height}`,
        );
        if (width === 1440) {
          const name = s === 8 ? "complete" : `step${s}`;
          await page.screenshot({
            path: `docs/screenshots/onboarding-${name}-1440.png`,
            fullPage: true,
            caret: "initial",
          });
        }
      }
    }
    console.log("PASS all 9 viewports across all 7 frames + completion (72 checks, 0 overflow)");

    // 13. Logout and cross-account isolation check (User B)
    await page.goto(`${BASE_URL}/onboarding`);
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await page.waitForURL("**/login");

    await page.goto(`${BASE_URL}/onboarding`);
    await page.waitForURL("**/login");

    await page.getByLabel("Email address").fill("student.two@example.edu");
    await page
      .getByLabel("Password", { exact: true })
      .fill("sunletter-test-passphrase-2");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await page.waitForURL("**/onboarding");
    await page
      .getByRole("heading", { name: "Let's make SunLetter yours." })
      .waitFor();
    assert.equal(await page.getByLabel("Full name").inputValue(), "Meera Nair");
    assert.equal(
      await page.getByLabel("Preferred name or nickname").inputValue(),
      "",
    );
    const userBAvatarRes = await context.request.get(
      `${BASE_URL}/api/onboarding/avatar`,
    );
    assert.equal(userBAvatarRes.status(), 404);
    console.log("PASS logout & cross-account isolation");

    assert.equal(errors.length, 0, `Browser errors found: ${errors.join(" | ")}`);
    console.log("ALL ONBOARDING E2E & RESPONSIVE CHECKS PASSED (0 browser errors)");
  } finally {
    if (browser) await browser.close();
    nextProc.kill();
    mock.server.close();
  }
})();
