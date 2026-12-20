import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: {
    ...(process.env.PAISA_WEBKIT === "1"
      ? { browserName: "webkit" as const, hasTouch: true }
      : { channel: process.platform === "win32" ? "msedge" : undefined }),
    baseURL: "http://127.0.0.1:5187",
  },
});
