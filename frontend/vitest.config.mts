// Unit tests for lib/ and components/ (`npm test`). Runs in jsdom, a browser-like
// environment, so localStorage, document and the clipboard exist.
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Same "@/" alias as tsconfig.json.
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    include: ["__tests__/**/*.test.{ts,tsx}"],
    setupFiles: ["./__tests__/setup.ts"],
    // Tests read lib/api.ts's fallback URL, not a developer's .env.local.
    env: { NEXT_PUBLIC_API_URL: "http://api.test" },
  },
});
