import type { NextConfig } from "next";
const config: NextConfig = {
  // Let browser tests run alongside the developer's server without sharing output.
  distDir: process.env.SUNLETTER_TEST_DIST_DIR || ".next",
};
export default config;
