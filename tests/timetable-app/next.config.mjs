import path from "node:path";
const config = {
  // This separate development-only app renders production components with isolated fixtures.
  async rewrites() { return [{ source: "/assets/:path*", destination: "http://127.0.0.1:3005/assets/:path*" }]; },
  outputFileTracingRoot: path.resolve(import.meta.dirname, "../.."),
};
export default config;
