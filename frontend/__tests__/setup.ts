// Runs before every test file (vitest.config.ts "setupFiles").
import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup(); // unmount whatever the test rendered
  window.localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
