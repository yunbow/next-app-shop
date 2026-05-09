import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

const sharedExclude = [
  "**/node_modules/**",
  "**/dist/**",
  "**/.next/**",
  "tests/e2e/**",
];

const nodeIncludes = [
  "**/*-actions.test.{ts,tsx}",
  "**/*.integration.test.{ts,tsx}",
];

export default defineConfig({
  plugins: [react()],
  test: {
    setupFiles: ["./src/tests/setup.ts"],
    exclude: sharedExclude,
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: nodeIncludes,
          exclude: sharedExclude,
        },
      },
      {
        extends: true,
        test: {
          name: "jsdom",
          environment: "jsdom",
          include: ["**/*.test.{ts,tsx}"],
          exclude: [...sharedExclude, ...nodeIncludes],
        },
      },
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
