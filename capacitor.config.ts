import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAP_SERVER_URL ?? "http://localhost:3000";

const config: CapacitorConfig = {
  appId: "com.sunletter.app",
  appName: "SunLetter",
  webDir: "mobile-shell",
  server: {
    url: serverUrl,
    cleartext: true,
    androidScheme: "http",
    errorPath: "offline.html",
  },
  android: {
    backgroundColor: "#FFF9EF",
    allowMixedContent: true,
  },
};

export default config;
