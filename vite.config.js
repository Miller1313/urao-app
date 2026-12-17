import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  publicDir: "publico",
  esbuild: { jsx: "automatic", jsxImportSource: "preact" },
  build: { target: "es2020", chunkSizeWarningLimit: 900 },
});
