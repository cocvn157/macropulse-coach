import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "shared"),
      "@web": path.resolve(__dirname, "web/src"),
    },
  },
  test: {
    environment: "node",
    include: ["shared/**/*.test.ts", "web/**/*.test.ts"],
  },
});
