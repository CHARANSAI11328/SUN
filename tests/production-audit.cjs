const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("@playwright/test");

const TEST_PORT = Number(process.env.AUDIT_PORT || 3010);
const SUPABASE_PORT = Number(process.env.AUDIT_SUPABASE_PORT || 54522);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const SUPABASE_URL = `http://127.0.0.1:${SUPABASE_PORT}`;
const DIST_DIR = ".next-audit";

const DEFAULT_SCREENSHOT_DIR =
  "C:\\Users\\hplap\\.gemini\\antigravity\\scratch\\teamwork_tmp\\audit_screenshots";
const SCREENSHOT_DIR =
  process.env.AUDIT_SCREENSHOT_DIR ||
  (fs.existsSync(path.dirname(DEFAULT_SCREENSHOT_DIR))
    ? DEFAULT_SCREENSHOT_DIR
    : path.join(os.tmpdir(), "sunletter-audit-screenshots"));

function buildMinimalPdf(text) {
  const escaped = text
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET\n`;
  const objs = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "ascii");
}

function makeJwt(sub, email) {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({
    sub,
    email,
    role: "authenticated",
    aud: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 7200,
  })}.auditsig`;
}

function todayUtcIso() {
  return new Date().toISOString().slice(0, 10);
}

function createMockSupabaseServer() {
  const userAId = "11111111-1111-4111-8111-111111111111";
  const userBId = "22222222-2222-4222-8222-222222222222";
  const today = todayUtcIso();
  const versionId = "aaaa1111-1111-4111-8111-111111111111";
  const subjOsId = "bbbb1111-1111-4111-8111-111111111111";
  const subjDbId = "bbbb2222-2222-4222-8222-222222222222";

  const users = new Map([
    [
      "student.one@example.edu",
      {
        id: userAId,
        email: "student.one@example.edu",
        password: "sunletter-test-passphrase-1",
        email_confirmed_at: "2026-12-09T10:00:00Z",
        user_metadata: { full_name: "Aarav Mehta" },
      },
    ],
    [
      "student.two@example.edu",
      {
        id: userBId,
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
        id: userAId,
        full_name: "Aarav Mehta",
        avatar_url: null,
        onboarding_completed: true,
      },
      {
        id: userBId,
        full_name: "Meera Nair",
        avatar_url: null,
        onboarding_completed: false,
      },
    ],
    student_profiles: [
      {
        user_id: userAId,
        preferred_name: "Aarav",
        preferred_language: "en",
        institution_name: "Riverdale Institute of Technology",
        degree: "B.Tech",
        department: "CSE",
        academic_year: "3rd Year",
        semester: "V",
        section: "A",
        timezone: "UTC",
        avatar_storage_path: null,
      },
    ],
    daily_routines: [],
    commute_preferences: [],
    study_preferences: [
      {
        user_id: userAId,
        daily_study_target_minutes: 90,
      },
    ],
    notification_settings: [
      {
        user_id: userAId,
        globally_enabled: true,
        quiet_hours_enabled: true,
        quiet_hours_start: "22:30",
        quiet_hours_end: "06:00",
        timezone: "UTC",
        frequency_preferences: "balanced",
      },
    ],
    notification_preferences: [
      {
        user_id: userAId,
        category: "morning_greeting",
        enabled: true,
        preferred_time: "07:00",
        applicable_days: [1, 2, 3, 4, 5, 6, 7],
        scheduling_preference: "fixed",
      },
      {
        user_id: userAId,
        category: "daily_timetable",
        enabled: true,
        preferred_time: "08:00",
        applicable_days: [1, 2, 3, 4, 5],
        scheduling_preference: "fixed",
      },
    ],
    onboarding_progress: [
      {
        user_id: userAId,
        current_step: 8,
        completed_steps: [1, 6, 7],
        status: "completed",
        timetable_setup_preference: "manual_entry",
        has_timetable_image: false,
        completed_at: "2026-12-09T10:15:00Z",
      },
    ],
    subjects: [
      {
        id: subjOsId,
        user_id: userAId,
        name: "Operating Systems",
        subject_code: "CS301",
        color: "lavender",
        archived_at: null,
      },
      {
        id: subjDbId,
        user_id: userAId,
        name: "Database Systems",
        subject_code: "CS302",
        color: "sage",
        archived_at: null,
      },
    ],
    timetable_versions: [
      {
        id: versionId,
        user_id: userAId,
        title: "Semester 5 Timetable",
        effective_from: "2026-12-01",
        status: "active",
        source_type: "manual",
        updated_at: "2026-12-09T10:10:00Z",
      },
    ],
    timetable_entries: [
      {
        id: "cccc1111-1111-4111-8111-111111111111",
        user_id: userAId,
        timetable_version_id: versionId,
        subject_id: subjOsId,
        weekday: 1,
        period_number: 1,
        start_time: "09:00",
        end_time: "10:00",
        faculty_name: "Dr. Rao",
        room: "LH-204",
        session_type: "lecture",
        notes: "",
        verification_status: "verified",
      },
      {
        id: "cccc2222-2222-4222-8222-222222222222",
        user_id: userAId,
        timetable_version_id: versionId,
        subject_id: subjDbId,
        weekday: 1,
        period_number: 2,
        start_time: "10:15",
        end_time: "11:15",
        faculty_name: "Prof. Iyer",
        room: "LH-108",
        session_type: "lecture",
        notes: "",
        verification_status: "verified",
      },
      {
        id: "cccc3333-3333-4333-8333-333333333333",
        user_id: userAId,
        timetable_version_id: versionId,
        subject_id: subjOsId,
        weekday: 3,
        period_number: 3,
        start_time: "14:00",
        end_time: "16:00",
        faculty_name: "Dr. Rao",
        room: "OS Lab",
        session_type: "laboratory",
        notes: "",
        verification_status: "verified",
      },
    ],
    timetable_exceptions: [],
    timetable_images: [],
    timetable_extraction_jobs: [],
    push_subscriptions: [],
    // Seed 7 tasks: 2 due soon (pending), 0 upcoming, 5 completed -> tests Dashboard 6-item cap AND Tasks empty Upcoming fix!
    daily_focus_tasks: [
      {
        id: "dddd1111-1111-4111-8111-111111111111",
        user_id: userAId,
        title: "OS Deadlock Lab Sheet",
        description: "Complete Banker's algorithm trace",
        subject_name: "Operating Systems",
        due_date: today,
        status: "pending",
        completed: false,
        completed_at: null,
        is_travel_task: false,
        created_at: "2026-12-12T10:00:00Z",
      },
      {
        id: "dddd2222-2222-4222-8222-222222222222",
        user_id: userAId,
        title: "ER Diagram Normalization",
        description: "BCNF decomposition exercises",
        subject_name: "Database Systems",
        due_date: today,
        status: "pending",
        completed: false,
        completed_at: null,
        is_travel_task: false,
        created_at: "2026-12-12T09:00:00Z",
      },
      ...[3, 4, 5, 6, 7].map((n) => ({
        id: `dddd${n}${n}${n}${n}-1111-4111-8111-111111111111`,
        user_id: userAId,
        title: `Completed Study Task ${n}`,
        description: "",
        subject_name: "Operating Systems",
        due_date: null,
        status: "completed",
        completed: true,
        completed_at: "2026-12-10T12:00:00Z",
        is_travel_task: false,
        created_at: `2026-12-10T0${n}:00:00Z`,
      })),
    ],
  };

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

    const orders = searchParams.getAll("order");
    if (orders.length > 0) {
      filtered = [...filtered].sort((a, b) => {
        for (const ord of orders) {
          const [col, dir] = ord.split(".");
          const av = a[col] ?? "";
          const bv = b[col] ?? "";
          const cmp = String(av).localeCompare(String(bv));
          if (cmp !== 0) return dir === "desc" ? -cmp : cmp;
        }
        return 0;
      });
    }

    const limitRaw = searchParams.get("limit");
    if (limitRaw && Number.isFinite(Number(limitRaw))) {
      filtered = filtered.slice(0, Number(limitRaw));
    }

    const selectStr = searchParams.get("select") || "";
    if (table === "timetable_entries" && selectStr.includes("subjects(")) {
      filtered = filtered.map((row) => {
        const subj = db.subjects.find((s) => s.id === row.subject_id) || null;
        return { ...row, subjects: subj };
      });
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

      const accept = String(req.headers.accept || "");
      const wantsSingle = accept.includes("vnd.pgrst.object+json");
      const prefer = String(req.headers.prefer || "");

      if (req.method === "GET" || req.method === "HEAD") {
        const rows = applyFilters(db[table], url.searchParams, user.id, table);
        const headers = prefer.includes("count=exact")
          ? {
              "Content-Range": `${rows.length ? `0-${rows.length - 1}` : "*"}/${rows.length}`,
            }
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
          const record = {
            ...item,
            [ownerKey]: user.id,
            ...(table === "daily_focus_tasks" && !item.id
              ? {
                  id: crypto.randomUUID(),
                  created_at: new Date().toISOString(),
                }
              : {}),
          };
          const idx =
            onConflict.length > 0
              ? db[table].findIndex((existing) =>
                  onConflict.every((k) => existing[k] === record[k]),
                )
              : -1;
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

      if (req.method === "DELETE") {
        const matched = new Set(
          applyFilters(db[table], url.searchParams, user.id, table),
        );
        db[table] = db[table].filter((r) => !matched.has(r));
        return sendJson(200, []);
      }
    }

    return sendJson(404, { message: `Unhandled ${req.method} ${url.pathname}` });
  });

  return { server, db };
}

