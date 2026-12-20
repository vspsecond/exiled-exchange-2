import { defineConfig } from "vitest/config";
import vue from "@vitejs/plugin-vue";
import tsconfigPaths from "vite-tsconfig-paths";
import { makeIndexFilesPlugin } from "./src/assets/vite-plugin-make-indexes.ts";

export default defineConfig({
  plugins: [
    vue({ template: { transformAssetUrls: false } }),
    tsconfigPaths(),
    makeIndexFilesPlugin(),
  ],
  test: {
    includeSource: ["src/**/*.{js,ts}"],
    globals: true,
    setupFiles: ["./specs/vitest.setup.ts"],
    coverage: {
      exclude: ["*.vue"],
    },
  },
  define: {
    "import.meta.vitest": "undefined",
  },
  resolve: {
    alias: {
      "@/assets/data/en": "./src/parser/en",
    },
  },
});
