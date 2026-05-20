import { defineConfig } from "astro/config";
import svelte from "@astrojs/svelte";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export default defineConfig({
  integrations: [svelte()],
  prefetch: {
    prefetchAll: false,
    defaultStrategy: "hover",
  },
  vite: {
    server: {
      fs: {
        allow: [repoRoot],
      },
    },
  },
});
