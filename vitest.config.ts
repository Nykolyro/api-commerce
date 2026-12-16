import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    globalSetup: "src/testing/global-setup.ts",
    restoreMocks: true,
    // Les logs de requêtes n'apportent rien dans la sortie des tests.
    silent: "passed-only",
  },
});
