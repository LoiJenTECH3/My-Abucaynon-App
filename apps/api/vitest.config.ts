import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // One file at a time: the integration tests share one database.
    fileParallelism: false,
  },
});
