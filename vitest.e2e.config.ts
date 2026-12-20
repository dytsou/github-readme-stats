import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/e2e/**/*.test.ts"],
    testTimeout: 30000,
    pool: "forks",
    // Vitest 5 removed singleFork: one worker, files run sequentially.
    maxWorkers: 1,
    fileParallelism: false,
  },
});
