import { defineConfig } from "tsup";

// Output is CommonJS on purpose: it runs on Node (npm start) and on Vercel's
// @vercel/node runtime without needing an ESM `require()` shim.
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["cjs"],
  target: "node22",
  platform: "node",
  outDir: "dist",
  clean: true,
  bundle: true,
  splitting: false,
  sourcemap: true,
});
