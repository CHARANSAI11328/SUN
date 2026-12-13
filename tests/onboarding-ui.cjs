const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("@playwright/test");

const TEST_PORT = Number(process.env.ONBOARDING_TEST_PORT || 3011);
const SUPABASE_PORT = Number(process.env.ONBOARDING_SUPABASE_PORT || 54511);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const SUPABASE_URL = `http://127.0.0.1:${SUPABASE_PORT}`;
const DIST_DIR = ".next-onboarding-tests";
const SCREENSHOT_DIR =
  process.env.ONBOARDING_SCREENSHOT_DIR ||
  path.join(os.tmpdir(), "sunletter-onboarding-screenshots");

const VIEWPORTS = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1440, 900],
];

function makeJwt(sub, email) {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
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
    timetable_versions: [],
    timetable_entries: [],
    timetable_exceptions: [],
    daily_focus_tasks: [],
    subjects: [],
  };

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
      if (
        k === "select" ||
        k === "on_conflict" ||
        k === "columns" ||
        k === "order" ||
        k === "limit"
      ) {
        continue;
      }
      if (v.startsWith("eq.")) {
        const expected = v.slice(3);
        filtered = filtered.filter((r) => String(r[k]) === expected);
      } else if (v.startsWith("in.(") && v.endsWith(")")) {
        const set = new Set(
          v
            .slice(4, -1)
            .split(",")
            .map((s) => s.trim().replace(/^"|"$/g, "")),
        );
        filtered = filtered.filter((r) => set.has(String(r[k])));
      } else if (v === "is.null") {
        filtered = filtered.filter((r) => r[k] === null || r[k] === undefined);
      }
    }
    const limitRaw = searchParams.get("limit");
    if (limitRaw && Number.isFinite(Number(limitRaw))) {
      filtered = filtered.slice(0, Number(limitRaw));
    }
    return filtered;
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, SUPABASE_URL);
    const bodyBuf = await readBody(req);
    const sendJson = (status, data, extraHeaders = {}) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        ...extraHeaders,
      });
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

    if (url.pathname === "/rest/v1/rpc/complete_light_onboarding") {
      const sp = db.student_profiles.find((r) => r.user_id === user.id);
      if (!sp || !String(sp.preferred_name || "").trim()) {
        return sendJson(400, {
          message: "Complete Step 1 (preferred name) before finishing onboarding.",
        });
      }
      let op = db.onboarding_progress.find((r) => r.user_id === user.id);
      if (!op) {
        op = { user_id: user.id, completed_steps: [1] };
        db.onboarding_progress.push(op);
      }
      op.status = "completed";
      op.current_step = 8;
      op.completed_at = op.completed_at || new Date().toISOString();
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
      const prefer = String(req.headers.prefer || "");

      if (req.method === "GET" || req.method === "HEAD") {
        const rows = applyFilters(db[table], url.searchParams, user.id, table);
        const headers = prefer.includes("count=exact")
          ? { "Content-Range": `0-${Math.max(0, rows.length - 1)}/${rows.length}` }
          : {};
        if (req.method === "HEAD") {
          res.writeHead(200, { "Content-Type": "application/json", ...headers });
          return res.end();
        }
        if (wantsSingle) {
          if (rows.length !== 1) {
            return sendJson(406, {
              code: "PGRST116",
              details: `The result contains ${rows.length} rows`,
              hint: null,
              message: "JSON object requested, multiple (or no) rows returned",
            });
          }
          return sendJson(200, rows[0], headers);
        }
        return sendJson(200, rows, headers);
      }

      if (req.method === "POST") {
        const raw = JSON.parse(bodyBuf.toString("utf8") || "{}");
        const items = Array.isArray(raw) ? raw : [raw];
        const onConflict = (url.searchParams.get("on_conflict") || "")
          .split(",")
          .filter(Boolean);
        const saved = [];
        for (const item of items) {
          const ownerKey = table === "profiles" ? "id" : "user_id";
          const record = { ...item, [ownerKey]: user.id };
          const idx = db[table].findIndex((existing) => {
            if (onConflict.length > 0) {
              return onConflict.every((k) => existing[k] === record[k]);
            }
            return existing[ownerKey] === user.id && !item.id;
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

    return sendJson(404, { message: `Unhandled ${req.method} ${url.pathname}` });
  });

  return {
    server,
    db,
    setNextWriteFailure: (tbl) => {
      failNextTableWrite = tbl;
    },
  };
}

function waitForServer(url, timeoutMs = 45000) {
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
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const originalRootFiles = new Map(
    ["tsconfig.json", "next-env.d.ts"].map((name) => [
      name,
      fs.readFileSync(path.join(process.cwd(), name)),
    ]),
  );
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
        SUNLETTER_TEST_DIST_DIR: DIST_DIR,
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

    // 1. Verify unauthenticated guards across all 5 onboarding routes
    for (const route of [
      "/onboarding",
      "/onboarding/notifications",
      "/onboarding/timetable",
      "/onboarding/confirm",
      "/onboarding/complete",
    ]) {
      const res = await fetch(`${BASE_URL}${route}`, { redirect: "manual" });
      assert.equal(res.status, 307, `Expected 307 for unauth ${route}`);
      assert.ok((res.headers.get("location") || "").includes("/login"));
    }
    console.log("PASS unauthenticated onboarding route guards");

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

    browser = await launchBrowser();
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

    // 2. Sign in as User A via real /login form -> dashboard redirects to /onboarding
    await page.goto(`${BASE_URL}/login`);
    await page.getByLabel("Email address").fill("student.one@example.edu");
    await page
      .getByLabel("Password", { exact: true })
      .fill("sunletter-test-passphrase-1");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await page.waitForURL("**/onboarding");
    await page
      .getByRole("heading", { name: "What should we call you?" })
      .waitFor();
    console.log("PASS login -> /onboarding redirect");

    // 3. Step 1 (/onboarding): validation error + live preview + save
    await page.getByLabel("Full Name").fill("");
    await page.getByRole("button", { name: "Continue" }).click();
    await page
      .getByText("Please enter your full name to continue.", { exact: false })
      .waitFor();

    await page.getByLabel("Full Name").fill("Aarav Mehta");
    await page.getByLabel("Preferred Name or Nickname").fill("Aarav");
    await page.getByText("Good morning, Aarav").waitFor();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "onboarding-step1-390.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL("**/onboarding/notifications");
    await page
      .getByRole("heading", { name: "Choose your notification vibes" })
      .waitFor();
    console.log("PASS Step 1 (/onboarding)");

    // 4. Step 2 (/onboarding/notifications): switches & DB failure recovery
    const studySwitch = page.getByRole("switch", { name: "Study Reminders" });
    await studySwitch.click();
    assert.equal(await studySwitch.getAttribute("aria-checked"), "true");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "onboarding-step2-390.png"),
      fullPage: true,
    });
    mock.setNextWriteFailure("onboarding_progress");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("alert").waitFor();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL("**/onboarding/timetable");
    await page
      .getByRole("heading", { name: "Your college timetable, simplified" })
      .waitFor();
    console.log("PASS Step 2 (/onboarding/notifications)");

    // 5. Step 3 (/onboarding/timetable): select setup later -> confirm
    await page.getByRole("radio", { name: /set it up later/i }).click();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "onboarding-step3-390.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL("**/onboarding/confirm");
    await page.getByRole("heading", { name: /Looks good,/i }).waitFor();
    console.log("PASS Step 3 (/onboarding/timetable)");

    // 6. Step 4 (/onboarding/confirm): verify summary & confirm
    await page.getByText("Aarav", { exact: true }).first().waitFor();
    await page.getByText("Set up later", { exact: true }).waitFor();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "onboarding-step4-390.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Confirm & Continue" }).click();
    await page.waitForURL("**/onboarding/complete");
    await page.getByRole("heading", { name: /You're all set,/i }).waitFor();
    console.log("PASS Step 4 (/onboarding/confirm)");

    // 7. Step 5 (/onboarding/complete): verify RPC completion flag & dashboard link
    const userAProfile = mock.db.profiles.find(
      (p) => p.id === "11111111-1111-4111-8111-111111111111",
    );
    assert.equal(userAProfile?.onboarding_completed, true);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "onboarding-step5-390.png"),
      fullPage: true,
    });
    await page.getByRole("link", { name: "Go to My SunLetter" }).click();
    await page.waitForURL("**/dashboard");
    console.log("PASS Step 5 (/onboarding/complete) -> /dashboard");

    // 8. Verify context-aware backHref on /onboarding & /onboarding/notifications
    await page.goto(`${BASE_URL}/onboarding?from=profile`);
    assert.equal(
      await page.getByRole("link", { name: "Back to Profile" }).getAttribute("href"),
      "/profile",
    );
    await page.goto(`${BASE_URL}/onboarding`);
    assert.equal(
      await page.getByRole("link", { name: "Back to Dashboard" }).getAttribute("href"),
      "/dashboard",
    );
    await page.goto(`${BASE_URL}/onboarding/notifications?from=dashboard`);
    assert.equal(
      await page.getByRole("link", { name: "Back to Dashboard" }).getAttribute("href"),
      "/dashboard",
    );
    console.log("PASS context-aware back navigation");

    // 9. Overflow checks across all 5 routes & 4 key viewports
    const routes = [
      "/onboarding",
      "/onboarding/notifications",
      "/onboarding/timetable",
      "/onboarding/confirm",
      "/onboarding/complete",
    ];
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height });
      for (const route of routes) {
        await page.goto(`${BASE_URL}${route}`);
        await page.locator("main h1").waitFor();
        await page.waitForTimeout(60);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        assert.equal(
          overflow,
          false,
          `Horizontal overflow on ${route} at ${width}x${height}`,
        );
      }
    }
    console.log("PASS responsive overflow checks (20 checks, 0 overflow)");

    // 10. Cross-account isolation check (User B)
    await page.goto(`${BASE_URL}/profile`);
    await page.getByRole("button", { name: "Sign Out" }).click();
    await page.waitForURL("**/login");

    await page.getByLabel("Email address").fill("student.two@example.edu");
    await page
      .getByLabel("Password", { exact: true })
      .fill("sunletter-test-passphrase-2");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await page.waitForURL("**/onboarding");
    assert.equal(await page.getByLabel("Full Name").inputValue(), "Meera Nair");
    assert.equal(
      await page.getByLabel("Preferred Name or Nickname").inputValue(),
      "",
    );
    console.log("PASS logout & cross-account isolation");

    assert.equal(errors.length, 0, `Browser errors found: ${errors.join(" | ")}`);
    console.log("ALL 5-STEP ONBOARDING E2E CHECKS PASSED (0 browser errors)");
  } finally {
    if (browser) await browser.close();
    nextProc.kill();
    mock.server.close();
    fs.rmSync(path.join(process.cwd(), DIST_DIR), {
      recursive: true,
      force: true,
    });
    for (const [name, data] of originalRootFiles) {
      fs.writeFileSync(path.join(process.cwd(), name), data);
    }
  }
})();
