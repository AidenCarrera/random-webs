import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    restoreMocks: true,
    // Some tests simulate minutes of audio or physics, which is slow on CI.
    testTimeout: 30_000,
  },
});
