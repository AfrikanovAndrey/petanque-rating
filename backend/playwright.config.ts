import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./src",
  testMatch: ["**/__tests__/**/*.ts", "**/*.spec.ts", "**/*.test.ts"],
});
