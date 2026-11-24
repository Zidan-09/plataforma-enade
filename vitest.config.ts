import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
    testTimeout: 30000,
    // Integração compartilha o mesmo Postgres de teste com truncate
    // entre casos: serializa arquivos para evitar corrida entre suites.
    pool: "forks",
    fileParallelism: false,
  },
});
