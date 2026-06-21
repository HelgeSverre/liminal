import { defineConfig } from "astro/config";
import svelte from "@astrojs/svelte";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));

// Single-package layout: the Astro site lives in ./web, and it imports the
// Liminal library straight from source (./src) under the package's own name.
export default defineConfig({
  srcDir: "./web",
  integrations: [svelte()],
  prefetch: {
    prefetchAll: false,
    defaultStrategy: "hover",
  },
  vite: {
    resolve: {
      alias: {
        liminal: resolve(root, "src/index.ts"),
      },
    },
    server: {
      fs: {
        allow: [root],
      },
    },
  },
});
