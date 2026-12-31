import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    environment: "node",
    include: ["**/*.spec.ts", "**/*.e2e-spec.ts"],
    setupFiles: ["./test/setup-environment.ts"],
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/main.ts", "**/*.spec.ts"],
    },
  },
});
