import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/** E2E smoke config — requires a running dev server on :3000. Run: npm run test:e2e */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    include: ["tests/e2e.smoke.ts"],
    environment: "node",
    testTimeout: 30_000,
  },
});
