import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The embed code needs a DOM: iframes, postMessage and timers.
    environment: "jsdom",
  },
});
