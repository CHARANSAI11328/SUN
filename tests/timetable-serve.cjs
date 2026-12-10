/** Local verification only. No real Supabase requests or production fixtures. */
const { spawn } = require("node:child_process");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const originalFiles = new Map(
  ["tsconfig.json", "next-env.d.ts"].map((name) => [
    name,
    fs.readFileSync(path.join(root, name)),
  ]),
);
const user = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "fixture@example.test",
  email_confirmed_at: "2026-12-01T00:00:00Z",
  user_metadata: { full_name: "Test account" },
  aud: "authenticated",
  role: "authenticated",
};
const mock = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (!req.headers.authorization?.startsWith("Bearer ")) {
    res.writeHead(401);
    res.end(JSON.stringify({ message: "Unauthorized test request" }));
    return;
  }
  if (req.url.startsWith("/auth/v1/user")) {
    res.end(JSON.stringify(user));
    return;
  }
  if (req.url.startsWith("/rest/v1/student_profiles")) {
    res.end(
      JSON.stringify({
        semester: "3",
        institution_name: "Test account",
        timezone: "Asia/Kolkata",
      }),
    );
    return;
  }
  if (req.url.startsWith("/rest/v1/daily_routines")) {
    res.end(
      JSON.stringify({
        working_days: [1, 2, 3, 4, 5],
        college_start_time: "09:00",
        college_end_time: "16:00",
      }),
    );
    return;
  }
  res.end("[]");
});
const children = [];
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  children.forEach((p) => p.kill());
  mock.close();
  for (const [name, data] of originalFiles)
    fs.writeFileSync(path.join(root, name), data);
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
mock.listen(54521, "127.0.0.1", () => {
  const env = {
    ...process.env,
    NODE_ENV: "development",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54521",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "isolated-test-key",
    SITE_URL: "http://127.0.0.1:3005",
  };
  for (const [port, dir] of [
    [3005, "."],
    [3006, "tests/timetable-app"],
  ]) {
    const p = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "dev",
        dir,
        "--webpack",
        "-H",
        "127.0.0.1",
        "-p",
        String(port),
      ],
      {
        cwd: root,
        env: {
          ...env,
          ...(port === 3005
            ? { SUNLETTER_TEST_DIST_DIR: ".next-timetable-tests" }
            : {}),
        },
        stdio: "inherit",
      },
    );
    children.push(p);
    p.on("error", (error) => {
      console.error(error);
      stop();
    });
  }
  console.log(
    "Test servers: actual routes :3005, isolated component fixtures :3006. Run node tests/timetable-ui.cjs in another terminal. Ctrl+C stops both and restores generated root TypeScript files.",
  );
});