function runProcess(command, args, env) {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, { env, stdio: "inherit" });
    proc.on("error", reject);
    proc.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
    });
  });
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
  const prodEnv = {
    ...process.env,
    NODE_ENV: "production",
    SUNLETTER_TEST_DIST_DIR: DIST_DIR,
    NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "audit-test-publishable-key",
    SITE_URL: BASE_URL,
  };
  const envLocalPath = path.join(process.cwd(), ".env.local");
  if (
    fs.existsSync(envLocalPath) &&
    /^GEMINI_API_KEY=\S+/m.test(fs.readFileSync(envLocalPath, "utf8"))
  ) {
    delete prodEnv.GEMINI_API_KEY;
  }

  let nextProc;
  let browser;
  try {
    console.log("Building isolated production server (.next-audit)...");
    await runProcess(process.execPath, [nextBin, "build"], prodEnv);

    console.log(`Starting production server at ${BASE_URL}...`);
    nextProc = spawn(
      process.execPath,
      [nextBin, "start", "-H", "127.0.0.1", "-p", String(TEST_PORT)],
      { env: prodEnv, stdio: ["ignore", "pipe", "pipe"] },
    );
    const serverLogs = [];
    nextProc.stdout.on("data", (d) => serverLogs.push(d.toString()));
    nextProc.stderr.on("data", (d) => serverLogs.push(d.toString()));
    await waitForServer(`${BASE_URL}/`, 45000);

    // 1. Unauthenticated route & API guards
    for (const route of [
      "/dashboard",
      "/sun-ai",
      "/tasks",
      "/profile",
      "/timetable",
      "/onboarding",
    ]) {
      const r = await fetch(`${BASE_URL}${route}`, { redirect: "manual" });
      assert.equal(r.status, 307, `Expected 307 for unauth ${route}`);
      assert.ok((r.headers.get("location") || "").includes("/login"));
    }
    for (const api of [
      { path: "/api/sun-ai/chat", method: "POST" },
      { path: "/api/sun-ai/parse-pdf", method: "POST" },
      { path: "/api/timetable/schedule", method: "GET" },
    ]) {
      const r = await fetch(`${BASE_URL}${api.path}`, { method: api.method });
      assert.equal(r.status, 401, `Expected 401 for unauth ${api.path}`);
    }
    const openRedirectRes = await fetch(
      `${BASE_URL}/auth/callback?next=https://evil.example`,
      { redirect: "manual" },
    );
    const redirectLocation = openRedirectRes.headers.get("location") || "";
    assert.ok(
      redirectLocation.startsWith(BASE_URL) &&
        !redirectLocation.includes("evil.example"),
      `Open redirect guard must block external callback target (got: ${redirectLocation})`,
    );
    console.log("PASS unauthenticated route & API guards");

    // 2. PWA static endpoints & headers check
    const manifestRes = await fetch(`${BASE_URL}/manifest.webmanifest`);
    assert.equal(manifestRes.status, 200);
    const manifest = await manifestRes.json();
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.start_url, "/");
    assert.ok(
      manifest.icons.some((i) => i.sizes === "192x192" && i.type === "image/png"),
    );
    assert.ok(
      manifest.icons.some(
        (i) => i.sizes === "512x512" && i.purpose === "maskable",
      ),
    );

    for (const iconPath of [
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/icon-maskable-512.png",
      "/icons/apple-touch-icon.png",
    ]) {
      const iconRes = await fetch(`${BASE_URL}${iconPath}`);
      assert.equal(iconRes.status, 200, `Icon ${iconPath} must return 200`);
      assert.match(iconRes.headers.get("content-type") || "", /image\/png/);
      const buf = Buffer.from(await iconRes.arrayBuffer());
      assert.deepEqual(
        buf.subarray(0, 4),
        Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        `${iconPath} must have valid PNG magic bytes`,
      );
    }

    const svgRes = await fetch(`${BASE_URL}/icons/sunletter.svg`);
    assert.equal(svgRes.status, 200);

    const swRes = await fetch(`${BASE_URL}/sw.js`);
    assert.equal(swRes.status, 200);
    assert.match(
      swRes.headers.get("content-type") || "",
      /(application|text)\/javascript/,
    );
    assert.equal(swRes.headers.get("service-worker-allowed"), "/");

    const offlineRes = await fetch(`${BASE_URL}/offline`);
    assert.equal(offlineRes.status, 200);
    console.log("PASS PWA manifest, PNG icons, sw.js headers, and /offline");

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

    // 3. Launch browser
    browser = await launchBrowser();
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);

    const pageErrors = [];
    const consoleErrors = [];
    const failedRequests = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      const reqUrl = res.url();
      if (reqUrl.startsWith(BASE_URL) && res.status() >= 400) {
        failedRequests.push(`${res.status()} ${reqUrl}`);
      }
    });

    // 4. Public routes check + screenshots + Service Worker registration check
    for (const pub of [
      "/",
      "/login",
      "/signup",
      "/forgot-password",
      "/verify-email",
      "/reset-password",
      "/offline",
    ]) {
      await page.goto(`${BASE_URL}${pub}`, { waitUntil: "networkidle" });
      await page.locator("main").waitFor();
      const bodyText = await page.locator("body").innerText();
      assert.equal(
        /capacitor|app-debug\.apk|mobile-shell|android:apk/i.test(bodyText),
        false,
        `APK/Capacitor text leaked on ${pub}`,
      );
    }

    await page.goto(`${BASE_URL}/`);
    assert.equal(
      await page.getByRole("link", { name: "Get Started" }).getAttribute("href"),
      "/signup",
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "landing-1440.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "landing-390.png"),
      fullPage: true,
    });

    await page.goto(`${BASE_URL}/login`);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "login-390.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "login-1440.png"),
      fullPage: true,
    });

    // Service worker active & controller check
    const swStatus = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return {
        scope: reg.scope,
        activeState: reg.active?.state || null,
      };
    });
    assert.equal(swStatus.activeState, "activated");
    await page.reload({ waitUntil: "networkidle" });
    const hasController = await page.evaluate(() =>
      Boolean(navigator.serviceWorker.controller),
    );
    assert.equal(hasController, true, "ServiceWorker must control page after reload");
    console.log("PASS public routes, /signup landing link, and active Service Worker");

    // 5. Authenticate as User A (local prod auth works with loopback SITE_URL)
    await page.goto(`${BASE_URL}/login`);
    await page.getByLabel("Email address").fill("student.one@example.edu");
    await page
      .getByLabel("Password", { exact: true })
      .fill("sunletter-test-passphrase-1");
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await page.waitForURL("**/dashboard");
    await page.getByRole("heading", { name: /Aarav/i }).waitFor();
    console.log("PASS local production authentication -> /dashboard");

    // 6. Dashboard checks: Journey Mode links, 6-task cap, clickable Reminders pill
    assert.equal(
      await page
        .getByRole("link", { name: /Listen to concept/i })
        .getAttribute("href"),
      "/sun-ai?mode=learn",
    );
    assert.equal(
      await page
        .getByRole("link", { name: /Quick summary/i })
        .getAttribute("href"),
      "/sun-ai?mode=summary",
    );
    assert.equal(
      await page.getByRole("link", { name: /Ask SUN AI/i }).getAttribute("href"),
      "/sun-ai?mode=doubt",
    );
    assert.equal(await page.locator(".dash-task-item").count(), 6);
    await page.getByText("Showing 6 of 7 items").waitFor();
    assert.equal(
      await page
        .getByRole("link", { name: /Reminders active/i })
        .getAttribute("href"),
      "/onboarding/notifications?from=dashboard",
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "dashboard-1440.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "dashboard-390.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    console.log("PASS Dashboard shortcuts, 6-task cap, and clickable Reminders pill");

    // 7. Tasks page checks: empty Upcoming suppression (before adding a no-due-date Sun AI task), Start/Pause, Delete, Modal Escape
    await page.goto(`${BASE_URL}/tasks`);
    assert.equal(
      await page.getByRole("heading", { name: "Upcoming" }).count(),
      0,
      "Upcoming section must not render empty when dueSoon > 0 and upcoming === 0",
    );
    await page.getByRole("button", { name: "Start OS Deadlock Lab Sheet" }).click();
    await page.getByRole("button", { name: "Pause OS Deadlock Lab Sheet" }).waitFor();
    await page.getByRole("button", { name: "Pause OS Deadlock Lab Sheet" }).click();
    await page.getByRole("button", { name: "Start OS Deadlock Lab Sheet" }).waitFor();

    await page.getByRole("button", { name: "Add Assignment" }).click();
    await page.getByRole("dialog", { name: "Add Assignment" }).waitFor();
    await page.keyboard.press("Escape");
    await page
      .getByRole("dialog", { name: "Add Assignment" })
      .waitFor({ state: "hidden" });

    await page
      .getByRole("button", { name: "Delete ER Diagram Normalization" })
      .click();
    assert.equal(
      await page
        .getByRole("heading", { name: "ER Diagram Normalization" })
        .count(),
      0,
    );

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "tasks-1440.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "tasks-390.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    console.log("PASS Tasks (empty Upcoming hidden, Start/Pause, Delete, Modal Escape)");

    // 8. Sun AI end-to-end checks (UI + real Gemini + multi-turn + TXT & PDF + Task save + Audio)
    await page.goto(`${BASE_URL}/sun-ai?mode=summary`);
    await page
      .getByText("Attach a PDF/TXT file or paste notes below to summarize.")
      .waitFor();

    // Verify 4 functional mode cards and no dead "More Tools"
    for (const label of [
      "Learn Concept",
      "Summarize Notes",
      "Revise Today",
      "Flashcards",
    ]) {
      await page.getByRole("tab", { name: label }).waitFor();
    }
    assert.equal(await page.getByText("More Tools").count(), 0);

    await page.goto(`${BASE_URL}/sun-ai?mode=learn`);
    await page.getByRole("tab", { name: "Learn Concept" }).click();
    const promptBox = page.getByLabel("Ask a doubt or paste study notes");
    assert.match(await promptBox.inputValue(), /Explain the core concepts/i);

    // Live question 1 -> real Gemini response
    const chatResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/sun-ai/chat") && res.request().method() === "POST",
      { timeout: 35000 },
    );
    await promptBox.fill(
      "Explain paging in operating systems in 2 short sentences.",
    );
    await page.getByRole("button", { name: "Send message" }).click();
    const chatRes1 = await chatResponsePromise;
    const chatBody1 = await chatRes1.text().catch(() => "");
    assert.equal(
      chatRes1.status(),
      200,
      `POST /api/sun-ai/chat failed (${chatRes1.status()}): ${chatBody1}`,
    );
    await page.waitForFunction(
      () =>
        document.querySelectorAll(".ai2-msg-ai:not(.ai2-typing-bubble)").length >=
          2 || document.querySelectorAll(".ai2-error-banner").length > 0,
      undefined,
      { timeout: 35000 },
    );
    assert.equal(
      await page.locator(".ai2-error-banner").count(),
      0,
      `Unexpected Sun AI error banner: ${await page.locator(".ai2-error-banner").innerText().catch(() => "")}`,
    );
    const firstReply = await page
      .locator(".ai2-msg-ai:not(.ai2-typing-bubble)")
      .nth(1)
      .innerText();
    assert.ok(firstReply.trim().length > 20, "First AI reply should be substantive");

    // Live follow-up -> multi-turn conversation
    const chatResponsePromise2 = page.waitForResponse(
      (res) => res.url().includes("/api/sun-ai/chat") && res.request().method() === "POST",
      { timeout: 35000 },
    );
    await promptBox.fill("Give me one quick analogy for that.");
    await page.getByRole("button", { name: "Send message" }).click();
    const chatRes2 = await chatResponsePromise2;
    const chatBody2 = await chatRes2.text().catch(() => "");
    assert.equal(
      chatRes2.status(),
      200,
      `Follow-up POST /api/sun-ai/chat failed (${chatRes2.status()}): ${chatBody2}`,
    );
    await page.waitForFunction(
      () =>
        document.querySelectorAll(".ai2-msg-ai:not(.ai2-typing-bubble)").length >=
          3 || document.querySelectorAll(".ai2-error-banner").length > 0,
      undefined,
      { timeout: 35000 },
    );
    assert.equal(
      await page.locator(".ai2-error-banner").count(),
      0,
      `Unexpected Sun AI follow-up error banner: ${await page.locator(".ai2-error-banner").innerText().catch(() => "")}`,
    );

    // .txt attachment + Clear
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "os-notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "Virtual memory separates logical memory from physical memory using page tables.",
      ),
    });
    await page.getByText("Active notes:").waitFor();
    await page.getByRole("button", { name: "Clear active notes" }).click();
    assert.equal(await page.getByText("Active notes:").count(), 0);

    // Real minimal .pdf upload -> /api/sun-ai/parse-pdf
    const validPdf = buildMinimalPdf(
      "SunLetter Operating Systems Notes: CPU Scheduling and Deadlocks.",
    );
    await fileInput.setInputFiles({
      name: "scheduling.pdf",
      mimeType: "application/pdf",
      buffer: validPdf,
    });
    await page.getByText("Active notes:").waitFor();
    await page.getByText("scheduling.pdf", { exact: true }).waitFor();

    // Save Study Task -> verify notice, View in Tasks link, and task persistence
    await page.getByRole("button", { name: "Save Study Task" }).click();
    const viewInTasks = page.getByRole("link", { name: /View in Tasks/i });
    await viewInTasks.waitFor();

    // Commute Audio Player controls (Speed, Play/Pause, Next, Prev, Transcript)
    await page.getByRole("button", { name: /Playback speed/i }).click();
    await page.getByRole("button", { name: "Transcript" }).click();
    await page.locator(".ai2-transcript").waitFor();
    await page.getByRole("button", { name: "Next sentence" }).click();
    await page.getByRole("button", { name: "Previous sentence" }).click();
    await page.getByRole("button", { name: /Play audio/i }).click();
    await page.waitForTimeout(300);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "sun-ai-1440.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "sun-ai-390.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await viewInTasks.click();
    await page.waitForURL("**/tasks");
    await page.getByRole("heading", { name: "Upcoming" }).waitFor();
    console.log("PASS Sun AI E2E (multi-turn Gemini, TXT/PDF upload, Save Task -> /tasks, Audio)");

    // Verify spoofed non-PDF rejected cleanly via authenticated cookie context
    const spoofRes = await context.request.post(`${BASE_URL}/api/sun-ai/parse-pdf`, {
      multipart: {
        file: {
          name: "fake.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("not actually a pdf"),
        },
      },
    });
    assert.equal(spoofRes.status(), 400);

    // 9. Profile page checks: 4 App Theme dots + persistence, X/5 badge, Edit Profile, Install dialog
    await page.goto(`${BASE_URL}/profile`);
    await page.getByText(/\/ 5 unlocked/).waitFor();

    for (const themeName of ["blush", "sky", "cream", "lavender", "blush"]) {
      await page.getByRole("button", { name: `${themeName} theme` }).click();
      const applied = await page.evaluate(() => ({
        attr: document.documentElement.dataset.theme,
        ls: localStorage.getItem("sunletter-theme"),
      }));
      assert.equal(applied.attr, themeName);
      assert.equal(applied.ls, themeName);
    }
    await page.reload();
    assert.equal(
      await page.evaluate(() => document.documentElement.dataset.theme),
      "blush",
    );
    await page.getByRole("button", { name: "lavender theme" }).click();

    await page.getByRole("button", { name: "Edit Profile" }).click();
    const editDialog = page.getByRole("dialog", { name: "Edit Profile" });
    await editDialog.waitFor();
    await editDialog.getByLabel("Academic Year").waitFor();
    await editDialog.getByLabel("Preferred Language").waitFor();
    await page.keyboard.press("Escape");
    await editDialog.waitFor({ state: "hidden" });

    await page.getByRole("button", { name: /Install SunLetter App/i }).click();
    const pwaDialog = page.getByRole("dialog", {
      name: "Install SunLetter on this device",
    });
    await pwaDialog.waitFor();
    await page.keyboard.press("Escape");
    await pwaDialog.waitFor({ state: "hidden" });

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "profile-1440.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "profile-390.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    console.log("PASS Profile (4 themes + persistence, X/5 badge, Edit modal, PWA guide)");

    // 10. Timetable checks: Upload Timetable label, 5-tab mobile nav below 850px
    await page.goto(`${BASE_URL}/timetable`);
    await page.getByRole("link", { name: "Upload Timetable" }).waitFor();
    assert.equal(
      await page.getByRole("link", { name: "Upload Notes" }).count(),
      0,
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "timetable-1440.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator(".tt-mobile-nav a").count(), 5);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "timetable-390.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    console.log("PASS Timetable (Upload Timetable label & 5-tab mobile nav)");

    // 11. Full authenticated route sweep + internal link audit + responsive overflow across 4 widths
    const authRoutes = [
      "/dashboard",
      "/sun-ai",
      "/sun-ai?mode=learn",
      "/sun-ai?mode=summary",
      "/sun-ai?mode=doubt",
      "/tasks",
      "/profile",
      "/timetable",
      "/timetable/setup",
      "/timetable/upload",
      "/timetable/manual",
      "/timetable/manage",
      "/timetable/edit",
      "/onboarding",
      "/onboarding/notifications",
      "/onboarding/timetable",
      "/onboarding/confirm",
      "/onboarding/complete",
    ];
    const discoveredLinks = new Set();
    for (const route of authRoutes) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
      await page.locator("main").waitFor();
      const bodyText = await page.locator("body").innerText();
      assert.equal(
        /capacitor|app-debug\.apk|mobile-shell|android:apk/i.test(bodyText),
        false,
        `APK/Capacitor text leaked on ${route}`,
      );
      const hrefs = await page.evaluate(() =>
        Array.from(document.querySelectorAll("a[href^='/']"))
          .map((a) => a.getAttribute("href"))
          .filter(Boolean),
      );
      for (const h of hrefs) discoveredLinks.add(h.split("#")[0]);
    }
    for (const href of discoveredLinks) {
      const res = await context.request.get(`${BASE_URL}${href}`);
      assert.ok(
        res.status() < 400,
        `Broken internal link ${href}: HTTP ${res.status()}`,
      );
    }
    console.log(
      `PASS all ${authRoutes.length} authenticated routes & ${discoveredLinks.size} internal links`,
    );

    // Responsive overflow + mobile bottom nav overlap check across key routes
    const responsiveRoutes = [
      "/",
      "/login",
      "/dashboard",
      "/sun-ai",
      "/tasks",
      "/profile",
      "/timetable",
      "/onboarding",
      "/offline",
    ];
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [768, 1024],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      for (const route of responsiveRoutes) {
        await page.goto(`${BASE_URL}${route}`);
        await page.locator("main").waitFor();
        await page.waitForTimeout(50);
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

    // Onboarding screenshots (mobile + desktop)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/onboarding`);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "onboarding-390.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/onboarding`);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "onboarding-1440.png"),
      fullPage: true,
    });

    // Exclude our intentional spoofed-PDF negative test from failedRequests if logged
    const unexpectedFailures = failedRequests.filter(
      (entry) => !entry.includes("/api/sun-ai/parse-pdf") || !entry.startsWith("400 "),
    );
    assert.deepEqual(pageErrors, [], `Uncaught page errors: ${pageErrors.join(" | ")}`);
    assert.deepEqual(
      consoleErrors,
      [],
      `Console errors: ${consoleErrors.join(" | ")}`,
    );
    assert.deepEqual(
      unexpectedFailures,
      [],
      `Failed requests: ${unexpectedFailures.join(" | ")}`,
    );

    console.log(
      `ALL PRODUCTION AUDIT CHECKS PASSED (0 page errors, 0 console errors, 0 failed requests, screenshots in ${SCREENSHOT_DIR})`,
    );
  } catch (err) {
    if (typeof serverLogs !== "undefined" && serverLogs.length > 0) {
      console.error("--- Next.js server logs ---\n" + serverLogs.slice(-30).join(""));
    }
    throw err;
  } finally {
    if (browser) await browser.close();
    if (nextProc) {
      nextProc.kill();
      await new Promise((r) => setTimeout(r, 300));
    }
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
