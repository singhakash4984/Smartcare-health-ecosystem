import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        environment: "node",
        include: ["tests/**/*.test.ts"],
        setupFiles: ["tests/setup.ts"],
        testTimeout: 30_000,
        hookTimeout: 60_000, // first run downloads a mongod binary
        fileParallelism: false, // one shared in-memory DB per run: keep files sequential
    },
});